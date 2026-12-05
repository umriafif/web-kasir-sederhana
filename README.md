# Web Kasir Sederhana

Aplikasi web kasir toko sederhana berbasis **Node.js**, **Express**, **EJS**, dan **PostgreSQL** dengan perancangan skema database **3NF** serta transaksi **ACID** (`BEGIN`, `COMMIT`, `ROLLBACK`, dan `SELECT ... FOR UPDATE`).

## Fitur Utama

- **Data Produk (`/produk`)**: Lihat daftar produk, pencarian berdasarkan nama, tambah, ubah, dan hapus produk, serta indikator warna untuk stok menipis.
- **Penjualan / Kasir (`/penjualan`)**: Membuat transaksi penjualan multi-item, validasi stok dan pembayaran, penghitungan total serta kembalian otomatis, dan pengurangan stok secara atomik.
- **Riwayat & Struk Penjualan (`/penjualan/riwayat`)**: Melihat daftar transaksi penjualan, membuka detail struk (`/penjualan/:id`), mencetak struk, dan menghapus transaksi (stok otomatis dikembalikan).
- **Pembelian / Restock (`/pembelian`)**: Mencatat pembelian stok barang baru, memperbarui stok dan harga beli produk secara atomik, melihat detail restok (`/pembelian/:id`), serta membatalkan pembelian.

## Teknologi yang Digunakan

- **Runtime & Backend**: Node.js, Express 5
- **Template Engine & UI**: EJS, Bootstrap 5 (CDN)
- **Database**: PostgreSQL (`pg`)
- **Utilitas**: `dotenv`, `method-override`, `nodemon`

---

## Prasyarat

Pastikan perangkat Anda sudah terpasang:

- [Node.js](https://nodejs.org/) versi **18 atau lebih baru** (termasuk `npm`)
- [PostgreSQL](https://www.postgresql.org/) (disarankan versi 14 atau lebih baru) dan layanan PostgreSQL dalam keadaan aktif

---

## Panduan Menjalankan Program

### 1. Masuk ke Direktori Proyek

Jika baru mengunduh/clone repositori, masuk ke folder proyek terlebih dahulu:

```bash
cd web-kasir-sederhana
```

### 2. Install Dependensi

Jalankan perintah berikut untuk mengunduh seluruh library yang dibutuhkan:

```bash
npm install
```

### 3. Siapkan Database PostgreSQL

1. Buat database baru di PostgreSQL (misalnya bernama `web_kasir`).
2. Jalankan skema tabel dari file `db/schema.sql`.
3. *(Opsional)* Isi data contoh awal (produk, pembelian, dan penjualan) dari file `db/seed.sql`.

**Cara A — Menggunakan Terminal (`psql`):**

```bash
# 1. Buat database baru (ganti 'postgres' jika username Anda berbeda)
psql -U postgres -c "CREATE DATABASE web_kasir;"

# 2. Import struktur tabel
psql -U postgres -d web_kasir -f db/schema.sql

# 3. (Opsional) Import data contoh
psql -U postgres -d web_kasir -f db/seed.sql
```

**Cara B — Menggunakan pgAdmin / GUI Database:**

1. Buat database baru bernama `web_kasir`.
2. Buka **Query Tool** pada database `web_kasir`.
3. Salin dan jalankan isi file `db/schema.sql`.
4. *(Opsional)* Salin dan jalankan isi file `db/seed.sql` untuk mengisi data contoh.

### 4. Konfigurasi Environment (`.env`)

Salin file `.env.example` menjadi `.env`:

- **Windows (PowerShell / CMD):**
  ```powershell
  copy .env.example .env
  ```
- **Linux / macOS / Git Bash:**
  ```bash
  cp .env.example .env
  ```

Lalu buka file `.env` dan sesuaikan nilainya dengan konfigurasi PostgreSQL Anda:

```env
PORT=3000
PG_HOST=localhost
PG_PORT=5432
PG_DBNAME=web_kasir
PG_USER=postgres
PG_PASSWORD=password_anda
```

| Variabel | Keterangan | Contoh |
| --- | --- | --- |
| `PORT` | Port tempat server Express berjalan | `3000` |
| `PG_HOST` | Host server PostgreSQL | `localhost` |
| `PG_PORT` | Port server PostgreSQL | `5432` |
| `PG_DBNAME` | Nama database yang sudah dibuat | `web_kasir` |
| `PG_USER` | Username PostgreSQL | `postgres` |
| `PG_PASSWORD` | Password PostgreSQL | `rahasia` |

### 5. Jalankan Aplikasi

- **Mode pengembangan (auto-reload dengan `nodemon`):**
  ```bash
  npm run dev
  ```
- **Mode biasa (tanpa `nodemon`):**
  ```bash
  node main.js
  ```

Jika berhasil berjalan dan koneksi database terhubung, terminal akan menampilkan informasi seperti berikut:

```text
http://127.0.0.1:3000
===[DB INFO]===
DBName: web_kasir
DBUser: postgres
Time: ...
```

### 6. Buka di Browser

Akses aplikasi melalui browser di:

```text
http://127.0.0.1:3000
```

atau `http://localhost:3000` (halaman utama `/` akan otomatis diarahkan ke `/produk`).

> **Catatan:** Tampilan menggunakan Bootstrap via CDN, sehingga koneksi internet diperlukan agar styling tampil optimal.

---

## Daftar Rute Utama

| URL | Keterangan |
| --- | --- |
| `/` | Redirect otomatis ke `/produk` |
| `/produk` | Daftar & pencarian produk |
| `/produk/tambah` | Form tambah produk baru |
| `/penjualan` | Halaman kasir (transaksi penjualan) |
| `/penjualan/riwayat` | Daftar riwayat penjualan |
| `/penjualan/:id` | Detail & cetak struk penjualan |
| `/pembelian` | Halaman restok & riwayat pembelian |
| `/pembelian/:id` | Detail transaksi pembelian |

---

## Struktur Proyek

```text
web-kasir-sederhana/
├── db/
│   ├── schema.sql           # Skema tabel & indeks PostgreSQL
│   └── seed.sql             # Data contoh awal (opsional)
├── src/
│   ├── config/
│   │   └── db.js            # Konfigurasi koneksi PostgreSQL Pool
│   ├── controller/          # Logika bisnis produk, penjualan, dan restok
│   ├── public/              # Script JavaScript sisi klien
│   ├── routes/              # Definisi routing Express
│   ├── utils/
│   │   └── test-db.js       # Utilitas pengecekan koneksi database
│   └── views/               # Template tampilan EJS
├── .env.example             # Contoh konfigurasi environment
├── main.js                  # Entry point aplikasi Express
└── package.json
```

---

## Troubleshooting

- **Gagal terhubung ke database**: Pastikan layanan PostgreSQL sudah berjalan, nama database sudah dibuat, serta nilai `PG_HOST`, `PG_PORT`, `PG_DBNAME`, `PG_USER`, dan `PG_PASSWORD` di file `.env` sudah benar.
- **Error `relation "produk" does not exist`**: Skema database belum di-import. Jalankan `db/schema.sql` pada database yang dipilih di `.env`.
- **Port sudah digunakan (`EADDRINUSE`)**: Ubah nilai `PORT` di file `.env` (misalnya menjadi `3001`), lalu jalankan ulang server.
