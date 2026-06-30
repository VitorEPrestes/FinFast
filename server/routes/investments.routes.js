const router = require('express').Router()
const { requireAuth } = require('../middleware/auth')
const { sensitiveOpLimiter } = require('../middleware/rateLimiter')
const ctrl = require('../controllers/investments.controller')

router.use(requireAuth)

router.get('/',          ctrl.list)
router.post('/',         sensitiveOpLimiter, ctrl.create)
router.get('/:id',       ctrl.getOne)
router.patch('/:id',     sensitiveOpLimiter, ctrl.update)
router.patch('/:id/price', sensitiveOpLimiter, ctrl.updatePrice)
router.delete('/:id',    sensitiveOpLimiter, ctrl.remove)

router.post('/:id/operations',          ctrl.addOperation)
router.delete('/:id/operations/:opId',  sensitiveOpLimiter, ctrl.removeOperation)

router.post('/:id/dividends',           ctrl.addDividend)
router.delete('/:id/dividends/:divId',  sensitiveOpLimiter, ctrl.removeDividend)

module.exports = router
