const pool = require('../config/db')

async function halamanPenjualan(req, res) {
    try {
        const listProduk = await pool.query('select * from produk order by nama_produk asc')
        res.render('kasir', {
            produkList: listProduk.rows,
            success: req.query.success || '',
            error: req.query.error || '',
        })
    } catch (err) {
        console.error(err)
        res.status(500).send('Terjadi kesalahan: ' + err.message)
    }
}

async function riwayatPenjualan(req, res) {
    try {
        const listRiwayat = await pool.query('select * from penjualan order by id_penjualan desc')
        const listDetail = await pool.query('select id_penjualan from detail_penjualan')

        for (let i = 0; i < listRiwayat.rows.length; i++) {
            let jumlahItem = 0

            for (let j = 0; j < listDetail.rows.length; j++) {
                if (listDetail.rows[j].id_penjualan === listRiwayat.rows[i].id_penjualan) {
                    jumlahItem = jumlahItem + 1
                }
            }

            listRiwayat.rows[i].jumlah_item = jumlahItem
            listRiwayat.rows[i].kembalian = Number(listRiwayat.rows[i].pembayaran) - Number(listRiwayat.rows[i].total)
        }

        res.render('riwayatPenjualan', {
            penjualanList: listRiwayat.rows,
            success: req.query.success || '',
            error: req.query.error || '',
        })
    } catch (err) {
        console.error(err)
        res.status(500).send('Terjadi kesalahan: ' + err.message)
    }
}

async function tambahPenjualan(req, res) {
    const arrId = Array.isArray(req.body.id_produk) ? req.body.id_produk : [req.body.id_produk]
    const arrJumlah = Array.isArray(req.body.jumlah) ? req.body.jumlah : [req.body.jumlah]
    const bayar = Number(req.body.pembayaran)

    const items = []
    for (let i = 0; i < arrId.length; i++) {
        if (arrId[i] && arrId[i] !== '') {
            items.push({
                id_produk: Number(arrId[i]),
                jumlah: Number(arrJumlah[i]),
            })
        }
    }

    if (items.length < 1) {
        return res.redirect(`/penjualan?error=${encodeURIComponent('Tidak ada produk yang dipilih.')}`)
    }

    if (!Number.isFinite(bayar) || bayar < 0) {
        return res.redirect(`/penjualan?error=${encodeURIComponent('Nominal pembayaran tidak valid.')}`)
    }

    // Urutkan ASC berdasarkan id_produk untuk mencegah deadlock
    items.sort(function (a, b) {
        return a.id_produk - b.id_produk
    })

    const client = await pool.connect()

    try {
        await client.query('BEGIN')

        const createIdPenjualan = await client.query(
            'insert into penjualan (total, pembayaran) values (0, $1) RETURNING id_penjualan',
            [bayar]
        )

        const idPenjualan = createIdPenjualan.rows[0].id_penjualan
        let totalHarga = 0

        for (let i = 0; i < items.length; i++) {
            const idProduk = items[i].id_produk
            const jumlah = items[i].jumlah

            if (!idProduk || !Number.isFinite(jumlah) || jumlah <= 0) {
                throw new Error('Jumlah barang harus lebih dari 0.')
            }

            // Isolasi: kunci baris produk
            const hasilProduk = await client.query(
                'select id_produk, nama_produk, harga_jual, stok from produk where id_produk = $1 FOR UPDATE',
                [idProduk]
            )

            if (hasilProduk.rows.length === 0) {
                throw new Error('Produk tidak ditemukan.')
            }

            const produk = hasilProduk.rows[0]

            // Cek stok
            if (produk.stok < jumlah) {
                throw new Error('Stok tidak cukup.')
            }

            // Kurangi stok
            await client.query(
                'update produk SET stok = stok - $1 where id_produk = $2',
                [jumlah, idProduk]
            )

            const hargaJual = Number(produk.harga_jual)

            if (!Number.isFinite(hargaJual) || hargaJual < 0) {
                throw new Error('Harga jual produk tidak valid.')
            }

            await client.query(
                'insert into detail_penjualan (id_penjualan, id_produk, jumlah, harga) values ($1, $2, $3, $4)',
                [idPenjualan, idProduk, jumlah, hargaJual]
            )

            totalHarga = totalHarga + (hargaJual * jumlah)
        }

        await client.query('update penjualan SET total = $1 where id_penjualan = $2', [totalHarga, idPenjualan])

        await client.query('commit')

        res.redirect(`/penjualan/${idPenjualan}?success=${encodeURIComponent('Transaksi sukses.')}`)
    } catch (err) {
        await client.query('rollback')

        let pesan = err.message
        if (err.code === '23505') {
            pesan = 'Tidak boleh terdapat 2 produk yang sama.'
        } else if (err.code === '23514' && err.constraint === 'chk_pembayaran_cukup') {
            pesan = 'Uang pembayaran kurang.'
        } else if (err.code === '23514') {
            pesan = 'Data transaksi melanggar aturan batas nilai (CHECK constraint).'
        }

        res.redirect(`/penjualan?error=${encodeURIComponent(`Rollback: ${pesan}`)}`)
    } finally {
        client.release()
    }
}

