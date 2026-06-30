const express = require('express')
const path = require('path')
const helmet = require('helmet')
const cors = require('cors')
const compression = require('compression')
const cookieParser = require('cookie-parser')
const csurf = require('csurf')

const { generalLimiter } = require('./middleware/rateLimiter')

const app = express()

// DisCloud usa proxy reverso — necessário para rate-limit e cookies funcionarem
app.set('trust proxy', 1)

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", 'https://static.cloudflareinsights.com'],
      scriptSrcElem: ["'self'", 'https://static.cloudflareinsights.com'],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      styleSrcElem: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'", 'https://cloudflareinsights.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
    },
  },
}))
app.use('/api', generalLimiter)
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  credentials: true,
}))
app.use(compression())
app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use(cookieParser())

const csrfProtection = csurf({
  cookie: {
    key: '_csrf',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  },
})

// CSRF: validar Origin em requests que modificam dados
const allowedOrigin = process.env.CORS_ORIGIN || 'http://localhost:5173'
app.use('/api', (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next()
  const origin = req.get('Origin')
  if (origin && origin !== allowedOrigin) {
    return res.status(403).json({ error: 'Origem não autorizada' })
  }
  next()
})

// CSRF em endpoints autenticados por cookie de refresh
app.use(['/api/auth/logout', '/api/auth/refresh'], csrfProtection)
app.get('/api/auth/csrf-token', csrfProtection, (req, res) => {
  res.json({ csrfToken: req.csrfToken() })
})

// Health check
app.get('/api/health', async (req, res) => {
  try {
    await require('./config/database').$queryRaw`SELECT 1`
    res.json({ status: 'ok', db: 'connected', uptime: process.uptime(), time: new Date() })
  } catch {
    res.status(503).json({ status: 'error', db: 'disconnected', time: new Date() })
  }
})

// Rotas da API
app.use('/api/auth',          require('./routes/auth.routes'))
app.use('/api/users',         require('./routes/users.routes'))
app.use('/api/accounts',      require('./routes/accounts.routes'))
app.use('/api/credit-cards',  require('./routes/creditCards.routes'))
app.use('/api/transactions',  require('./routes/transactions.routes'))
app.use('/api/categories',    require('./routes/categories.routes'))
app.use('/api/budgets',       require('./routes/budgets.routes'))
app.use('/api/goals',         require('./routes/goals.routes'))
app.use('/api/installments',  require('./routes/installments.routes'))
app.use('/api/recurring',     require('./routes/recurring.routes'))
app.use('/api/reports',       require('./routes/reports.routes'))
app.use('/api/export',        require('./routes/export.routes'))
app.use('/api/notifications', require('./routes/notifications.routes'))
app.use('/api/savings-boxes', require('./routes/savingsBoxes.routes'))
app.use('/api/investments',   require('./routes/investments.routes'))
app.use('/api/loans',         require('./routes/loans.routes'))

// Servir o React SPA (deve vir APÓS todas as rotas de API)
const fs = require('fs')
const BUILD_PATH = path.join(__dirname, '../build')
const INDEX_HTML = path.join(BUILD_PATH, 'index.html')
const HAS_INDEX_HTML = fs.existsSync(INDEX_HTML)
const INDEX_HTML_CONTENT = HAS_INDEX_HTML ? fs.readFileSync(INDEX_HTML, 'utf8') : null

app.use(express.static(BUILD_PATH))
app.get('*', generalLimiter, (req, res) => {
  if (INDEX_HTML_CONTENT) {
    res.type('html').send(INDEX_HTML_CONTENT)
  } else {
    res.status(503).json({ error: 'Frontend ainda não foi compilado. Execute: npm run build' })
  }
})

// Handler global de erros
app.use(require('./middleware/errorHandler'))

module.exports = app
