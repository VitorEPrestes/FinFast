const rateLimit = require('express-rate-limit')

const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  message: { error: 'Muitas tentativas. Tente novamente em 1 minuto.' },
  standardHeaders: true,
  legacyHeaders: false,
})

const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  message: { error: 'Muitas requisições. Tente novamente em alguns minutos.' },
  standardHeaders: true,
  legacyHeaders: false,
})

const sensitiveOpLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  message: { error: 'Muitas operações. Tente novamente em 1 minuto.' },
  standardHeaders: true,
  legacyHeaders: false,
})

const exportLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  message: { error: 'Muitas exportações. Tente novamente em 1 minuto.' },
  standardHeaders: true,
  legacyHeaders: false,
})

const passwordResetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { error: 'Muitas solicitações de redefinição. Tente novamente em 15 minutos.' },
  standardHeaders: true,
  legacyHeaders: false,
})

module.exports = { authLimiter, generalLimiter, sensitiveOpLimiter, exportLimiter, passwordResetLimiter }
