const { z } = require('zod')
const prisma = require('../config/database')
const { getCreditCardSummary } = require('../services/creditCard.service')
const { invalidateForUser } = require('../utils/cache')

const schema = z.object({
  name: z.string().min(1).max(60),
  type: z.enum(['CHECKING', 'SAVINGS', 'CREDIT_CARD', 'INVESTMENT', 'CASH', 'OTHER']),
  currency: z.string().length(3).default('BRL'),
  initialBalance: z.number().default(0),
  creditLimit: z.number().nonnegative().optional().nullable(),
  closingDay: z.number().int().min(1).max(31).optional().nullable(),
  dueDay: z.number().int().min(1).max(31).optional().nullable(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().nullable(),
  icon: z.string().max(50).optional().nullable(),
})

function hasOwn(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key)
}

function normalizeAccountData(data, finalType, useDefaults = false) {
  const normalized = { ...data }

  if (finalType === 'CREDIT_CARD') {
    normalized.initialBalance = 0
    if (useDefaults || hasOwn(normalized, 'creditLimit')) normalized.creditLimit = normalized.creditLimit ?? 0
    if (useDefaults || hasOwn(normalized, 'closingDay')) normalized.closingDay = normalized.closingDay ?? 10
    if (useDefaults || hasOwn(normalized, 'dueDay')) normalized.dueDay = normalized.dueDay ?? 15
  } else {
    normalized.creditLimit = null
    normalized.closingDay = null
    normalized.dueDay = null
  }

  return normalized
}

async function getAccountMetrics(acc) {
  if (acc.type === 'CREDIT_CARD') {
    const summary = await getCreditCardSummary(acc.userId, acc)
    return {
      ...acc,
      ...summary,
      balance: summary.availableLimit,
    }
  }

  const [agg, payments] = await Promise.all([
    prisma.transaction.groupBy({
      by: ['type'],
      where: { accountId: acc.id, deletedAt: null, isPaid: true, isFuture: false },
      _sum: { amount: true },
    }),
    prisma.creditCardPayment.aggregate({
      where: { fromAccountId: acc.id, userId: acc.userId },
      _sum: { amount: true },
    }),
  ])
  const income = Number(agg.find(a => a.type === 'INCOME')?._sum.amount ?? 0)
  const expense = Number(agg.find(a => a.type === 'EXPENSE')?._sum.amount ?? 0)
  const statementPayments = Number(payments._sum.amount ?? 0)
  const balance = parseFloat((Number(acc.initialBalance) + income - expense - statementPayments).toFixed(2))

  return { ...acc, balance, statementPayments }
}

async function list(req, res, next) {
  try {
    const accounts = await prisma.account.findMany({
      where: { userId: req.userId, deletedAt: null },
      include: { _count: { select: { transactions: true } } },
      orderBy: { createdAt: 'asc' },
    })

    const accountIds = accounts.map(a => a.id)

    const [txAggregates, paymentAggregates] = await Promise.all([
      prisma.transaction.groupBy({
        by: ['accountId', 'type'],
        where: { accountId: { in: accountIds }, deletedAt: null, isPaid: true, isFuture: false },
        _sum: { amount: true },
      }),
      prisma.creditCardPayment.groupBy({
        by: ['fromAccountId'],
        where: { fromAccountId: { in: accountIds } },
        _sum: { amount: true },
      }),
    ])

    const withMetrics = await Promise.all(accounts.map(async (acc) => {
      if (acc.type === 'CREDIT_CARD') {
        const summary = await getCreditCardSummary(acc.userId, acc)
        return { ...acc, ...summary, balance: summary.availableLimit }
      }

      const accTx = txAggregates.filter(a => a.accountId === acc.id)
      const income = Number(accTx.find(a => a.type === 'INCOME')?._sum.amount ?? 0)
      const expense = Number(accTx.find(a => a.type === 'EXPENSE')?._sum.amount ?? 0)
      const statementPayments = Number(
        paymentAggregates.find(p => p.fromAccountId === acc.id)?._sum.amount ?? 0
      )
      const balance = parseFloat((Number(acc.initialBalance) + income - expense - statementPayments).toFixed(2))

      return { ...acc, balance, statementPayments }
    }))

    res.json(withMetrics)
  } catch (err) { next(err) }
}

