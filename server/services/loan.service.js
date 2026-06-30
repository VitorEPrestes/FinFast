function buildPaymentSchedule(principal, monthlyRatePercent, numberOfPayments, startDate) {
  const principalNum = Number(principal)
  const n = numberOfPayments
  const monthlyRate = Number(monthlyRatePercent) / 100
  const payments = []
  let remaining = principalNum

  if (monthlyRate === 0) {
    const installment = Math.round((principalNum / n) * 100) / 100
    for (let i = 0; i < n; i++) {
      const due = new Date(startDate)
      due.setMonth(due.getMonth() + i)
      const amount = i === n - 1
        ? Math.round((principalNum - installment * (n - 1)) * 100) / 100
        : installment
      payments.push({
        paymentNumber: i + 1,
        amount,
        principalPart: amount,
        interestPart: 0,
        dueDate: due,
      })
    }
    return payments
  }

  const pmt = principalNum * (monthlyRate * Math.pow(1 + monthlyRate, n)) / (Math.pow(1 + monthlyRate, n) - 1)

  for (let i = 0; i < n; i++) {
    const interestPart = Math.round(remaining * monthlyRate * 100) / 100
    let principalPart = Math.round((pmt - interestPart) * 100) / 100
    if (i === n - 1) {
      principalPart = Math.round(remaining * 100) / 100
    }
    const amount = Math.round((principalPart + interestPart) * 100) / 100
    remaining = Math.round((remaining - principalPart) * 100) / 100

    const due = new Date(startDate)
    due.setMonth(due.getMonth() + i)

    payments.push({
      paymentNumber: i + 1,
      amount,
      principalPart,
      interestPart,
      dueDate: due,
    })
  }

  return payments
}

module.exports = { buildPaymentSchedule }
