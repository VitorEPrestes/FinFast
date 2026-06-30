const router = require('express').Router()
const { requireAuth } = require('../middleware/auth')
const ctrl = require('../controllers/reports.controller')

router.use(requireAuth)
router.get('/cashflow',   ctrl.cashflow)
router.get('/monthly',    ctrl.monthly)
router.get('/yearly',     ctrl.yearly)
router.get('/categories', ctrl.categories)
router.get('/net-worth',  ctrl.netWorth)
router.get('/forecast',   ctrl.forecast)

module.exports = router
