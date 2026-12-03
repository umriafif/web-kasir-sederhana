const express = require('express')
const router = express.Router()

const {daftarProduk} = require('../controller/produkController')

router.get('/', daftarProduk)

module.exports = router