const { z } = require('zod')
const prisma = require('../config/database')

const schema = z.object({
  name: z.string().min(1).max(60),
  description: z.string().max(500).optional(),
  targetAmount: z.number().positive(),
  deadline: z.string().datetime().optional().nullable(),
  icon: z.string().max(50).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
})

async function list(req, res, next) {
  try {
    const page = Math.max(1, Number(req.query.page) || 1)
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20))
    const [goals, total] = await Promise.all([
      prisma.goal.findMany({
        where: { userId: req.userId },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.goal.count({ where: { userId: req.userId } }),
    ])
    res.json({ goals, pagination: { page, limit, total, pages: Math.ceil(total / limit) } })
  } catch (err) { next(err) }
}

async function create(req, res, next) {
  try {
    const data = schema.parse(req.body)
    const goal = await prisma.goal.create({
      data: {
        ...data,
        userId: req.userId,
        deadline: data.deadline ? new Date(data.deadline) : null,
      },
    })
    res.status(201).json(goal)
  } catch (err) { next(err) }
}

async function getOne(req, res, next) {
  try {
    const goal = await prisma.goal.findFirst({
      where: { id: req.params.id, userId: req.userId },
      include: { contributions: { orderBy: { date: 'desc' } } },
    })
    if (!goal) return res.status(404).json({ error: 'Meta não encontrada' })
    res.json(goal)
  } catch (err) { next(err) }
}

async function update(req, res, next) {
  try {
    const data = schema.partial().extend({ status: z.enum(['ACTIVE', 'COMPLETED', 'PAUSED', 'CANCELLED']).optional() }).parse(req.body)
    if (data.deadline) data.deadline = new Date(data.deadline)
    const result = await prisma.goal.updateMany({ where: { id: req.params.id, userId: req.userId }, data })
    if (!result.count) return res.status(404).json({ error: 'Meta não encontrada' })
    res.json(await prisma.goal.findFirst({ where: { id: req.params.id, userId: req.userId } }))
  } catch (err) { next(err) }
}

async function remove(req, res, next) {
  try {
    await prisma.goal.deleteMany({ where: { id: req.params.id, userId: req.userId } })
    res.json({ message: 'Meta removida' })
  } catch (err) { next(err) }
}

async function addContribution(req, res, next) {
  try {
    const { amount, note } = z.object({
      amount: z.number().positive().max(1_000_000_000),
      note: z.string().max(500).optional(),
    }).parse(req.body)

    const goal = await prisma.goal.findFirst({ where: { id: req.params.id, userId: req.userId } })
    if (!goal) return res.status(404).json({ error: 'Meta não encontrada' })

    const contribution = await prisma.$transaction(async (tx) => {
      const contrib = await tx.goalContribution.create({
        data: { goalId: goal.id, amount, note },
      })
      const updated = await tx.goal.update({
        where: { id: goal.id },
        data: { currentAmount: { increment: amount } },
      })
      const isCompleted = Number(updated.currentAmount) >= Number(updated.targetAmount)
      if (isCompleted && updated.status !== 'COMPLETED') {
        await tx.goal.update({
          where: { id: goal.id },
          data: { status: 'COMPLETED' },
        })
        await tx.notification.create({
          data: {
            userId: req.userId,
            type: 'GOAL_REACHED',
            title: `Meta atingida: ${goal.name}!`,
            message: `Parabéns! Você atingiu sua meta "${goal.name}".`,
            metadata: { goalId: goal.id },
          },
        })
      }
      return contrib
    })

    res.status(201).json(contribution)
  } catch (err) { next(err) }
}

async function removeContribution(req, res, next) {
  try {
    const goal = await prisma.goal.findFirst({
      where: { id: req.params.id, userId: req.userId },
    })
    if (!goal) return res.status(404).json({ error: 'Meta não encontrada' })

    const contribution = await prisma.goalContribution.findFirst({
      where: { id: req.params.cid, goalId: goal.id },
    })
    if (!contribution) return res.status(404).json({ error: 'Aporte não encontrado' })

    await prisma.$transaction(async (tx) => {
      await tx.goalContribution.delete({ where: { id: contribution.id } })
      const updated = await tx.goal.update({
        where: { id: goal.id },
        data: { currentAmount: { decrement: Number(contribution.amount) } },
      })
      const newCurrent = Math.max(Number(updated.currentAmount), 0)
      if (newCurrent <= 0) {
        await tx.goal.update({ where: { id: goal.id }, data: { currentAmount: 0 } })
      }
      if (goal.status === 'COMPLETED' && newCurrent < Number(goal.targetAmount)) {
        await tx.goal.update({ where: { id: goal.id }, data: { status: 'ACTIVE' } })
      }
    })

    res.json({ message: 'Aporte removido' })
  } catch (err) { next(err) }
}

module.exports = { list, create, getOne, update, remove, addContribution, removeContribution }
