const { z } = require('zod')
const prisma = require('../config/database')
const { computeNextRunAt } = require('../services/recurring.service')
const { ensureStatementForDate } = require('../services/creditCard.service')

const schema = z.object({
  description: z.string().min(1).max(100),
  amount: z.number().positive(),
  type: z.enum(['INCOME', 'EXPENSE']),
  categoryId: z.string(),
  accountId: z.string(),
  frequency: z.enum(['DAILY', 'WEEKLY', 'BIWEEKLY', 'MONTHLY', 'YEARLY']),
  interval: z.number().int().min(1).default(1),
  startDate: z.string().datetime(),
  endDate: z.string().datetime().optional().nullable(),
  dayOfMonth: z.number().int().min(1).max(31).optional().nullable(),
  dayOfWeek: z.number().int().min(0).max(6).optional().nullable(),
})

async function list(req, res, next) {
  try {
    const rules = await prisma.recurringRule.findMany({
      where: { userId: req.userId },
      orderBy: { createdAt: 'desc' },
    })
    res.json(rules)
  } catch (err) { next(err) }
}

async function create(req, res, next) {
  try {
    const data = schema.parse(req.body)
    const [account, category] = await Promise.all([
      prisma.account.findFirst({ where: { id: data.accountId, userId: req.userId, deletedAt: null, isActive: true } }),
      prisma.category.findFirst({ where: { id: data.categoryId, userId: req.userId, type: data.type } }),
    ])
    if (!account) return res.status(404).json({ error: 'Conta não encontrada ou inativa' })
    if (!category) return res.status(404).json({ error: 'Categoria não encontrada para este tipo' })
    const startDate = new Date(data.startDate)
    const nextRunAt = startDate <= new Date() ? new Date() : startDate

    const rule = await prisma.recurringRule.create({
      data: {
        ...data,
        userId: req.userId,
        startDate,
        endDate: data.endDate ? new Date(data.endDate) : null,
        nextRunAt,
      },
    })
    res.status(201).json(rule)
  } catch (err) { next(err) }
}

async function getOne(req, res, next) {
  try {
    const rule = await prisma.recurringRule.findFirst({
      where: { id: req.params.id, userId: req.userId },
      include: { transactions: { orderBy: { date: 'desc' }, take: 20 } },
    })
    if (!rule) return res.status(404).json({ error: 'Regra não encontrada' })
    res.json(rule)
  } catch (err) { next(err) }
}

async function update(req, res, next) {
  try {
    const data = schema.partial().extend({ isActive: z.boolean().optional() }).parse(req.body)
    const result = await prisma.recurringRule.updateMany({ where: { id: req.params.id, userId: req.userId, isActive: true }, data })
    if (!result.count) return res.status(404).json({ error: 'Regra não encontrada' })
    res.json(await prisma.recurringRule.findFirst({ where: { id: req.params.id, userId: req.userId } }))
  } catch (err) { next(err) }
}

async function remove(req, res, next) {
  try {
    await prisma.recurringRule.updateMany({
      where: { id: req.params.id, userId: req.userId },
      data: { isActive: false },
    })
    res.json({ message: 'Regra desativada' })
  } catch (err) { next(err) }
}

async function runNow(req, res, next) {
  try {
    const rule = await prisma.recurringRule.findFirst({ where: { id: req.params.id, userId: req.userId, isActive: true } })
    if (!rule) return res.status(404).json({ error: 'Regra não encontrada ou inativa' })
    if (!rule.accountId || !rule.categoryId) {
      return res.status(400).json({ error: 'Regra precisa de conta e categoria para gerar transação' })
    }

    const now = new Date()
    const account = await prisma.account.findFirst({
      where: { id: rule.accountId, userId: req.userId, deletedAt: null },
    })
    const creditCardStatementId = account?.type === 'CREDIT_CARD'
      ? (await ensureStatementForDate(req.userId, account, now)).id
      : null
    await prisma.$transaction([
      prisma.transaction.create({
        data: {
          userId: req.userId,
          accountId: rule.accountId,
          categoryId: rule.categoryId,
          type: rule.type,
          amount: rule.amount,
          description: rule.description,
          date: now,
          isPaid: true,
          creditCardStatementId,
          recurringRuleId: rule.id,
          tags: [],
          currency: 'BRL',
        },
      }),
      prisma.recurringRule.update({
        where: { id: rule.id },
        data: { lastRunAt: now, nextRunAt: computeNextRunAt(rule, now) },
      }),
    ])

    res.json({ message: 'Transação gerada com sucesso' })
  } catch (err) { next(err) }
}

module.exports = { list, create, getOne, update, remove, runNow }
