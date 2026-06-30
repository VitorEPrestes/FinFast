const cron = require('node-cron')
const prisma = require('../config/database')
const { processRecurringRules, processFutureReminders, confirmPastFutureTransactions, processInstallmentDue } = require('../services/recurring.service')

let isRunning = false

async function cleanupOldNotifications() {
  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - 30)
  const { count } = await prisma.notification.deleteMany({
    where: {
      OR: [
        { isRead: true, createdAt: { lt: cutoff } },
        { deletedAt: { not: null } },
      ],
    },
  })
  if (count > 0) console.log(`[Scheduler] ${count} notificações antigas removidas.`)
}

async function cleanupExpiredTokens() {
  const { count } = await prisma.refreshToken.deleteMany({
    where: {
      OR: [
        { expiresAt: { lt: new Date() } },
        { revokedAt: { not: null } },
      ],
    },
  })
  if (count > 0) console.log(`[Scheduler] ${count} refresh tokens expirados removidos.`)
}

async function runJobWithRetry(fn, name, maxRetries = 3) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      await fn()
      return { name, status: 'ok' }
    } catch (err) {
      console.error(`[Scheduler] ${name} falhou (tentativa ${attempt}/${maxRetries}):`, err.message)
      if (attempt === maxRetries) return { name, status: 'failed', error: err.message }
      await new Promise(r => setTimeout(r, 2000 * attempt))
    }
  }
}

async function runAllJobs() {
  if (isRunning) {
    console.log('[Scheduler] Já em execução, pulando.')
    return
  }
  isRunning = true
  const start = Date.now()
  console.log('[Scheduler] Iniciando jobs...')

  try {
    const results = await Promise.allSettled([
      runJobWithRetry(processRecurringRules, 'RecurringRules'),
      runJobWithRetry(processFutureReminders, 'FutureReminders'),
      runJobWithRetry(confirmPastFutureTransactions, 'ConfirmPastFuture'),
      runJobWithRetry(processInstallmentDue, 'InstallmentDue'),
      runJobWithRetry(cleanupOldNotifications, 'CleanupNotifications'),
      runJobWithRetry(cleanupExpiredTokens, 'CleanupExpiredTokens'),
    ])

    const failed = results
      .map(r => r.value || r.reason)
      .filter(r => r?.status === 'failed')

    if (failed.length > 0) {
      console.error(`[Scheduler] ${failed.length} job(s) falharam:`, failed.map(f => f.name).join(', '))
    }

    console.log(`[Scheduler] Concluído em ${Date.now() - start}ms.`)
  } finally {
    isRunning = false
  }
}

function startScheduler() {
  runAllJobs()

  const tz = process.env.SCHEDULER_TIMEZONE || 'America/Sao_Paulo'
  cron.schedule('0 */6 * * *', runAllJobs, { timezone: tz })

  console.log(`[Scheduler] Agendador iniciado — a cada 6h (timezone: ${tz}).`)
}

module.exports = { startScheduler }
