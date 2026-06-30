const router = require('express').Router()
const { requireAuth } = require('../middleware/auth')
const { sensitiveOpLimiter } = require('../middleware/rateLimiter')
const ctrl = require('../controllers/creditCards.controller')

router.use(requireAuth)
router.get('/overview', ctrl.overview)
router.get('/due', ctrl.due)
router.get('/statements/by-month', ctrl.statementsByMonth)
router.get('/:accountId/statements/current', ctrl.currentStatement)
router.get('/:accountId/statements', ctrl.statements)
router.post('/statements/:statementId/payments', sensitiveOpLimiter, ctrl.payStatement)
router.delete('/payments/:paymentId', sensitiveOpLimiter, ctrl.removePayment)

module.exports = router
