const router = require('express').Router()
const ctrl = require('../controllers/auth.controller')
const { authLimiter, passwordResetLimiter } = require('../middleware/rateLimiter')

router.post('/register', authLimiter, ctrl.register)
router.post('/login',    authLimiter, ctrl.login)
router.post('/logout',   ctrl.logout)
router.post('/refresh',  ctrl.refresh)
router.post('/forgot-password', passwordResetLimiter, ctrl.forgotPassword)
router.post('/reset-password',  passwordResetLimiter, ctrl.resetPassword)
router.get('/verify-email/:token', ctrl.verifyEmail)

module.exports = router
