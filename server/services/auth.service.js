const bcrypt = require('bcryptjs')
const crypto = require('crypto')
const prisma = require('../config/database')
const { signAccess, signRefresh, verifyRefresh } = require('../config/jwt')
const { sendEmail } = require('./email.service')

const DEFAULT_EXPENSE_CATEGORIES = [
  { name: 'Moradia', color: '#6366f1', icon: 'Home' },
  { name: 'Alimentação', color: '#f59e0b', icon: 'Utensils' },
  { name: 'Transporte', color: '#10b981', icon: 'Car' },
  { name: 'Saúde', color: '#ef4444', icon: 'Heart' },
  { name: 'Educação', color: '#3b82f6', icon: 'BookOpen' },
  { name: 'Lazer', color: '#8b5cf6', icon: 'Gamepad2' },
  { name: 'Compras', color: '#ec4899', icon: 'ShoppingBag' },
  { name: 'Cuidados Pessoais', color: '#14b8a6', icon: 'Sparkles' },
  { name: 'Viagem', color: '#f97316', icon: 'Plane' },
  { name: 'Impostos', color: '#6b7280', icon: 'Receipt' },
  { name: 'Assinaturas', color: '#a855f7', icon: 'Repeat' },
  { name: 'Outros', color: '#9ca3af', icon: 'MoreHorizontal' },
]

const DEFAULT_INCOME_CATEGORIES = [
  { name: 'Salário', color: '#22c55e', icon: 'Briefcase' },
  { name: 'Freelance', color: '#84cc16', icon: 'Laptop' },
  { name: 'Investimentos', color: '#06b6d4', icon: 'TrendingUp' },
  { name: 'Negócios', color: '#f59e0b', icon: 'Building2' },
  { name: 'Presentes', color: '#ec4899', icon: 'Gift' },
  { name: 'Aluguel', color: '#8b5cf6', icon: 'Home' },
  { name: 'Outros', color: '#9ca3af', icon: 'MoreHorizontal' },
]

async function seedDefaultCategories(userId) {
  const expenseData = DEFAULT_EXPENSE_CATEGORIES.map(c => ({ ...c, userId, type: 'EXPENSE', isDefault: true }))
  const incomeData = DEFAULT_INCOME_CATEGORIES.map(c => ({ ...c, userId, type: 'INCOME', isDefault: true }))
  await prisma.category.createMany({ data: [...expenseData, ...incomeData] })
}

async function register({ name, email, password }) {
  const existing = await prisma.user.findUnique({ where: { email } })
  if (existing) throw Object.assign(new Error('Email já cadastrado'), { status: 409 })

  const passwordHash = await bcrypt.hash(password, 12)
  const emailVerifyToken = crypto.randomBytes(32).toString('hex')

  const user = await prisma.user.create({
    data: { name, email, passwordHash, emailVerifyToken },
  })

  await seedDefaultCategories(user.id)

  // Send verification email (non-blocking)
  sendEmail({
    to: email,
    subject: 'Confirme seu e-mail — FinFast',
    text: `Olá ${name}, confirme seu e-mail acessando: ${process.env.CORS_ORIGIN}/verify-email/${emailVerifyToken}`,
  }).catch(console.error)

  return { id: user.id, name: user.name, email: user.email }
}

async function login({ email, password }) {
  const user = await prisma.user.findUnique({ where: { email } })
  if (!user) throw Object.assign(new Error('Credenciais inválidas'), { status: 401 })
  if (!user.isActive) throw Object.assign(new Error('Conta desativada'), { status: 401 })

  const valid = await bcrypt.compare(password, user.passwordHash)
  if (!valid) throw Object.assign(new Error('Credenciais inválidas'), { status: 401 })

  const accessToken = signAccess({ userId: user.id })
  const refreshTokenStr = signRefresh({ userId: user.id })

  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
  await prisma.refreshToken.create({
    data: { token: refreshTokenStr, userId: user.id, expiresAt },
  })

  return {
    accessToken,
    refreshToken: refreshTokenStr,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      preferredCurrency: user.preferredCurrency,
      theme: user.theme,
      timezone: user.timezone,
    },
  }
}

async function refresh(refreshTokenStr) {
  if (!refreshTokenStr) throw Object.assign(new Error('Refresh token não fornecido'), { status: 401 })

  let payload
  try {
    payload = verifyRefresh(refreshTokenStr)
  } catch {
    throw Object.assign(new Error('Token inválido'), { status: 401 })
  }

  const stored = await prisma.refreshToken.findUnique({ where: { token: refreshTokenStr } })
  if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
    throw Object.assign(new Error('Token revogado ou expirado'), { status: 401 })
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: { id: true, name: true, email: true, preferredCurrency: true, theme: true, timezone: true, isActive: true, onboardingCompleted: true },
  })
  if (!user || !user.isActive) throw Object.assign(new Error('Conta desativada'), { status: 401 })
  const accessToken = signAccess({ userId: payload.userId })
  return { accessToken, user }
}

async function logout(refreshTokenStr) {
  if (!refreshTokenStr) return
  await prisma.refreshToken.updateMany({
    where: { token: refreshTokenStr },
    data: { revokedAt: new Date() },
  })
}

async function forgotPassword({ email }) {
  const user = await prisma.user.findUnique({ where: { email } })
  if (!user) return // não revela se e-mail existe

  const resetToken = crypto.randomBytes(32).toString('hex')
  const resetTokenExpiry = new Date(Date.now() + 60 * 60 * 1000) // 1h

  await prisma.user.update({
    where: { id: user.id },
    data: { resetToken, resetTokenExpiry },
  })

  sendEmail({
    to: email,
    subject: 'Redefinir senha — FinFast',
    text: `Acesse o link para redefinir sua senha: ${process.env.CORS_ORIGIN}/reset-password/${resetToken}\n\nO link expira em 1 hora.`,
  }).catch(console.error)
}

async function resetPassword({ token, password }) {
  const user = await prisma.user.findFirst({
    where: { resetToken: token, resetTokenExpiry: { gt: new Date() } },
  })
  if (!user) throw Object.assign(new Error('Token inválido ou expirado'), { status: 400 })

  const passwordHash = await bcrypt.hash(password, 12)
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash, resetToken: null, resetTokenExpiry: null },
  })

  // Revogar todos os refresh tokens
  await prisma.refreshToken.updateMany({
    where: { userId: user.id },
    data: { revokedAt: new Date() },
  })
}

async function verifyEmail(token) {
  const user = await prisma.user.findFirst({ where: { emailVerifyToken: token } })
  if (!user) throw Object.assign(new Error('Token inválido'), { status: 400 })
  await prisma.user.update({
    where: { id: user.id },
    data: { emailVerified: true, emailVerifyToken: null },
  })
}

module.exports = { register, login, refresh, logout, forgotPassword, resetPassword, verifyEmail }
