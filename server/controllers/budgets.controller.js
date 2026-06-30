const { z } = require('zod')
const prisma = require('../config/database')
const { getBudgetStatus } = require('../services/budget.service')

const schema = z.object({
  categoryId: z.string(),
  month: z.number().int().min(1).max(12),
  year: z.number().int().min(2020),
  limitAmount: z.number().positive(),
  alertAt: z.number().int().min(1).max(100).default(80),
})

async function list(req, res, next) {
  try {
    const month = req.query.month ? Math.min(12, Math.max(1, Math.floor(Number(req.query.month)))) : undefined
    const year = req.query.year ? Math.max(2020, Math.floor(Number(req.query.year))) : undefined
    const where = {
      userId: req.userId,
      ...(month && { month }),
      ...(year && { year }),
    }
    const budgets = await prisma.budget.findMany({ where, include: { category: true }, orderBy: { createdAt: 'asc' } })
    res.json(budgets)
  } catch (err) { next(err) }
}

async function status(req, res, next) {
  try {
    const { month, year } = req.query
    const result = await getBudgetStatus(req.userId, month ? Number(month) : undefined, year ? Number(year) : undefined)
    res.json(result)
  } catch (err) { next(err) }
}

async function create(req, res, next) {
  try {
    const data = schema.parse(req.body)
    const category = await prisma.category.findFirst({ where: { id: data.categoryId, userId: req.userId } })
    if (!category) return res.status(404).json({ error: 'Categoria não encontrada' })
    const budget = await prisma.budget.create({ data: { ...data, userId: req.userId }, include: { category: true } })
    res.status(201).json(budget)
  } catch (err) { next(err) }
}

async function update(req, res, next) {
  try {
    const data = schema.partial().parse(req.body)
    await prisma.budget.updateMany({ where: { id: req.params.id, userId: req.userId }, data })
    const b = await prisma.budget.findFirst({ where: { id: req.params.id, userId: req.userId }, include: { category: true } })
    res.json(b)
  } catch (err) { next(err) }
}

async function remove(req, res, next) {
  try {
    await prisma.budget.deleteMany({ where: { id: req.params.id, userId: req.userId } })
    res.json({ message: 'Orçamento removido' })
  } catch (err) { next(err) }
}

module.exports = { list, status, create, update, remove }
