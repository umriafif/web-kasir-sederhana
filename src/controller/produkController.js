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

function formTambahProduk(req, res) {
    res.render('formProduk', {
        mode: 'create',
        produk: {}
    })
}

async function tambahProduk(req, res) {
    const namaProduk = (req.body.nama_produk || '').trim();
    const hargaBeli = Number(req.body.harga_beli);
    const hargaJual = Number(req.body.harga_jual);
    const stok = Number(req.body.stok || 0);

    if (namaProduk === '') {
        return res.redirect(`/produk?error=${encodeURIComponent('Nama produk harus diisi.')}`);
    }
    try {
        await pool.query('insert into produk (nama_produk, harga_beli, harga_jual, stok) values ($1, $2, $3, $4)', [namaProduk, hargaBeli, hargaJual, stok])
        res.redirect(`/produk?success=${encodeURIComponent('Berhasil menambahkan produk baru.')}`)
    } catch (err) {
        if (err.code === '23514') {
            return res.redirect(`/produk?error=${encodeURIComponent('Angka tidak boleh negatif.')}`)
        }
        console.error(err);
        res.status(500).send('Terjadi kesalahan: ' + err.message);
    }
}

module.exports = {
    daftarProduk,
    formTambahProduk,
    tambahProduk
}