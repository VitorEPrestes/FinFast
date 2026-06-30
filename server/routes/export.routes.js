const router = require('express').Router()
const { requireAuth } = require('../middleware/auth')
const { exportLimiter } = require('../middleware/rateLimiter')
const ctrl = require('../controllers/export.controller')

router.use(requireAuth)
router.get('/csv', exportLimiter, ctrl.exportCSV)
router.get('/pdf', exportLimiter, ctrl.exportPDF)

module.exports = router
