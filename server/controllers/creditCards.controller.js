const { z } = require('zod')
const {
  listCardsOverview,
  listStatements,
  getCurrentStatement,
  listDueStatements,
  listStatementsByMonth,
  createStatementPayment,
  deleteStatementPayment,
} = require('../services/creditCard.service')

const paymentSchema = z.object({
  fromAccountId: z.string(),
  amount: z.number().positive(),
  paymentDate: z.string().datetime().optional(),
  notes: z.string().max(500).optional(),
})

async function overview(req, res, next) {
  try {
    res.json(await listCardsOverview(req.userId))
  } catch (err) { next(err) }
}

async function due(req, res, next) {
  try {
    const days = Math.min(Number(req.query.days) || 30, 365)
    res.json(await listDueStatements(req.userId, days))
  } catch (err) { next(err) }
}

async function statements(req, res, next) {
  try {
    const limit = Math.min(Number(req.query.limit) || 12, 36)
    const includeDetails = req.query.includeDetails === 'true'
    res.json(await listStatements(req.userId, req.params.accountId, { limit, includeDetails }))
  } catch (err) { next(err) }
}

async function currentStatement(req, res, next) {
  try {
    res.json(await getCurrentStatement(req.userId, req.params.accountId))
  } catch (err) { next(err) }
}

async function payStatement(req, res, next) {
  try {
    const data = paymentSchema.parse(req.body)
    const payment = await createStatementPayment(req.userId, req.params.statementId, data)
    res.status(201).json(payment)
  } catch (err) { next(err) }
}

async function removePayment(req, res, next) {
  try {
    res.json(await deleteStatementPayment(req.userId, req.params.paymentId))
  } catch (err) { next(err) }
}

async function statementsByMonth(req, res, next) {
  try {
    const y = parseInt(req.query.year, 10)
    const m = parseInt(req.query.month, 10)
    if (!y || !m || m < 1 || m > 12) return res.status(400).json({ error: 'Informe year e month validos' })
    res.json(await listStatementsByMonth(req.userId, y, m))
  } catch (err) { next(err) }
}

module.exports = { overview, due, statements, currentStatement, payStatement, removePayment, statementsByMonth }
