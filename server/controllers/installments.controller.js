const { z } = require('zod')
const prisma = require('../config/database')
const { ensureStatementForDate } = require('../services/creditCard.service')

const schema = z.object({
  description: z.string().min(1).max(100),
  totalAmount: z.number().positive(),
  numberOfInstallments: z.number().int().min(2).max(360),
  startDate: z.string().datetime(),
  notes: z.string().max(500).optional(),
  accountId: z.string().optional(),
  categoryId: z.string().optional(),
})

async function getOwnedAccount(userId, accountId) {
  if (!accountId) return null
  const account = await prisma.account.findFirst({
    where: { id: accountId, userId, deletedAt: null, isActive: true },
  })
  if (!account) {
    const err = new Error('Carteira ou cartao nao encontrado')
    err.statusCode = 404
    throw err
  }
  return account
}

async function validateCategory(userId, categoryId) {
  if (!categoryId) return null
  const category = await prisma.category.findFirst({
    where: { id: categoryId, userId, type: 'EXPENSE' },
  })
  if (!category) {
    const err = new Error('Categoria de despesa nao encontrada')
    err.statusCode = 404
    throw err
  }
  return category
}

async function createInstallmentTransaction(userId, plan, entry, account, categoryId) {
  const creditCardStatementId = account.type === 'CREDIT_CARD'
    ? (await ensureStatementForDate(userId, account, entry.dueDate)).id
    : null

  const now = new Date()
  const due = new Date(entry.dueDate)
  now.setHours(0, 0, 0, 0)
  due.setHours(0, 0, 0, 0)
  const isFutureEntry = due > now

  return prisma.transaction.create({
    data: {
      userId,
      accountId: account.id,
      categoryId,
      type: 'EXPENSE',
      amount: entry.amount,
      description: `${plan.description} - Parcela ${entry.installmentNumber}/${plan.numberOfInstallments}`,
      date: account.type === 'CREDIT_CARD' ? entry.dueDate : new Date(),
      installmentId: entry.id,
      creditCardStatementId,
      isPaid: !isFutureEntry,
      isFuture: isFutureEntry,
    },
  })
}

async function list(req, res, next) {
  try {
    const plans = await prisma.installmentPlan.findMany({
      where: { userId: req.userId, deletedAt: null },
      include: { entries: { include: { transactions: true }, orderBy: { installmentNumber: 'asc' } } },
      orderBy: { createdAt: 'desc' },
    })
    res.json(plans)
  } catch (err) { next(err) }
}

async function create(req, res, next) {
  try {
    const data = schema.parse(req.body)
    const [account] = await Promise.all([
      getOwnedAccount(req.userId, data.accountId),
      validateCategory(req.userId, data.categoryId),
    ])
    if ((data.accountId && !data.categoryId) || (!data.accountId && data.categoryId)) {
      return res.status(400).json({ error: 'Informe cartao/carteira e categoria para lancar parcelas automaticamente' })
    }

    const start = new Date(data.startDate)
    const base = Math.floor((data.totalAmount / data.numberOfInstallments) * 100) / 100
    const remainder = Math.round((data.totalAmount - base * (data.numberOfInstallments - 1)) * 100) / 100

    const entriesData = Array.from({ length: data.numberOfInstallments }, (_, i) => {
      const dueDate = new Date(start)
      dueDate.setMonth(dueDate.getMonth() + i)
      return {
        installmentNumber: i + 1,
        amount: i === data.numberOfInstallments - 1 ? remainder : base,
        dueDate,
      }
    })

    // Pre-compute statement IDs for credit card (upsert is idempotent, safe outside transaction)
    const statementIdMap = new Map()
    if (account?.type === 'CREDIT_CARD' && data.categoryId) {
      for (const entry of entriesData) {
        const stmt = await ensureStatementForDate(req.userId, account, entry.dueDate)
        statementIdMap.set(entry.installmentNumber, stmt.id)
      }
    }

    const created = await prisma.$transaction(async (tx) => {
      const plan = await tx.installmentPlan.create({
        data: {
          userId: req.userId,
          description: data.description,
          totalAmount: data.totalAmount,
          numberOfInstallments: data.numberOfInstallments,
          startDate: start,
          accountId: data.accountId,
          categoryId: data.categoryId,
          notes: data.notes,
          entries: { create: entriesData },
        },
        include: { entries: { orderBy: { installmentNumber: 'asc' } } },
      })

      if (account && data.categoryId) {
        const now = new Date()
        now.setHours(0, 0, 0, 0)
        for (const entry of plan.entries) {
          const due = new Date(entry.dueDate)
          due.setHours(0, 0, 0, 0)
          const isFutureEntry = due > now
          await tx.transaction.create({
            data: {
              userId: req.userId,
              accountId: account.id,
              categoryId: data.categoryId,
              type: 'EXPENSE',
              amount: entry.amount,
              description: `${plan.description} - Parcela ${entry.installmentNumber}/${plan.numberOfInstallments}`,
              date: account.type === 'CREDIT_CARD' ? entry.dueDate : new Date(),
              installmentId: entry.id,
              creditCardStatementId: statementIdMap.get(entry.installmentNumber) || null,
              isPaid: !isFutureEntry,
              isFuture: isFutureEntry,
            },
          })
        }
      }

      return tx.installmentPlan.findUnique({
        where: { id: plan.id },
        include: { entries: { include: { transactions: true }, orderBy: { installmentNumber: 'asc' } } },
      })
    })

    res.status(201).json(created)
  } catch (err) { next(err) }
}

