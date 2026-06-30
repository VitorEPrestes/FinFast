const router = require('express').Router()
const { requireAuth } = require('../middleware/auth')
const { sensitiveOpLimiter, authLimiter } = require('../middleware/rateLimiter')
const ctrl = require('../controllers/users.controller')

router.use(requireAuth)
router.get('/me',                          ctrl.getMe)
router.patch('/me',                        ctrl.updateMe)
router.patch('/me/password', authLimiter,  ctrl.changePassword)
router.delete('/me', sensitiveOpLimiter,   ctrl.deleteMe)
router.post('/me/onboarding-complete',     ctrl.completeOnboarding)

module.exports = router
