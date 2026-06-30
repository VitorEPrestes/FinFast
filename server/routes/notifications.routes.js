const router = require('express').Router()
const { requireAuth } = require('../middleware/auth')
const ctrl = require('../controllers/notifications.controller')

router.use(requireAuth)
router.get('/',                ctrl.list)
router.patch('/read-all',      ctrl.markAllRead)
router.patch('/:id/read',      ctrl.markRead)
router.delete('/:id',          ctrl.remove)

module.exports = router
