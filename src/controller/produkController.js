const pool = require('../config/db')

async function daftarProduk(req,res) {
    try {
        const search = (req.query.q || '').trim()
        let hasil
        if (search !== '') {
            hasil = await pool.query('select * from produk where nama_produk ilike $1 order by id_produk asc', [`%${search}%`])
        } else {
            hasil = await pool.query('select * from produk order by id_produk asc')
        }
        // res.json(listProduk)
        res.render('index', {
            q: search,
            produkList: hasil.rows,
            success: req.query.success || '',
            error: req.query.error || ''
        })
    } catch (err) {
        console.error(err);
        res.status(500).send('Terjadi kesalahan: ' + err.message);
    }
    
}

module.exports = {
    daftarProduk
}