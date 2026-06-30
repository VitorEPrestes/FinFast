const PRISMA_ERROR_MAP = {
  P2002: { status: 409, message: 'Este registro já existe' },
  P2003: { status: 400, message: 'Registro referenciado não encontrado' },
  P2025: { status: 404, message: 'Registro não encontrado' },
  P2014: { status: 400, message: 'Violação de integridade de dados' },
}

function errorHandler(err, req, res, next) {
  const isProd = process.env.NODE_ENV === 'production'

  if (!isProd) {
    console.error(err.stack || err.message)
  } else {
    console.error('[Error]', {
      method: req.method,
      path: req.path,
      message: err.message,
    })
  }

  const prismaError = PRISMA_ERROR_MAP[err.code]
  if (prismaError) {
    return res.status(prismaError.status).json({ error: prismaError.message })
  }

  if (err.name === 'ZodError') {
    return res.status(400).json({
      error: 'Dados inválidos',
      details: err.errors.map(e => ({ field: e.path.join('.'), message: e.message })),
    })
  }

  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    return res.status(401).json({ error: 'Token inválido ou expirado' })
  }

  const status = err.status || err.statusCode || 500
  const message = isProd && status === 500
    ? 'Erro interno do servidor'
    : err.message || 'Erro interno do servidor'

  res.status(status).json({ error: message })
}

module.exports = errorHandler
