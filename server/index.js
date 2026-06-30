require('dotenv').config()
require('./config/env')
const { execSync } = require('child_process')
const app = require('./app')
const prisma = require('./config/database')
const { startScheduler } = require('./jobs/scheduler')

const PORT = process.env.PORT || 8080
const HOST = '0.0.0.0' // obrigatório para DisCloud

try {
  console.log('[Migration] Aplicando migrações pendentes...')
  execSync('npx prisma migrate deploy --schema=server/prisma/schema.prisma', { stdio: 'inherit' })
  console.log('[Migration] Banco de dados atualizado.')
} catch (err) {
  console.error('[Migration] Falha ao migrar:', err.message)
  process.exit(1)
}

const server = app.listen(PORT, HOST, () => {
  console.log(`FinFast rodando em http://${HOST}:${PORT}`)
  startScheduler()
})

function gracefulShutdown(signal) {
  console.log(`[${signal}] Encerrando graciosamente...`)
  server.close(async () => {
    await prisma.$disconnect()
    console.log('[Shutdown] Conexões encerradas.')
    process.exit(0)
  })
  setTimeout(() => {
    console.error('[Shutdown] Timeout — forçando encerramento.')
    process.exit(1)
  }, 10000)
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'))
process.on('SIGINT', () => gracefulShutdown('SIGINT'))