async function detailPenjualan(req, res) {
    try {
        const id = Number(req.params.id)
        const cekPenjualan = await pool.query('select * from penjualan WHERE id_penjualan = $1', [id])

        if (cekPenjualan.rows.length === 0) {
            return res.redirect(`/penjualan/riwayat?error=${encodeURIComponent('Penjualan tidak ditemukan.')}`)
        }

        // Hitung kembalian secara manual agar tidak NaN di EJS (3NF)
        cekPenjualan.rows[0].kembalian =
            Number(cekPenjualan.rows[0].pembayaran) - Number(cekPenjualan.rows[0].total)

        const items = await pool.query('select * from detail_penjualan where id_penjualan = $1 order by id_detail asc', [id])
        const listProduk = await pool.query('select id_produk, nama_produk from produk')

        for (let i = 0; i < items.rows.length; i++) {
            let namaProduk = '-'

            for (let j = 0; j < listProduk.rows.length; j++) {
                if (listProduk.rows[j].id_produk === items.rows[i].id_produk) {
                    namaProduk = listProduk.rows[j].nama_produk
                    break
                }
            }

            items.rows[i].nama_produk = namaProduk
            items.rows[i].subtotal = Number(items.rows[i].jumlah) * Number(items.rows[i].harga)
        }

        res.render('detailPenjualan', {
            penjualan: cekPenjualan.rows[0],
            items: items.rows,
            success: req.query.success || '',
            error: req.query.error || '',
        })
    } catch (err) {
        console.error(err)
        res.status(500).send('Terjadi kesalahan: ' + err.message)
    }
}

async function hapusPenjualan(req, res) {
    const idPenjualan = Number(req.params.id)

    const client = await pool.connect()

    try {
        await client.query('begin')

        const cekPenjualan = await client.query('select * from penjualan where id_penjualan = $1', [idPenjualan])

        if (cekPenjualan.rows.length < 1) {
            throw new Error('Data penjualan tidak ditemukan.')
        }

        const detailItems = await client.query('select id_produk, jumlah from detail_penjualan where id_penjualan = $1 ORDER BY id_produk asc', [idPenjualan])

        for (let i = 0; i < detailItems.rows.length; i++) {
            const item = detailItems.rows[i]
            // isolasi
            await client.query('select stok from produk where id_produk = $1 FOR UPDATE', [item.id_produk])

            await client.query('update produk SET stok = stok + $1 WHERE id_produk = $2', [item.jumlah, item.id_produk])
        }

        await client.query('delete from penjualan where id_penjualan = $1', [idPenjualan])

        await client.query('commit')
        res.redirect(`/penjualan/riwayat?success=${encodeURIComponent('Penjualan berhasil dihapus dan stok dikembalikan.')}`)

    } catch (err) {
        await client.query('rollback')
        res.redirect(`/penjualan/riwayat?error=${encodeURIComponent(`Rollback: ${err.message}`)}`)
    } finally {
        client.release()
    }
}

module.exports = {
    halamanPenjualan,
    riwayatPenjualan,
    tambahPenjualan,
    detailPenjualan,
    hapusPenjualan
}