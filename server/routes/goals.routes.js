const router = require('express').Router()
const { requireAuth } = require('../middleware/auth')
const { sensitiveOpLimiter } = require('../middleware/rateLimiter')
const ctrl = require('../controllers/goals.controller')

router.use(requireAuth)
router.get('/',                          ctrl.list)
router.post('/',          sensitiveOpLimiter, ctrl.create)
router.get('/:id',                       ctrl.getOne)
router.patch('/:id',      sensitiveOpLimiter, ctrl.update)
router.delete('/:id',     sensitiveOpLimiter, ctrl.remove)
router.post('/:id/contributions',        ctrl.addContribution)
router.delete('/:id/contributions/:cid', sensitiveOpLimiter, ctrl.removeContribution)

module.exports = router
