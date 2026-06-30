const { z } = require('zod')
const prisma = require('../config/database')

const YIELD_TYPES = ['CDI', 'CDB', 'LCI', 'LCA', 'POUPANCA', 'FIXED', 'OTHER']

const schema = z.object({
  name: z.string().min(1).max(60),
  provider: z.string().max(60).optional().nullable(),
  yieldType: z.enum(YIELD_TYPES).default('CDI'),
  yieldRate: z.number().min(0).max(9999).default(100),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().nullable(),
  icon: z.string().max(50).optional().nullable(),
})

// CDI approximation: ~10.65% yearly (updated manually via yieldRate)
// The caller passes yieldRate as a percentage OF CDI (e.g. 100 = 100% CDI)
// For non-CDI types yieldRate is the raw annual % (e.g. 12.5 = 12.5% a.a.)
const CDI_YEARLY = 0.1065

function estimateYield(balance, yieldType, yieldRate, days) {
  if (balance <= 0 || days <= 0) return 0
  let annualRate
  if (yieldType === 'CDI') {
    annualRate = CDI_YEARLY * (yieldRate / 100)
  } else if (yieldType === 'POUPANCA') {
    annualRate = 0.0670 // ~6.17% a.a. referencial
  } else {
    annualRate = yieldRate / 100
  }
  const dailyRate = Math.pow(1 + annualRate, 1 / 365) - 1
  return balance * (Math.pow(1 + dailyRate, days) - 1)
}

async function computeBalance(boxId) {
  const agg = await prisma.transaction.groupBy({
    by: ['type'],
    where: { savingsBoxId: boxId, deletedAt: null },
    _sum: { amount: true },
  })
  const deposits  = Number(agg.find(a => a.type === 'EXPENSE')?._sum.amount ?? 0)
  const withdrawals = Number(agg.find(a => a.type === 'INCOME')?._sum.amount ?? 0)
  return deposits - withdrawals
}

async function list(req, res, next) {
  try {
    const boxes = await prisma.savingsBox.findMany({
      where: { userId: req.userId },
      orderBy: { createdAt: 'asc' },
    })

    // Aggregate balances in one query
    const agg = await prisma.transaction.groupBy({
      by: ['savingsBoxId', 'type'],
      where: {
        userId: req.userId,
        savingsBoxId: { not: null },
        deletedAt: null,
      },
      _sum: { amount: true },
    })

    // First transaction date per box (for yield estimate)
    const firstTxPerBox = await prisma.transaction.groupBy({
      by: ['savingsBoxId'],
      where: {
        userId: req.userId,
        savingsBoxId: { not: null },
        deletedAt: null,
        type: 'EXPENSE',
      },
      _min: { date: true },
    })

    const firstTxMap = Object.fromEntries(
      firstTxPerBox.map(r => [r.savingsBoxId, r._min.date])
    )

    const result = boxes.map(box => {
      const deposits = Number(
        agg.find(a => a.savingsBoxId === box.id && a.type === 'EXPENSE')?._sum.amount ?? 0
      )
      const withdrawals = Number(
        agg.find(a => a.savingsBoxId === box.id && a.type === 'INCOME')?._sum.amount ?? 0
      )
      const balance = deposits - withdrawals
      const firstDate = firstTxMap[box.id]
      const days = firstDate
        ? Math.floor((Date.now() - new Date(firstDate).getTime()) / 86_400_000)
        : 0
      const estimatedYield = estimateYield(balance, box.yieldType, Number(box.yieldRate), days)
      return { ...box, balance, totalDeposits: deposits, totalWithdrawals: withdrawals, estimatedYield, daysInvested: days }
    })

    res.json(result)
  } catch (err) { next(err) }
}

async function create(req, res, next) {
  try {
    const data = schema.parse(req.body)
    const box = await prisma.savingsBox.create({
      data: { ...data, userId: req.userId },
    })
    res.status(201).json({ ...box, balance: 0, totalDeposits: 0, totalWithdrawals: 0, estimatedYield: 0, daysInvested: 0 })
  } catch (err) { next(err) }
}

async function getOne(req, res, next) {
  try {
    const box = await prisma.savingsBox.findFirst({
      where: { id: req.params.id, userId: req.userId },
      include: {
        transactions: {
          where: { deletedAt: null },
          include: { category: true, account: true },
          orderBy: { date: 'desc' },
          take: 50,
        },
      },
    })
    if (!box) return res.status(404).json({ error: 'Caixinha não encontrada' })
    const balance = await computeBalance(box.id)
    res.json({ ...box, balance })
  } catch (err) { next(err) }
}

async function update(req, res, next) {
  try {
    const data = schema.partial().extend({ isActive: z.boolean().optional() }).parse(req.body)
    const result = await prisma.savingsBox.updateMany({
      where: { id: req.params.id, userId: req.userId },
      data,
    })
    if (!result.count) return res.status(404).json({ error: 'Caixinha não encontrada' })
    const box = await prisma.savingsBox.findFirst({ where: { id: req.params.id, userId: req.userId } })
    const balance = await computeBalance(box.id)
    res.json({ ...box, balance })
  } catch (err) { next(err) }
}

async function remove(req, res, next) {
  try {
    // Unlink transactions before deleting
    await prisma.transaction.updateMany({
      where: { savingsBoxId: req.params.id, userId: req.userId },
      data: { savingsBoxId: null },
    })
    await prisma.savingsBox.deleteMany({ where: { id: req.params.id, userId: req.userId } })
    res.json({ message: 'Caixinha removida' })
  } catch (err) { next(err) }
}

module.exports = { list, create, getOne, update, remove }