async function getOne(req, res, next) {
  try {
    const plan = await prisma.installmentPlan.findFirst({
      where: { id: req.params.id, userId: req.userId, deletedAt: null },
      include: { entries: { include: { transactions: true }, orderBy: { installmentNumber: 'asc' } } },
    })
    if (!plan) return res.status(404).json({ error: 'Plano de parcelas nao encontrado' })
    res.json(plan)
  } catch (err) { next(err) }
}

async function update(req, res, next) {
  try {
    const data = z.object({ description: z.string().max(100).optional(), notes: z.string().max(500).optional() }).parse(req.body)
    const result = await prisma.installmentPlan.updateMany({ where: { id: req.params.id, userId: req.userId, deletedAt: null }, data })
    if (!result.count) return res.status(404).json({ error: 'Plano não encontrado' })
    res.json(await prisma.installmentPlan.findFirst({ where: { id: req.params.id, userId: req.userId } }))
  } catch (err) { next(err) }
}

async function remove(req, res, next) {
  try {
    const now = new Date()
    await prisma.$transaction([
      prisma.installmentPlan.updateMany({
        where: { id: req.params.id, userId: req.userId, deletedAt: null },
        data: { deletedAt: now },
      }),
      prisma.transaction.updateMany({
        where: { userId: req.userId, installment: { plan: { id: req.params.id } }, deletedAt: null },
        data: { deletedAt: now },
      }),
    ])
    res.json({ message: 'Plano de parcelas removido' })
  } catch (err) { next(err) }
}

async function markEntry(req, res, next) {
  try {
    const { isPaid, accountId, categoryId } = z.object({
      isPaid: z.boolean(),
      accountId: z.string().optional(),
      categoryId: z.string().optional(),
    }).parse(req.body)

    const plan = await prisma.installmentPlan.findFirst({
      where: { id: req.params.id, userId: req.userId, deletedAt: null },
    })
    if (!plan) return res.status(404).json({ error: 'Plano nao encontrado' })

    const entry = await prisma.installmentEntry.findFirst({
      where: { id: req.params.eid, installmentPlanId: plan.id },
    })
    if (!entry) return res.status(404).json({ error: 'Parcela nao encontrada' })

    const existingTx = await prisma.transaction.findFirst({
      where: { installmentId: entry.id, userId: req.userId, deletedAt: null },
    })

    await prisma.installmentEntry.update({
      where: { id: entry.id },
      data: { isPaid, paidAt: isPaid ? new Date() : null },
    })

    if (!isPaid && existingTx) {
      await prisma.transaction.update({
        where: { id: existingTx.id },
        data: { deletedAt: new Date() },
      })
    }

    if (isPaid && accountId && categoryId && !existingTx) {
      const account = await getOwnedAccount(req.userId, accountId)
      await validateCategory(req.userId, categoryId)
      await createInstallmentTransaction(req.userId, plan, entry, account, categoryId)
    }

    res.json({ message: isPaid ? 'Parcela marcada como paga' : 'Parcela marcada como pendente' })
  } catch (err) { next(err) }
}

module.exports = { list, create, getOne, update, remove, markEntry }
