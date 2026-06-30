const router = require('express').Router()
const { requireAuth } = require('../middleware/auth')
const { sensitiveOpLimiter } = require('../middleware/rateLimiter')
const ctrl = require('../controllers/loans.controller')

router.use(requireAuth)
router.get('/', ctrl.list)
router.post('/', sensitiveOpLimiter, ctrl.create)
router.post('/payments/:paymentId/pay', sensitiveOpLimiter, ctrl.payPayment)
router.delete('/:id', sensitiveOpLimiter, ctrl.remove)

module.exports = router
