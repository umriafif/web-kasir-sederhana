const express = require('express')
const router = express.Router()

const {daftarProduk, formTambahProduk, tambahProduk, formEditProduk, editProduk, hapusProduk} = require('../controller/produkController')

router.get('/', daftarProduk)
router.get('/tambah', formTambahProduk)
router.post('/', tambahProduk)
router.get('/:id/edit', formEditProduk)
router.put('/:id', editProduk)
router.delete('/:id', hapusProduk)

module.exports = router