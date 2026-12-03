const express = require('express')
const router = express.Router()

const {daftarProduk, formTambahProduk, tambahProduk} = require('../controller/produkController')

router.get('/', daftarProduk)
router.get('/tambah', formTambahProduk)
router.post('/', tambahProduk)

module.exports = router