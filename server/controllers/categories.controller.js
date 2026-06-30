const { z } = require('zod')
const prisma = require('../config/database')

const schema = z.object({
  name: z.string().min(1).max(40),
  type: z.enum(['INCOME', 'EXPENSE']),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  icon: z.string().min(1).max(50),
})

async function list(req, res, next) {
  try {
    const categories = await prisma.category.findMany({
      where: { userId: req.userId },
      orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
    })
    res.json(categories)
  } catch (err) { next(err) }
}

async function create(req, res, next) {
  try {
    const data = schema.parse(req.body)
    const cat = await prisma.category.create({ data: { ...data, userId: req.userId } })
    res.status(201).json(cat)
  } catch (err) { next(err) }
}

async function update(req, res, next) {
  try {
    const data = schema.partial().parse(req.body)
    const cat = await prisma.category.updateMany({
      where: { id: req.params.id, userId: req.userId },
      data,
    })
    if (!cat.count) return res.status(404).json({ error: 'Categoria não encontrada' })
    res.json(await prisma.category.findFirst({ where: { id: req.params.id, userId: req.userId } }))
  } catch (err) { next(err) }
}

async function remove(req, res, next) {
  try {
    const txCount = await prisma.transaction.count({
      where: { categoryId: req.params.id, userId: req.userId, deletedAt: null },
    })
    if (txCount > 0) {
      return res.status(400).json({ error: 'Categoria possui transações vinculadas e não pode ser excluída' })
    }
    await prisma.$transaction([
      prisma.budget.deleteMany({ where: { categoryId: req.params.id, userId: req.userId } }),
      prisma.recurringRule.updateMany({
        where: { categoryId: req.params.id, userId: req.userId, isActive: true },
        data: { isActive: false },
      }),
      prisma.category.deleteMany({ where: { id: req.params.id, userId: req.userId } }),
    ])
    res.json({ message: 'Categoria removida' })
  } catch (err) { next(err) }
}

module.exports = { list, create, update, remove }
