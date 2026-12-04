const pool = require('../config/db')

async function halamanRestok(req, res) {
    try {
        const listProduk = await pool.query('select * from produk order by nama_produk asc')
        const riwayatRestok = await pool.query('select * from pembelian order by id_pembelian asc')
        const detailRestok = await pool.query('select id_pembelian from detail_pembelian')

        for (let i=0; i < riwayatRestok.rows.length; i++) {
            let jumlahItem = 0
            for (let j = 0; j < detailRestok.rows.length; j++) {
                if (detailRestok.rows[j].id_pembelian === riwayatRestok.rows[i].id_pembelian) {
                    jumlahItem++
                }
            }
            riwayatRestok.rows[i].jumlah_item = jumlahItem  
        }

        res.render('restok', {
            produkList: listProduk.rows,
            pembelianList: riwayatRestok.rows,
            success: req.query.success || '',
            error: req.query.error || '',
        })
    } catch (err) {
        console.error(err)
        res.status(500).send('Terjadi kesalahan: ' + err.message)
    }
}

async function tambahStok(req, res) {
    const daftarId = Array.isArray(req.body.id_produk) ? req.body.id_produk : [req.body.id_produk]
    const daftarJumlah = Array.isArray(req.body.jumlah) ? req.body.jumlah : [req.body.jumlah]
    const daftarHarga = Array.isArray(req.body.harga_beli) ? req.body.harga_beli : [req.body.harga_beli]

    const items = []
    for (let i =0; i < daftarId.length; i++) {
        if (daftarId[i] && daftarId[i] !== '') {
            items.push({
                id_produk: Number(daftarId[i]),
                jumlah: Number(daftarJumlah[i]),
                harga_beli_input: daftarHarga[i],
            })
        }
    }

    if (items.length === 0) {
        return res.redirect(`/pembelian?error=${encodeURIComponent('Tidak ada produk dalam daftar pembelian.')}`)
    }

    // urutkan berdasarkan id produk secara asc
    items.sort(function (a,b) {
        return a.id_produk - b.id_produk
    })

    const client = await pool.connect()

    try {
        await client.query('BEGIN')

        const createIdPembelian = await client.query('insert into pembelian (total) values (0) returning id_pembelian')
        const idPembelian = createIdPembelian.rows[0].id_pembelian

        let totalPembelian = 0

        for (let i = 0; i < items.length; i++) {
            const idProduk = items[i].id_produk
            const jumlah = items[i].jumlah

            if (!idProduk || jumlah <= 0) {
                throw new Error('Produk tidak valid atau jumlah harus lebih dari 0.')
            }
            
            // cek apakah produk ada dan isolasi baris dengan FOR UPDATE untuk hindari dipakai sesi lain
            const cekProduk = await client.query('SELECT id_produk, nama_produk, harga_beli from produk where id_produk = $1 FOR UPDATE', [idProduk])
            if (cekProduk.rows.length === 0) {
                throw new Error('Produk tidak ditemukan.')
            }

            let hargaBeli
            if (items[i].harga_beli_input === undefined || items[i].harga_beli_input === '') {
                hargaBeli = Number(cekProduk.rows[0].harga_beli)
            } else {
                hargaBeli = Number(items[i].harga_beli_input)
            }

            if (Number.isNaN(hargaBeli) || hargaBeli < 0) {
                throw new Error('Harga beli tidak boleh negatif.')
            }

            await client.query(
                'insert into detail_pembelian (id_pembelian, id_produk, jumlah, harga_beli) values ($1, $2, $3, $4)',
                [idPembelian, idProduk, jumlah, hargaBeli]
            )

             await client.query(
                'UPDATE produk SET stok = stok + $1, harga_beli = $2 where id_produk = $3',
                [jumlah, hargaBeli, idProduk]
            )

            totalPembelian = totalPembelian + (jumlah * hargaBeli)
        }

        await client.query('UPDATE pembelian SET total = $1 WHERE id_pembelian = $2', [totalPembelian, idPembelian])

        await client.query('commit')

        res.redirect(`/pembelian/${idPembelian}?success=${encodeURIComponent('Restok barang sukses.')}`)

    } catch (err) {
        await client.query('rollback')

        let pesan = err.message
        if (err.code === '23505') {
            pesan = 'Produk yang sama tidak boleh dipilih dua kali dalam satu pembelian.'
        } else if (err.code === '23514') {
            pesan = 'Jumlah harus lebih dari 0 dan harga beli tidak boleh negatif.'
        }

        res.redirect(`/pembelian?error=${encodeURIComponent(`Rollback: ${pesan}`)}`)
    } finally {
        client.release()
    }

}

async function detailRestok(req, res) {
    const idRestok = Number(req.params.id)
    const cekDetail = await pool.query('select * from pembelian where id_pembelian = $1', [idRestok])

    if (cekDetail.rows.length === 0) {
        return res.redirect(`/pembelian?error=${encodeURIComponent('Data pembelian tidak ditemukan.')}`);
    }

    const items = await pool.query('SELECT * FROM detail_pembelian where id_pembelian = $1 order by id_detail_pembelian asc', [idRestok])
    const listProduk = await pool.query('select id_produk, nama_produk from produk')

    for (let i = 0; i < items.rows.length; i++) {
        let namaProduk = '-';

        for (let j = 0; j < listProduk.rows.length; j++) {
            if (listProduk.rows[j].id_produk === items.rows[i].id_produk) {
                namaProduk = listProduk.rows[j].nama_produk
                break
            }
        }

        items.rows[i].nama_produk = namaProduk
        items.rows[i].subtotal = Number(items.rows[i].jumlah) * Number(items.rows[i].harga_beli)
    }
    res.render('detailRestok', {
        pembelian: cekDetail.rows[0],
        items: items.rows,
        success: req.query.success || '',
        error: req.query.error || '',
    })
}

async function hapusPembelian(req, res) {
    const idRestok = Number(req.params.id)
    const client = await pool.connect()

    try {
        await client.query('begin')

        const cekPembelian = await client.query('select id_pembelian from pembelian where id_pembelian = $1 FOR UPDATE', [idRestok])
        if (cekPembelian.rows.length === 0) {
            throw new Error('Data pembelian tidak ditemukan.')
        }

        const detailItems = await client.query('SELECT id_produk, jumlah FROM detail_pembelian WHERE id_pembelian = $1 ORDER BY id_produk ASC', [idRestok])

        for (let i = 0; i < detailItems.rows.length; i++) {
            const item = detailItems.rows[i];
            await client.query('SELECT stok FROM produk WHERE id_produk = $1 FOR UPDATE', [item.id_produk])

            // Jika barang sudah terlanjur terjual, CHECK (stok >= 0) akan menolak & memicu ROLLBACK
            await client.query('UPDATE produk SET stok = stok - $1 WHERE id_produk = $2', [item.jumlah, item.id_produk])
        }

        await client.query('DELETE FROM pembelian WHERE id_pembelian = $1', [idRestok])
        await client.query('COMMIT')

        res.redirect(`/pembelian?success=${encodeURIComponent('Pembelian berhasil dihapus dan stok disesuaikan.')}`)
    } catch (err) {
        await client.query('ROLLBACK')

        let pesan = err.message;
        if (err.code === '23514') {
            pesan = 'Pembelian tidak bisa dihapus karena sebagian stok sudah terjual (stok tidak boleh minus).'
        }

        res.redirect(`/pembelian?error=${encodeURIComponent(`ROLLBACK: ${pesan}`)}`)
    } finally {
        client.release()
    }
}

module.exports = {
    halamanRestok,
    tambahStok,
    detailRestok,
    hapusPembelian
}