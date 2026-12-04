const express = require('express')
const router = express.Router()

const { halamanPenjualan, riwayatPenjualan, tambahPenjualan, detailPenjualan, hapusPenjualan } = require('../controller/penjualanController')

router.get('/', halamanPenjualan)
router.get('/riwayat', riwayatPenjualan)
router.post('/', tambahPenjualan)
router.get('/:id', detailPenjualan)
router.delete('/:id', hapusPenjualan)

module.exports = router