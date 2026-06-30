const { z } = require('zod')
const { getCashflow, getCategoryBreakdown, getMonthly, getNetWorth, getForecast } = require('../services/report.service')

async function cashflow(req, res, next) {
  try {
    const months = Math.min(Math.max(1, Math.floor(Number(req.query.months) || 6)), 24)
    res.json(await getCashflow(req.userId, months))
  } catch (err) { next(err) }
}

async function monthly(req, res, next) {
  try {
    const now = new Date()
    const month = Math.min(12, Math.max(1, Math.floor(Number(req.query.month) || (now.getMonth() + 1))))
    const year = Math.max(2020, Math.floor(Number(req.query.year) || now.getFullYear()))
    res.json(await getMonthly(req.userId, month, year))
  } catch (err) { next(err) }
}

async function categories(req, res, next) {
  try {
    const type = z.enum(['INCOME', 'EXPENSE']).catch('EXPENSE').parse(req.query.type || 'EXPENSE')
    const startDate = req.query.startDate || null
    const endDate = req.query.endDate || null
    res.json(await getCategoryBreakdown(req.userId, type, startDate, endDate))
  } catch (err) { next(err) }
}

async function netWorth(req, res, next) {
  try {
    res.json(await getNetWorth(req.userId))
  } catch (err) { next(err) }
}

async function yearly(req, res, next) {
  try {
    const year = Math.max(2020, Math.floor(Number(req.query.year) || new Date().getFullYear()))
    const { getMonthly } = require('../services/report.service')
    const months = await Promise.all(
      Array.from({ length: 12 }, (_, i) => getMonthly(req.userId, i + 1, year))
    )
    res.json(months.map((m, i) => ({ month: i + 1, ...m })))
  } catch (err) { next(err) }
}

async function forecast(req, res, next) {
  try {
    const months = Math.min(Math.max(1, Math.floor(Number(req.query.months) || 6)), 12)
    res.json(await getForecast(req.userId, months))
  } catch (err) { next(err) }
}

module.exports = { cashflow, monthly, categories, netWorth, yearly, forecast }