async function create(req, res, next) {
  try {
    const data = schema.parse(req.body)
    const account = await prisma.account.create({
      data: { ...normalizeAccountData(data, data.type, true), userId: req.userId },
    })
    invalidateForUser(req.userId)
    res.status(201).json(account)
  } catch (err) { next(err) }
}

async function getOne(req, res, next) {
  try {
    const account = await prisma.account.findFirst({
      where: { id: req.params.id, userId: req.userId, deletedAt: null },
    })
    if (!account) return res.status(404).json({ error: 'Forma de pagamento nao encontrada' })
    res.json(await getAccountMetrics(account))
  } catch (err) { next(err) }
}

async function update(req, res, next) {
  try {
    const existing = await prisma.account.findFirst({
      where: { id: req.params.id, userId: req.userId, deletedAt: null },
    })
    if (!existing) return res.status(404).json({ error: 'Forma de pagamento nao encontrada' })

    const data = schema.partial().parse(req.body)
    const finalType = data.type || existing.type
    const updated = await prisma.account.update({
      where: { id: req.params.id },
      data: normalizeAccountData(data, finalType, data.type === 'CREDIT_CARD'),
    })
    invalidateForUser(req.userId)
    res.json(await getAccountMetrics(updated))
  } catch (err) { next(err) }
}

async function remove(req, res, next) {
  try {
    const existing = await prisma.account.findFirst({
      where: { id: req.params.id, userId: req.userId, deletedAt: null },
    })
    if (!existing) return res.status(404).json({ error: 'Forma de pagamento nao encontrada' })

    const now = new Date()
    await prisma.$transaction([
      prisma.account.updateMany({
        where: { id: req.params.id, userId: req.userId, deletedAt: null },
        data: { deletedAt: now, isActive: false },
      }),
      prisma.recurringRule.updateMany({
        where: { accountId: req.params.id, userId: req.userId, isActive: true },
        data: { isActive: false },
      }),
    ])

    invalidateForUser(req.userId)
    res.json({ message: 'Forma de pagamento removida' })
  } catch (err) { next(err) }
}

async function adjustBalance(req, res, next) {
  try {
    const { desiredBalance } = req.body
    if (typeof desiredBalance !== 'number') {
      return res.status(400).json({ error: 'desiredBalance deve ser um número' })
    }

    const account = await prisma.account.findFirst({
      where: { id: req.params.id, userId: req.userId, deletedAt: null },
    })
    if (!account) return res.status(404).json({ error: 'Conta não encontrada' })
    if (account.type === 'CREDIT_CARD') {
      return res.status(400).json({ error: 'Não é possível ajustar saldo de cartão de crédito' })
    }

    const metrics = await getAccountMetrics(account)
    const delta = parseFloat((desiredBalance - metrics.balance).toFixed(2))
    if (Math.abs(delta) < 0.01) return res.json({ adjusted: false })

    const type = delta > 0 ? 'INCOME' : 'EXPENSE'
    const amount = Math.abs(delta)

    let category = await prisma.category.findFirst({
      where: { userId: req.userId, name: 'Correção de Saldo', type },
    })
    if (!category) {
      category = await prisma.category.create({
        data: { userId: req.userId, name: 'Correção de Saldo', type, isDefault: true },
      })
    }

    const tx = await prisma.transaction.create({
      data: {
        userId: req.userId,
        accountId: account.id,
        categoryId: category.id,
        type,
        amount,
        description: 'Correção de saldo',
        isPaid: true,
        isFuture: false,
        isTransfer: false,
        isAdjustment: true,
        date: new Date(),
        tags: [],
      },
    })

    invalidateForUser(req.userId)
    res.json({ adjusted: true, delta, transaction: tx })
  } catch (err) { next(err) }
}

module.exports = { list, create, getOne, update, remove, adjustBalance }
