function buildDateOrStatementFilter(parsedStartDate, parsedEndDate) {
  if (!parsedStartDate && !parsedEndDate) return {}
  const dateRange = {
    ...(parsedStartDate && { gte: parsedStartDate }),
    ...(parsedEndDate && { lte: parsedEndDate }),
  }
  return {
    OR: [
      { account: { type: { not: 'CREDIT_CARD' } }, date: dateRange },
      { account: { type: 'CREDIT_CARD' }, creditCardStatementId: { not: null }, creditCardStatement: { closingDate: dateRange } },
      { account: { type: 'CREDIT_CARD' }, creditCardStatementId: null, date: dateRange },
    ],
  }
}

function queryDate(value, endOfDay = false) {
  if (!value) return undefined

  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split('-').map(Number)
    return new Date(
      Date.UTC(
        year,
        month - 1,
        day,
        endOfDay ? 23 : 0,
        endOfDay ? 59 : 0,
        endOfDay ? 59 : 0,
        endOfDay ? 999 : 0
      )
    )
  }

  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? undefined : parsed
}

module.exports = { buildDateOrStatementFilter, queryDate }
