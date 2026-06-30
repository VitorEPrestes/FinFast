const prisma = require('../config/database')

async function list(req, res, next) {
  try {
    const page = Math.max(1, Number(req.query.page) || 1)
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20))
    const [notifications, total, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId: req.userId, deletedAt: null },
        orderBy: [{ isRead: 'asc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.notification.count({ where: { userId: req.userId, deletedAt: null } }),
      prisma.notification.count({ where: { userId: req.userId, isRead: false, deletedAt: null } }),
    ])
    res.json({ notifications, unreadCount, pagination: { page, limit, total, pages: Math.ceil(total / limit) } })
  } catch (err) { next(err) }
}

async function markRead(req, res, next) {
  try {
    await prisma.notification.updateMany({
      where: { id: req.params.id, userId: req.userId },
      data: { isRead: true },
    })
    res.json({ message: 'Notificação lida' })
  } catch (err) { next(err) }
}

async function markAllRead(req, res, next) {
  try {
    await prisma.notification.updateMany({
      where: { userId: req.userId, isRead: false },
      data: { isRead: true },
    })
    res.json({ message: 'Todas as notificações marcadas como lidas' })
  } catch (err) { next(err) }
}

async function remove(req, res, next) {
  try {
    await prisma.notification.updateMany({
      where: { id: req.params.id, userId: req.userId },
      data: { deletedAt: new Date() },
    })
    res.json({ message: 'Notificação removida' })
  } catch (err) { next(err) }
}

module.exports = { list, markRead, markAllRead, remove }
