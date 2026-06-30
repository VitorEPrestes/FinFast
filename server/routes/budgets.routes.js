const router = require('express').Router()
const { requireAuth } = require('../middleware/auth')
const { sensitiveOpLimiter } = require('../middleware/rateLimiter')
const ctrl = require('../controllers/budgets.controller')

router.use(requireAuth)
router.get('/status',                         ctrl.status)
router.get('/',                               ctrl.list)
router.post('/',       sensitiveOpLimiter,    ctrl.create)
router.patch('/:id',   sensitiveOpLimiter,    ctrl.update)
router.delete('/:id',  sensitiveOpLimiter,    ctrl.remove)

module.exports = router
