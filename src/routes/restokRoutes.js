const express = require('express')
const router = express.Router()

const { halamanRestok, tambahStok, detailRestok, hapusPembelian } = require('../controller/restokController')

router.get('/', halamanRestok)
router.post('/', tambahStok)
router.get('/:id', detailRestok)
router.delete('/:id', hapusPembelian)

module.exports = router