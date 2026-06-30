const { z } = require('zod')
const bcrypt = require('bcryptjs')
const prisma = require('../config/database')

async function getMe(req, res, next) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: { id: true, name: true, email: true, avatarUrl: true, timezone: true, preferredCurrency: true, theme: true, emailVerified: true, createdAt: true },
    })
    res.json(user)
  } catch (err) { next(err) }
}

async function updateMe(req, res, next) {
  try {
    const schema = z.object({
      name: z.string().min(2).max(60).optional(),
      timezone: z.string().refine(tz => {
        try { new Intl.DateTimeFormat(undefined, { timeZone: tz }); return true } catch { return false }
      }, 'Timezone inválido').optional(),
      preferredCurrency: z.string().length(3).optional(),
      theme: z.enum(['LIGHT', 'DARK', 'SYSTEM']).optional(),
      avatarUrl: z.string().url().max(500).optional().nullable(),
    })
    const data = schema.parse(req.body)
    const user = await prisma.user.update({
      where: { id: req.userId },
      data,
      select: { id: true, name: true, email: true, avatarUrl: true, timezone: true, preferredCurrency: true, theme: true },
    })
    res.json(user)
  } catch (err) { next(err) }
}

async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = z.object({
      currentPassword: z.string(),
      newPassword: z.string().min(8),
    }).parse(req.body)

    const user = await prisma.user.findUnique({ where: { id: req.userId } })
    if (!user) throw Object.assign(new Error('Conta não encontrada'), { status: 404 })
    const valid = await bcrypt.compare(currentPassword, user.passwordHash)
    if (!valid) throw Object.assign(new Error('Senha atual incorreta'), { status: 400 })

    const passwordHash = await bcrypt.hash(newPassword, 12)
    await prisma.user.update({ where: { id: req.userId }, data: { passwordHash } })
    res.json({ message: 'Senha alterada com sucesso' })
  } catch (err) { next(err) }
}

async function deleteMe(req, res, next) {
  try {
    await prisma.$transaction([
      prisma.user.update({
        where: { id: req.userId },
        data: { isActive: false, deletedAt: new Date() },
      }),
      prisma.refreshToken.updateMany({
        where: { userId: req.userId },
        data: { revokedAt: new Date() },
      }),
    ])
    res.clearCookie('refreshToken')
    res.json({ message: 'Conta desativada' })
  } catch (err) { next(err) }
}

async function completeOnboarding(req, res, next) {
  try {
    await prisma.user.update({ where: { id: req.userId }, data: { onboardingCompleted: true } })
    res.json({ message: 'Onboarding concluído' })
  } catch (err) { next(err) }
}

module.exports = { getMe, updateMe, changePassword, deleteMe, completeOnboarding }
