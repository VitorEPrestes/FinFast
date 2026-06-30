const { verifyAccess } = require('../config/jwt')

function requireAuth(req, res, next) {
  const header = req.headers.authorization
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token de autenticação não fornecido' })
  }
  try {
    const token = header.slice(7)
    const payload = verifyAccess(token)
    req.userId = payload.userId
    next()
  } catch {
    res.status(401).json({ error: 'Token inválido ou expirado' })
  }
}

module.exports = { requireAuth }
