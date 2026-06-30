const { z } = require('zod')
const prisma = require('../config/database')
const { invalidateForUser } = require('../utils/cache')

const INVESTMENT_TYPES = ['FII', 'ACAO', 'ETF', 'BDR', 'CRIPTO', 'OTHER']
const OPERATION_TYPES = ['BUY', 'SELL']
const FII_SECTORS = [
  'LOGISTICA', 'SHOPPING', 'LAJES_CORPORATIVAS', 'RESIDENCIAL', 'AGRO',
  'PAPEL', 'RECEBIVEL', 'HOTEL', 'FUNDO_DE_FUNDO', 'HIBRIDO', 'OTHER',
]

const investmentSchema = z.object({
  ticker: z.string().min(1).max(20).transform(v => v.toUpperCase().trim()),
  name: z.string().min(1).max(120),
  type: z.enum(INVESTMENT_TYPES).default('FII'),
  sector: z.enum(FII_SECTORS).optional().nullable(),
  currentPrice: z.number().min(0).optional().nullable(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().nullable(),
  icon: z.string().max(50).optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
})

const operationSchema = z.object({
  type: z.enum(OPERATION_TYPES),
  quantity: z.number().positive(),
  price: z.number().positive(),
  fees: z.number().min(0).default(0),
  date: z.string().datetime(),
  accountId: z.string(),
  notes: z.string().max(1000).optional().nullable(),
})

const dividendSchema = z.object({
  amountPerShare: z.number().positive(),
  quantity: z.number().positive(),
  paymentDate: z.string().datetime(),
  referenceDate: z.string().datetime().optional().nullable(),
  accountId: z.string(),
  notes: z.string().max(1000).optional().nullable(),
})

const DEFAULT_CATEGORY_ICON = '📊'
const DEFAULT_CATEGORY_COLOR = '#6366f1'

async function findOrCreateCategory(tx, userId, name, type) {
  let cat = await tx.category.findFirst({ where: { userId, name, type } })
  if (!cat) {
    cat = await tx.category.create({
      data: { userId, name, type, color: DEFAULT_CATEGORY_COLOR, icon: DEFAULT_CATEGORY_ICON },
    })
  }
  return cat
}

async function getOwnedAccount(tx, userId, accountId) {
  const account = await tx.account.findFirst({
    where: { id: accountId, userId, deletedAt: null, isActive: true },
  })
  if (!account) {
    const err = new Error('Conta não encontrada')
    err.statusCode = 404
    throw err
  }
  return account
}

async function getOwnedInvestment(userId, investmentId) {
  const inv = await prisma.investment.findFirst({
    where: { id: investmentId, userId },
  })
  if (!inv) {
    const err = new Error('Investimento não encontrado')
    err.statusCode = 404
    throw err
  }
  return inv
}

function computeMetrics(operations, dividends, currentPrice) {
  let totalBuyQty = 0, totalBuyAmount = 0
  let totalSellQty = 0, totalSellAmount = 0

  for (const op of operations) {
    if (op.type === 'BUY') {
      totalBuyQty += Number(op.quantity)
      totalBuyAmount += Number(op.totalAmount)
    } else {
      totalSellQty += Number(op.quantity)
      totalSellAmount += Number(op.totalAmount)
    }
  }

  const quantityHeld = totalBuyQty - totalSellQty
  const avgCost = totalBuyQty > 0 ? totalBuyAmount / totalBuyQty : 0
  const costBasis = avgCost * quantityHeld
  const price = currentPrice ? Number(currentPrice) : null
  const currentValue = price !== null ? quantityHeld * price : null
  const unrealizedPnL = currentValue !== null ? currentValue - costBasis : null
  const unrealizedPnLPercent = costBasis > 0 && unrealizedPnL !== null
    ? (unrealizedPnL / costBasis) * 100
    : null

  let totalDividends = 0
  for (const div of dividends) {
    totalDividends += Number(div.totalAmount)
  }

  return {
    quantityHeld,
    avgCost,
    costBasis,
    currentValue,
    unrealizedPnL,
    unrealizedPnLPercent,
    totalInvested: totalBuyAmount,
    totalSold: totalSellAmount,
    totalDividends,
  }
}

// ─── CRUD ────────────────────────────────────────────────────────────────────

async function list(req, res, next) {
  try {
    const investments = await prisma.investment.findMany({
      where: { userId: req.userId },
      orderBy: { createdAt: 'asc' },
    })

    const [opsAgg, divsAgg] = await Promise.all([
      prisma.investmentOperation.groupBy({
        by: ['investmentId', 'type'],
        where: { userId: req.userId },
        _sum: { quantity: true, totalAmount: true },
      }),
      prisma.investmentDividend.groupBy({
        by: ['investmentId'],
        where: { userId: req.userId },
        _sum: { totalAmount: true },
      }),
    ])

    const result = investments.map(inv => {
      const buyAgg = opsAgg.find(a => a.investmentId === inv.id && a.type === 'BUY')
      const sellAgg = opsAgg.find(a => a.investmentId === inv.id && a.type === 'SELL')
      const divAgg = divsAgg.find(a => a.investmentId === inv.id)

      const totalBuyQty = Number(buyAgg?._sum.quantity ?? 0)
      const totalBuyAmount = Number(buyAgg?._sum.totalAmount ?? 0)
      const totalSellQty = Number(sellAgg?._sum.quantity ?? 0)
      const totalDividends = Number(divAgg?._sum.totalAmount ?? 0)

      const quantityHeld = totalBuyQty - totalSellQty
      const avgCost = totalBuyQty > 0 ? totalBuyAmount / totalBuyQty : 0
      const costBasis = avgCost * quantityHeld
      const price = inv.currentPrice ? Number(inv.currentPrice) : null
      const currentValue = price !== null ? quantityHeld * price : null
      const unrealizedPnL = currentValue !== null ? currentValue - costBasis : null
      const unrealizedPnLPercent = costBasis > 0 && unrealizedPnL !== null
        ? (unrealizedPnL / costBasis) * 100
        : null

      return {
        ...inv,
        quantityHeld,
        avgCost,
        costBasis,
        currentValue,
        unrealizedPnL,
        unrealizedPnLPercent,
        totalInvested: totalBuyAmount,
        totalDividends,
      }
    })

    res.json(result)
  } catch (err) { next(err) }
}

async function create(req, res, next) {
  try {
    const data = investmentSchema.parse(req.body)
    const inv = await prisma.investment.create({
      data: { ...data, userId: req.userId },
    })
    res.status(201).json({
      ...inv,
      quantityHeld: 0, avgCost: 0, costBasis: 0,
      currentValue: null, unrealizedPnL: null, unrealizedPnLPercent: null,
      totalInvested: 0, totalDividends: 0,
    })
  } catch (err) { next(err) }
}

async function getOne(req, res, next) {
  try {
    const inv = await prisma.investment.findFirst({
      where: { id: req.params.id, userId: req.userId },
      include: {
        operations: { orderBy: { date: 'desc' }, take: 100 },
        dividends: { orderBy: { paymentDate: 'desc' }, take: 100 },
      },
    })
    if (!inv) return res.status(404).json({ error: 'Investimento não encontrado' })
    const metrics = computeMetrics(inv.operations, inv.dividends, inv.currentPrice)
    res.json({ ...inv, ...metrics })
  } catch (err) { next(err) }
}

async function update(req, res, next) {
  try {
    const data = investmentSchema.partial().extend({ isActive: z.boolean().optional() }).parse(req.body)
    const result = await prisma.investment.updateMany({
      where: { id: req.params.id, userId: req.userId },
      data,
    })
    if (!result.count) return res.status(404).json({ error: 'Investimento não encontrado' })
    const inv = await prisma.investment.findFirst({ where: { id: req.params.id, userId: req.userId } })
    res.json(inv)
  } catch (err) { next(err) }
}

async function updatePrice(req, res, next) {
  try {
    const { currentPrice } = z.object({ currentPrice: z.number().min(0) }).parse(req.body)
    const result = await prisma.investment.updateMany({
      where: { id: req.params.id, userId: req.userId },
      data: { currentPrice },
    })
    if (!result.count) return res.status(404).json({ error: 'Investimento não encontrado' })
    res.json({ message: 'Cotação atualizada' })
  } catch (err) { next(err) }
}

async function remove(req, res, next) {
  try {
    const inv = await getOwnedInvestment(req.userId, req.params.id)

    await prisma.$transaction(async (tx) => {
      // Delete linked transactions from operations
      const ops = await tx.investmentOperation.findMany({
        where: { investmentId: inv.id },
        select: { transactionId: true },
      })
      const divs = await tx.investmentDividend.findMany({
        where: { investmentId: inv.id },
        select: { transactionId: true },
      })
      const txIds = [...ops, ...divs]
        .map(r => r.transactionId)
        .filter(Boolean)

      if (txIds.length > 0) {
        await tx.transaction.deleteMany({ where: { id: { in: txIds } } })
      }
      await tx.investment.delete({ where: { id: inv.id } })
    })

    invalidateForUser(req.userId)
    res.json({ message: 'Investimento removido' })
  } catch (err) { next(err) }
}

// ─── OPERATIONS ──────────────────────────────────────────────────────────────

async function addOperation(req, res, next) {
  try {
    const inv = await getOwnedInvestment(req.userId, req.params.id)
    const data = operationSchema.parse(req.body)
    const date = new Date(data.date)
    const totalAmount = data.type === 'BUY'
      ? data.quantity * data.price + data.fees
      : data.quantity * data.price - data.fees

    const op = await prisma.$transaction(async (tx) => {
      await getOwnedAccount(tx, req.userId, data.accountId)

      const txType = data.type === 'BUY' ? 'EXPENSE' : 'INCOME'
      const catName = 'Investimentos'
      const cat = await findOrCreateCategory(tx, req.userId, catName, txType)

      const description = data.type === 'BUY'
        ? `Compra ${data.quantity} cotas ${inv.ticker}`
        : `Venda ${data.quantity} cotas ${inv.ticker}`

      const transaction = await tx.transaction.create({
        data: {
          userId: req.userId,
          accountId: data.accountId,
          categoryId: cat.id,
          type: txType,
          amount: Math.abs(totalAmount),
          description,
          date,
          tags: ['investimento'],
          isPaid: true,
          isFuture: false,
          isTransfer: false,
        },
      })

      return tx.investmentOperation.create({
        data: {
          userId: req.userId,
          investmentId: inv.id,
          type: data.type,
          quantity: data.quantity,
          price: data.price,
          fees: data.fees,
          totalAmount: Math.abs(totalAmount),
          date,
          accountId: data.accountId,
          transactionId: transaction.id,
          notes: data.notes,
        },
      })
    })

    invalidateForUser(req.userId)
    res.status(201).json(op)
  } catch (err) { next(err) }
}

async function removeOperation(req, res, next) {
  try {
    const inv = await getOwnedInvestment(req.userId, req.params.id)
    const op = await prisma.investmentOperation.findFirst({
      where: { id: req.params.opId, investmentId: inv.id },
    })
    if (!op) return res.status(404).json({ error: 'Operação não encontrada' })

    await prisma.$transaction(async (tx) => {
      if (op.transactionId) {
        await tx.transaction.deleteMany({ where: { id: op.transactionId, userId: req.userId } })
      }
      await tx.investmentOperation.delete({ where: { id: op.id } })
    })

    invalidateForUser(req.userId)
    res.json({ message: 'Operação removida' })
  } catch (err) { next(err) }
}

// ─── DIVIDENDS ───────────────────────────────────────────────────────────────

async function addDividend(req, res, next) {
  try {
    const inv = await getOwnedInvestment(req.userId, req.params.id)
    const data = dividendSchema.parse(req.body)
    const totalAmount = data.amountPerShare * data.quantity
    const paymentDate = new Date(data.paymentDate)

    const div = await prisma.$transaction(async (tx) => {
      await getOwnedAccount(tx, req.userId, data.accountId)

      const cat = await findOrCreateCategory(tx, req.userId, 'Proventos FII', 'INCOME')

      const transaction = await tx.transaction.create({
        data: {
          userId: req.userId,
          accountId: data.accountId,
          categoryId: cat.id,
          type: 'INCOME',
          amount: totalAmount,
          description: `Provento ${inv.ticker} (R$${data.amountPerShare.toFixed(4)}/cota)`,
          date: paymentDate,
          tags: ['investimento', 'provento'],
          isPaid: true,
          isFuture: false,
          isTransfer: false,
        },
      })

      return tx.investmentDividend.create({
        data: {
          userId: req.userId,
          investmentId: inv.id,
          amountPerShare: data.amountPerShare,
          quantity: data.quantity,
          totalAmount,
          paymentDate,
          referenceDate: data.referenceDate ? new Date(data.referenceDate) : null,
          accountId: data.accountId,
          transactionId: transaction.id,
          notes: data.notes,
        },
      })
    })

    invalidateForUser(req.userId)
    res.status(201).json(div)
  } catch (err) { next(err) }
}

async function removeDividend(req, res, next) {
  try {
    const inv = await getOwnedInvestment(req.userId, req.params.id)
    const div = await prisma.investmentDividend.findFirst({
      where: { id: req.params.divId, investmentId: inv.id },
    })
    if (!div) return res.status(404).json({ error: 'Provento não encontrado' })

    await prisma.$transaction(async (tx) => {
      if (div.transactionId) {
        await tx.transaction.deleteMany({ where: { id: div.transactionId, userId: req.userId } })
      }
      await tx.investmentDividend.delete({ where: { id: div.id } })
    })

    invalidateForUser(req.userId)
    res.json({ message: 'Provento removido' })
  } catch (err) { next(err) }
}

module.exports = {
  list, create, getOne, update, updatePrice, remove,
  addOperation, removeOperation,
  addDividend, removeDividend,
}
