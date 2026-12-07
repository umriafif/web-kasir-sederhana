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
    const namaProduk = (req.body.nama_produk || '').trim().replace(/\s+/g, ' ');
    const hargaBeli = Number(req.body.harga_beli);
    const hargaJual = Number(req.body.harga_jual);
    const stok = Number(req.body.stok || 0);

    if (namaProduk === '') {
        return res.redirect(`/produk?error=${encodeURIComponent('Nama produk harus diisi.')}`);
    }
    try {
        const cekDuplikat = await pool.query(
            'SELECT id_produk FROM produk WHERE LOWER(nama_produk) = LOWER($1) LIMIT 1',
            [namaProduk]
        )
        if (cekDuplikat.rows.length > 0) {
            return res.redirect(`/produk?error=${encodeURIComponent('Nama produk sudah ada.')}`)
        }

        await pool.query('insert into produk (nama_produk, harga_beli, harga_jual, stok) values ($1, $2, $3, $4)', [namaProduk, hargaBeli, hargaJual, stok])
        res.redirect(`/produk?success=${encodeURIComponent('Berhasil menambahkan produk baru.')}`)
    } catch (err) {
        if (err.code === '23505') {
            return res.redirect(`/produk?error=${encodeURIComponent('Nama produk sudah ada.')}`)
        }
        if (err.code === '23514') {
            return res.redirect(`/produk?error=${encodeURIComponent('Angka tidak boleh negatif.')}`)
        }
        console.error(err);
        res.status(500).send('Terjadi kesalahan: ' + err.message);
    }
}

async function formEditProduk(req, res) {
    try {
        const idProduk = Number(req.params.id)
        const hasil = await pool.query('select * from produk where id_produk = $1', [idProduk])

        if (hasil.rows.length === 0) {
            return res.redirect(`/produk?error=${encodeURIComponent('Produk tidak ditemukan.')}`)
        }

        res.render('formProduk', {
            mode: 'edit',
            produk: hasil.rows[0]
        })
    } catch (err) {
        console.error(err);
        res.status(500).send('Terjadi kesalahan: ' + err.message);
    }
}

async function editProduk(req, res) {
    const idProduk = Number(req.params.id)
    const namaProduk = (req.body.nama_produk || '').trim().replace(/\s+/g, ' ');
    const hargaBeli = Number(req.body.harga_beli);
    const hargaJual = Number(req.body.harga_jual);
    const stok = Number(req.body.stok);

    if (namaProduk === '') {
        return res.redirect(`/produk?error=${encodeURIComponent('Nama produk harus diisi.')}`);
    }

    try {
        const cekDuplikat = await pool.query(
            'SELECT id_produk FROM produk WHERE LOWER(nama_produk) = LOWER($1) AND id_produk <> $2 LIMIT 1',
            [namaProduk, idProduk]
        )
        if (cekDuplikat.rows.length > 0) {
            return res.redirect(`/produk?error=${encodeURIComponent('Nama produk sudah digunakan produk lain.')}`)
        }

        await pool.query('update produk set nama_produk = $1, harga_beli = $2, harga_jual = $3, stok = $4 where id_produk = $5', [namaProduk, hargaBeli, hargaJual, stok, idProduk])
        res.redirect(`/produk?success=${encodeURIComponent('Berhasil memperbarui detail produk.')}`)
    } catch (err) {
        if (err.code === '23505') {
            return res.redirect(`/produk?error=${encodeURIComponent('Nama produk sudah digunakan produk lain.')}`)
        }
        if (err.code === '23514') {
            return res.redirect(`/produk?error=${encodeURIComponent('Angka tidak boleh negatif.')}`)
        }
        console.error(err);
        res.status(500).send('Terjadi kesalahan: ' + err.message);
    }
}

async function hapusProduk(req, res) {
    const idProduk = Number(req.params.id)

    try {
        await pool.query('delete from produk where id_produk = $1', [idProduk])
        res.redirect(`/produk?success=${encodeURIComponent(`Produk id ${idProduk} berhasil dihapus.`)}`)
        
    } catch (err) {
        // error ketika produk masih menjadi FK
        if (err.code === '23001' || err.code === '23503') {
            return res.redirect(`/produk?error=${encodeURIComponent('Produk tidak dapat dihapus karena sudah memiliki riwayat transaksi.')}`)
        }
        console.error(err);
        return res.redirect(`/produk?error=${encodeURIComponent('Gagal menghapus produk.')}`)
    }
}

module.exports = {
    daftarProduk,
    formTambahProduk,
    tambahProduk,
    formEditProduk,
    editProduk,
    hapusProduk
}