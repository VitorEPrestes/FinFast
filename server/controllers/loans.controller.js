const { z } = require('zod')
const prisma = require('../config/database')
const { buildPaymentSchedule } = require('../services/loan.service')

const createSchema = z.object({
  name: z.string().min(1).max(100),
  lender: z.string().max(100).optional(),
  principal: z.number().positive(),
  interestRate: z.number().min(0).max(100).default(0),
  numberOfPayments: z.number().int().min(1).max(360),
  startDate: z.string().datetime(),
  accountId: z.string().optional(),
  categoryId: z.string().optional(),
  notes: z.string().max(500).optional(),
})

async function list(req, res, next) {
  try {
    const loans = await prisma.loan.findMany({
      where: { userId: req.userId, deletedAt: null },
      include: {
        payments: { orderBy: { paymentNumber: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
    })

    const enriched = loans.map(loan => {
      const totalPaid = loan.payments.filter(p => p.isPaid).reduce((s, p) => s + Number(p.amount), 0)
      const totalDue = loan.payments.reduce((s, p) => s + Number(p.amount), 0)
      const remaining = loan.payments.filter(p => !p.isPaid).reduce((s, p) => s + Number(p.amount), 0)
      const paidCount = loan.payments.filter(p => p.isPaid).length
      return { ...loan, totalPaid, totalDue, remaining, paidCount }
    })

    res.json(enriched)
  } catch (err) { next(err) }
}

async function create(req, res, next) {
  try {
    const data = createSchema.parse(req.body)

    if (data.accountId) {
      const account = await prisma.account.findFirst({
        where: { id: data.accountId, userId: req.userId, deletedAt: null, isActive: true, type: { not: 'CREDIT_CARD' } },
      })
      if (!account) return res.status(404).json({ error: 'Conta não encontrada' })
    }

    if (data.categoryId) {
      const category = await prisma.category.findFirst({
        where: { id: data.categoryId, userId: req.userId, type: 'EXPENSE' },
      })
      if (!category) return res.status(404).json({ error: 'Categoria não encontrada' })
    }

    const schedule = buildPaymentSchedule(
      data.principal,
      data.interestRate,
      data.numberOfPayments,
      new Date(data.startDate),
    )

    const loan = await prisma.loan.create({
      data: {
        userId: req.userId,
        name: data.name,
        lender: data.lender,
        principal: data.principal,
        interestRate: data.interestRate,
        numberOfPayments: data.numberOfPayments,
        startDate: new Date(data.startDate),
        accountId: data.accountId,
        categoryId: data.categoryId,
        notes: data.notes,
        payments: {
          create: schedule.map(p => ({
            paymentNumber: p.paymentNumber,
            amount: p.amount,
            principalPart: p.principalPart,
            interestPart: p.interestPart,
            dueDate: p.dueDate,
          })),
        },
      },
      include: { payments: { orderBy: { paymentNumber: 'asc' } } },
    })

    res.status(201).json(loan)
  } catch (err) { next(err) }
}

async function payPayment(req, res, next) {
  try {
    const payment = await prisma.loanPayment.findFirst({
      where: { id: req.params.paymentId, loan: { userId: req.userId, deletedAt: null } },
      include: { loan: true },
    })
    if (!payment) return res.status(404).json({ error: 'Parcela não encontrada' })
    if (payment.isPaid) return res.status(400).json({ error: 'Parcela já paga' })

    const loan = payment.loan
    const accountId = loan.accountId
    const categoryId = loan.categoryId

    if (!accountId || !categoryId) {
      return res.status(400).json({ error: 'Empréstimo precisa de conta e categoria para registrar pagamento' })
    }

    const account = await prisma.account.findFirst({
      where: { id: accountId, userId: req.userId, deletedAt: null },
    })
    if (!account) return res.status(404).json({ error: 'Conta não encontrada' })

    const now = new Date()
    const result = await prisma.$transaction(async tx => {
      const transaction = await tx.transaction.create({
        data: {
          userId: req.userId,
          accountId,
          categoryId,
          type: 'EXPENSE',
          amount: payment.amount,
          description: `${loan.name} — Parcela ${payment.paymentNumber}/${loan.numberOfPayments}`,
          date: now,
          isPaid: true,
          isFuture: false,
        },
      })

      await tx.loanPayment.update({
        where: { id: payment.id },
        data: { isPaid: true, paidAt: now, transactionId: transaction.id },
      })

      const unpaid = await tx.loanPayment.count({ where: { loanId: loan.id, isPaid: false } })
      if (unpaid === 0) {
        await tx.loan.update({ where: { id: loan.id }, data: { status: 'PAID' } })
      }

      return transaction
    })

    res.json({ message: 'Pagamento registrado', transaction: result })
  } catch (err) { next(err) }
}

async function remove(req, res, next) {
  try {
    const loan = await prisma.loan.findFirst({
      where: { id: req.params.id, userId: req.userId, deletedAt: null },
    })
    if (!loan) return res.status(404).json({ error: 'Empréstimo não encontrado' })

    await prisma.loan.update({
      where: { id: loan.id },
      data: { deletedAt: new Date(), status: 'CANCELLED' },
    })

    res.json({ message: 'Empréstimo removido' })
  } catch (err) { next(err) }
}

module.exports = { list, create, payPayment, remove }
