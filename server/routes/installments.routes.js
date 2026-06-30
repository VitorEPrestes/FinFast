const router = require('express').Router()
const { requireAuth } = require('../middleware/auth')
const { sensitiveOpLimiter } = require('../middleware/rateLimiter')
const ctrl = require('../controllers/installments.controller')

router.use(requireAuth)
router.get('/',                                         ctrl.list)
router.post('/',                 sensitiveOpLimiter,    ctrl.create)
router.get('/:id',                                      ctrl.getOne)
router.patch('/:id',                                    ctrl.update)
router.delete('/:id',            sensitiveOpLimiter,    ctrl.remove)
router.patch('/:id/entries/:eid', sensitiveOpLimiter,   ctrl.markEntry)

module.exports = router
