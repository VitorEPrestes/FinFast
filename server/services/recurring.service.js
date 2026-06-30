const prisma = require('../config/database')
const { ensureStatementForDate } = require('./creditCard.service')

function computeNextRunAt(rule, from = new Date()) {
  const d = new Date(from)
  switch (rule.frequency) {
    case 'DAILY':    d.setDate(d.getDate() + rule.interval); break
    case 'WEEKLY':   d.setDate(d.getDate() + 7 * rule.interval); break
    case 'BIWEEKLY': d.setDate(d.getDate() + 14 * rule.interval); break
    case 'MONTHLY':
      d.setMonth(d.getMonth() + rule.interval)
      if (rule.dayOfMonth) d.setDate(Math.min(rule.dayOfMonth, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()))
      break
    case 'YEARLY':   d.setFullYear(d.getFullYear() + rule.interval); break
  }
  return d
}

async function processRecurringRules() {
  const now = new Date()
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000)
  const rules = await prisma.recurringRule.findMany({
    where: {
      isActive: true,
      nextRunAt: { lte: now },
      OR: [{ lastRunAt: null }, { lastRunAt: { lt: oneHourAgo } }],
      AND: [{ OR: [{ endDate: null }, { endDate: { gte: now } }] }],
    },
  })

  for (const rule of rules) {
    try {
      await prisma.recurringRule.update({
        where: { id: rule.id },
        data: { lastRunAt: now },
      })

      const txData = {
        userId: rule.userId,
        type: rule.type,
        amount: rule.amount,
        description: rule.description,
        date: now,
        isPaid: true,
        recurringRuleId: rule.id,
        tags: [],
        currency: 'BRL',
      }
      if (rule.accountId) txData.accountId = rule.accountId
      if (rule.categoryId) txData.categoryId = rule.categoryId

      if (txData.accountId && txData.categoryId) {
        const account = await prisma.account.findFirst({
          where: { id: txData.accountId, userId: rule.userId, deletedAt: null },
        })
        if (account?.type === 'CREDIT_CARD') {
          txData.creditCardStatementId = (await ensureStatementForDate(rule.userId, account, now)).id
        }
        await prisma.transaction.create({ data: txData })

        const existingNotif = await prisma.notification.findFirst({
          where: {
            userId: rule.userId,
            type: 'RECURRING_CREATED',
            createdAt: { gte: new Date(now.getTime() - 60 * 60 * 1000) },
            metadata: { path: ['recurringRuleId'], equals: rule.id },
          },
        })
        if (!existingNotif) {
          await prisma.notification.create({
            data: {
              userId: rule.userId,
              type: 'RECURRING_CREATED',
              title: 'Lançamento recorrente criado',
              message: `"${rule.description}" de R$ ${Number(rule.amount).toFixed(2)} foi lançado automaticamente.`,
              metadata: { recurringRuleId: rule.id, amount: Number(rule.amount) },
            },
          }).catch(() => {})
        }
      }

      const nextRunAt = computeNextRunAt(rule, now)
      await prisma.recurringRule.update({
        where: { id: rule.id },
        data: { nextRunAt },
      })
    } catch (err) {
      console.error(`Erro ao processar regra recorrente ${rule.id}:`, err.message)
    }
  }
}

async function processFutureReminders() {
  const now = new Date()
  const reminders = await prisma.transaction.findMany({
    where: {
      isFuture: true,
      isPaid: false,
      deletedAt: null,
      reminderDate: { lte: now },
    },
    include: { user: { select: { id: true } } },
  })

  for (const tx of reminders) {
    const existing = await prisma.notification.findFirst({
      where: {
        userId: tx.userId,
        type: 'FUTURE_EXPENSE_REMINDER',
        metadata: { path: ['transactionId'], equals: tx.id },
      },
    })
    if (!existing) {
      await prisma.notification.create({
        data: {
          userId: tx.userId,
          type: 'FUTURE_EXPENSE_REMINDER',
          title: 'Lembrete de gasto futuro',
          message: `O gasto "${tx.description || 'sem descrição'}" de R$ ${Number(tx.amount).toFixed(2)} está próximo do vencimento.`,
          metadata: { transactionId: tx.id, amount: Number(tx.amount) },
        },
      })
    }

    if (tx.date <= now) {
      await prisma.transaction.update({
        where: { id: tx.id },
        data: { isFuture: false, isPaid: true },
      })
    }
  }
}

async function confirmPastFutureTransactions() {
  const now = new Date()
  await prisma.transaction.updateMany({
    where: {
      isFuture: true,
      deletedAt: null,
      date: { lte: now },
      reminderDate: null,
    },
    data: { isFuture: false, isPaid: true },
  })
}

async function processInstallmentDue() {
  const now = new Date()
  const inThreeDays = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000)

  const dueEntries = await prisma.installmentEntry.findMany({
    where: {
      isPaid: false,
      dueDate: { gte: now, lte: inThreeDays },
      plan: { deletedAt: null },
    },
    include: { plan: { select: { id: true, userId: true, description: true, numberOfInstallments: true } } },
  })

  for (const entry of dueEntries) {
    const existing = await prisma.notification.findFirst({
      where: {
        userId: entry.plan.userId,
        type: 'INSTALLMENT_DUE',
        metadata: { path: ['installmentEntryId'], equals: entry.id },
      },
    })
    if (!existing) {
      await prisma.notification.create({
        data: {
          userId: entry.plan.userId,
          type: 'INSTALLMENT_DUE',
          title: 'Parcela vencendo em breve',
          message: `A parcela ${entry.installmentNumber}/${entry.plan.numberOfInstallments} de "${entry.plan.description}" (R$ ${Number(entry.amount).toFixed(2)}) vence em ${new Date(entry.dueDate).toLocaleDateString('pt-BR')}.`,
          metadata: { installmentEntryId: entry.id, installmentPlanId: entry.plan.id, amount: Number(entry.amount) },
        },
      })
    }
  }
}

module.exports = { processRecurringRules, processFutureReminders, confirmPastFutureTransactions, processInstallmentDue, computeNextRunAt }
