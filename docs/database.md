# Dokumentasi Struktur Database

Dokumen ini menjelaskan secara rinci perancangan database PostgreSQL pada aplikasi **Web Kasir Sederhana**, mencakup Entity Relationship Diagram (ERD), spesifikasi setiap tabel, relasi, constraint, indeks, penerapan normalisasi (3NF), transaksi ACID, serta data awal (*seed*).

- **DBMS**: PostgreSQL
- **File Skema**: `db/schema.sql`
- **File Data Awal (Seed)**: `db/seed.sql`
- **Koneksi Aplikasi**: `src/config/db.js` (menggunakan `pg.Pool`)

---

## 1. Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    produk {
        BIGSERIAL id_produk PK
        VARCHAR_100 nama_produk "NOT NULL"
        NUMERIC_12_2 harga_beli "NOT NULL, >= 0"
        NUMERIC_12_2 harga_jual "NOT NULL, >= 0"
        INTEGER stok "NOT NULL, DEFAULT 0, >= 0"
    }

    pembelian {
        BIGSERIAL id_pembelian PK
        TIMESTAMP tanggal "NOT NULL, DEFAULT CURRENT_TIMESTAMP"
        NUMERIC_12_2 total "NOT NULL, DEFAULT 0, >= 0"
    }

    detail_pembelian {
        BIGSERIAL id_detail_pembelian PK
        BIGINT id_pembelian FK "NOT NULL, CASCADE, UK(id_pembelian,id_produk)"
        BIGINT id_produk FK "NOT NULL, RESTRICT, UK(id_pembelian,id_produk)"
        INTEGER jumlah "NOT NULL, > 0"
        NUMERIC_12_2 harga_beli "NOT NULL, >= 0"
    }

    penjualan {
        BIGSERIAL id_penjualan PK
        TIMESTAMP tanggal "NOT NULL, DEFAULT CURRENT_TIMESTAMP"
        NUMERIC_12_2 total "NOT NULL, DEFAULT 0, >= 0"
        NUMERIC_12_2 pembayaran "NOT NULL, >= 0, >= total"
    }

    detail_penjualan {
        BIGSERIAL id_detail PK
        BIGINT id_penjualan FK "NOT NULL, CASCADE, UK(id_penjualan,id_produk)"
        BIGINT id_produk FK "NOT NULL, RESTRICT, UK(id_penjualan,id_produk)"
        INTEGER jumlah "NOT NULL, > 0"
        NUMERIC_12_2 harga "NOT NULL, >= 0"
    }

    pembelian ||--o{ detail_pembelian : "memiliki"
    produk ||--o{ detail_pembelian : "direstok dalam"
    penjualan ||--o{ detail_penjualan : "memiliki"
    produk ||--o{ detail_penjualan : "terjual dalam"
```

---

## 2. Daftar dan Detail Tabel

Database terdiri dari **5 tabel utama**: 1 tabel master (`produk`), 2 tabel header transaksi (`pembelian`, `penjualan`), dan 2 tabel detail transaksi (`detail_pembelian`, `detail_penjualan`).

### 2.1. Tabel `produk`

Menyimpan data master produk yang dijual di toko, termasuk harga beli terakhir, harga jual aktif, dan jumlah stok terkini.

| Kolom | Tipe Data | Nullable | Default | Constraint | Keterangan |
| --- | --- | --- | --- | --- | --- |
| `id_produk` | `BIGSERIAL` | `NOT NULL` | Auto-increment | `PRIMARY KEY` | ID unik produk |
| `nama_produk` | `VARCHAR(100)` | `NOT NULL` | - | - | Nama produk (digunakan juga untuk pencarian `ILIKE`) |
| `harga_beli` | `NUMERIC(12,2)` | `NOT NULL` | - | `CHECK (harga_beli >= 0)` | Harga beli/modal terakhir produk |
| `harga_jual` | `NUMERIC(12,2)` | `NOT NULL` | - | `CHECK (harga_jual >= 0)` | Harga jual produk ke pelanggan |
| `stok` | `INTEGER` | `NOT NULL` | `0` | `CHECK (stok >= 0)` | Jumlah stok tersedia saat ini (tidak boleh negatif) |

**Aturan Bisnis Terkait:**
- Saat transaksi **pembelian (restok)** disimpan, `stok` bertambah sesuai jumlah pembelian dan `harga_beli` diperbarui mengikuti harga beli transaksi terbaru.
- Saat transaksi **penjualan** disimpan, `stok` berkurang sesuai jumlah terjual.
- Produk yang sudah pernah tercatat pada `detail_pembelian` atau `detail_penjualan` **tidak dapat dihapus** karena dilindungi `ON DELETE RESTRICT`.

---

### 2.2. Tabel `pembelian`

Menyimpan data header transaksi pembelian (restok barang).

| Kolom | Tipe Data | Nullable | Default | Constraint | Keterangan |
| --- | --- | --- | --- | --- | --- |
| `id_pembelian` | `BIGSERIAL` | `NOT NULL` | Auto-increment | `PRIMARY KEY` | ID unik transaksi pembelian |
| `tanggal` | `TIMESTAMP` | `NOT NULL` | `CURRENT_TIMESTAMP` | - | Waktu transaksi pembelian dicatat |
| `total` | `NUMERIC(12,2)` | `NOT NULL` | `0` | `CHECK (total >= 0)` | Total biaya pembelian (`SUM(jumlah * harga_beli)`) |

**Aturan Bisnis Terkait:**
- Saat pembuatan transaksi, baris `pembelian` dibuat terlebih dahulu dengan `total = 0`, kemudian di-`UPDATE` setelah semua item pada `detail_pembelian` selesai diproses.
- Menghapus baris `pembelian` akan menghapus seluruh baris terkait pada `detail_pembelian` secara otomatis (`ON DELETE CASCADE`). Sebelum menghapus, aplikasi mengurangi stok tiap produk terkait; jika stok sudah terlanjur terjual sehingga menjadi minus, constraint `CHECK (stok >= 0)` pada `produk` akan menolak penghapusan dan memicu `ROLLBACK`.

---

### 2.3. Tabel `detail_pembelian`

Menyimpan rincian item produk pada setiap transaksi pembelian.

| Kolom | Tipe Data | Nullable | Default | Constraint | Keterangan |
| --- | --- | --- | --- | --- | --- |
| `id_detail_pembelian` | `BIGSERIAL` | `NOT NULL` | Auto-increment | `PRIMARY KEY` | ID unik baris detail pembelian |
| `id_pembelian` | `BIGINT` | `NOT NULL` | - | `FOREIGN KEY` → `pembelian(id_pembelian) ON DELETE CASCADE` | Referensi ke transaksi pembelian |
| `id_produk` | `BIGINT` | `NOT NULL` | - | `FOREIGN KEY` → `produk(id_produk) ON DELETE RESTRICT` | Referensi ke produk yang dibeli |
| `jumlah` | `INTEGER` | `NOT NULL` | - | `CHECK (jumlah > 0)` | Kuantitas produk yang direstok |
| `harga_beli` | `NUMERIC(12,2)` | `NOT NULL` | - | `CHECK (harga_beli >= 0)` | Snapshot harga beli satuan saat transaksi terjadi |

**Constraint Tabel:**
- `uq_pembelian_produk`: `UNIQUE (id_pembelian, id_produk)` — Satu produk tidak boleh dimasukkan lebih dari satu baris dalam transaksi pembelian yang sama.

**Catatan:** Kolom `subtotal` (`jumlah * harga_beli`) tidak disimpan di tabel dan dihitung saat data ditampilkan oleh aplikasi (`src/controller/restokController.js`).

---

### 2.4. Tabel `penjualan`

Menyimpan data header transaksi penjualan pada kasir.

| Kolom | Tipe Data | Nullable | Default | Constraint | Keterangan |
| --- | --- | --- | --- | --- | --- |
| `id_penjualan` | `BIGSERIAL` | `NOT NULL` | Auto-increment | `PRIMARY KEY` | ID unik transaksi penjualan / nomor nota |
| `tanggal` | `TIMESTAMP` | `NOT NULL` | `CURRENT_TIMESTAMP` | - | Waktu transaksi penjualan berlangsung |
| `total` | `NUMERIC(12,2)` | `NOT NULL` | `0` | `CHECK (total >= 0)` | Total belanja (`SUM(jumlah * harga)`) |
| `pembayaran` | `NUMERIC(12,2)` | `NOT NULL` | - | `CHECK (pembayaran >= 0)` | Nominal uang yang dibayarkan pembeli |

**Constraint Tabel:**
- `chk_pembayaran_cukup`: `CHECK (pembayaran >= total)` — Memastikan nominal pembayaran selalu mencukupi total belanja langsung di level database.

**Catatan:** Kolom `kembalian` (`pembayaran - total`) tidak disimpan di tabel demi memenuhi 3NF dan dihitung di sisi aplikasi (`src/controller/penjualanController.js`).

---

### 2.5. Tabel `detail_penjualan`

Menyimpan rincian item produk yang terjual pada setiap transaksi penjualan.

| Kolom | Tipe Data | Nullable | Default | Constraint | Keterangan |
| --- | --- | --- | --- | --- | --- |
| `id_detail` | `BIGSERIAL` | `NOT NULL` | Auto-increment | `PRIMARY KEY` | ID unik baris detail penjualan |
| `id_penjualan` | `BIGINT` | `NOT NULL` | - | `FOREIGN KEY` → `penjualan(id_penjualan) ON DELETE CASCADE` | Referensi ke transaksi penjualan |
| `id_produk` | `BIGINT` | `NOT NULL` | - | `FOREIGN KEY` → `produk(id_produk) ON DELETE RESTRICT` | Referensi ke produk yang terjual |
| `jumlah` | `INTEGER` | `NOT NULL` | - | `CHECK (jumlah > 0)` | Kuantitas produk yang dibeli pelanggan |
| `harga` | `NUMERIC(12,2)` | `NOT NULL` | - | `CHECK (harga >= 0)` | Snapshot harga jual satuan saat transaksi terjadi |

**Constraint Tabel:**
- `uq_penjualan_produk`: `UNIQUE (id_penjualan, id_produk)` — Satu produk tidak boleh dipilih ganda dalam satu transaksi penjualan.

**Catatan:** Kolom `subtotal` (`jumlah * harga`) tidak disimpan dan dihitung saat menampilkan struk di `src/controller/penjualanController.js`.

---

## 3. Ringkasan Relasi & Integritas Referensial

| Tabel Anak | Kolom FK | Tabel Induk | Kolom Referensi | Kardinalitas | Aturan `ON DELETE` | Dampak |
| --- | --- | --- | --- | --- | --- | --- |
| `detail_pembelian` | `id_pembelian` | `pembelian` | `id_pembelian` | Banyak ke Satu (`N:1`) | `CASCADE` | Hapus `pembelian` ikut menghapus seluruh detailnya |
| `detail_pembelian` | `id_produk` | `produk` | `id_produk` | Banyak ke Satu (`N:1`) | `RESTRICT` | Produk dengan riwayat pembelian tidak bisa dihapus |
| `detail_penjualan` | `id_penjualan` | `penjualan` | `id_penjualan` | Banyak ke Satu (`N:1`) | `CASCADE` | Hapus `penjualan` ikut menghapus seluruh detailnya |
| `detail_penjualan` | `id_produk` | `produk` | `id_produk` | Banyak ke Satu (`N:1`) | `RESTRICT` | Produk dengan riwayat penjualan tidak bisa dihapus |

---

## 4. Indeks (Indexes)

Selain indeks otomatis yang dibuat PostgreSQL untuk setiap `PRIMARY KEY` dan `UNIQUE` constraint, `db/schema.sql` mendefinisikan 4 indeks eksplisit pada kolom Foreign Key untuk mempercepat operasi query filter, relasi, dan pemeriksaan integritas referensial:

| Nama Indeks | Tabel | Kolom | Tujuan |
| --- | --- | --- | --- |
| `idx_detail_pembelian_pembelian` | `detail_pembelian` | `(id_pembelian)` | Mempercepat pengambilan item berdasarkan ID pembelian & operasi `CASCADE` |
| `idx_detail_pembelian_produk` | `detail_pembelian` | `(id_produk)` | Mempercepat pengecekan `RESTRICT` saat menghapus produk & pencarian riwayat produk |
| `idx_detail_penjualan_penjualan` | `detail_penjualan` | `(id_penjualan)` | Mempercepat pengambilan item nota berdasarkan ID penjualan & operasi `CASCADE` |
| `idx_detail_penjualan_produk` | `detail_penjualan` | `(id_produk)` | Mempercepat pengecekan `RESTRICT` saat menghapus produk & pencarian riwayat produk |

---

## 5. Daftar Constraint & Penanganan Error PostgreSQL

Aplikasi secara eksplisit menangkap kode error PostgreSQL (`err.code`) untuk memberikan pesan yang ramah pengguna:

| Kode Error PG | Jenis Pelanggaran | Constraint Terkait | Penanganan di Aplikasi |
| --- | --- | --- | --- |
| `23505` | `unique_violation` | `uq_pembelian_produk`, `uq_penjualan_produk` | Transaksi di-`ROLLBACK`; menampilkan pesan bahwa produk yang sama tidak boleh dipilih dua kali dalam satu transaksi |
| `23514` | `check_violation` | `chk_pembayaran_cukup`, `stok >= 0`, `jumlah > 0`, `harga >= 0`, `harga_beli >= 0`, `harga_jual >= 0`, `total >= 0`, `pembayaran >= 0` | Menolak pembayaran kurang (`chk_pembayaran_cukup`), nilai negatif/nol, atau penghapusan restok yang membuat stok minus |
| `23503` / `23001` | `foreign_key_violation` / `restrict_violation` | FK `id_produk` dengan `ON DELETE RESTRICT` | Menolak penghapusan produk yang sudah memiliki riwayat pembelian atau penjualan |

---

## 6. Perancangan Normalisasi (3NF)

Struktur database dirancang mengikuti kaidah **Third Normal Form (3NF)**:

1. **1NF (First Normal Form)**
   - Setiap kolom menyimpan nilai atomik (tidak ada array atau daftar produk dalam satu kolom).
   - Setiap tabel memiliki Primary Key unik bertipe `BIGSERIAL`.
2. **2NF (Second Normal Form)**
   - Relasi many-to-many antara transaksi dan produk dipecah menggunakan tabel detail (`detail_pembelian` dan `detail_penjualan`), sehingga seluruh kolom non-key bergantung penuh pada Primary Key tabel masing-masing.
3. **3NF (Third Normal Form)**
   - Tidak ada ketergantungan transitif terhadap atribut produk di dalam tabel detail: nama produk tidak diduplikasi di `detail_pembelian` maupun `detail_penjualan`, melainkan direferensikan melalui `id_produk`.
   - Atribut turunan seperti `kembalian` (`pembayaran - total`) pada `penjualan` dan `subtotal` (`jumlah * harga`) pada tabel detail tidak disimpan di database, melainkan dihitung langsung oleh aplikasi.
   - Kolom `harga_beli` di `detail_pembelian` dan `harga` di `detail_penjualan` **bukan** duplikasi yang melanggar normalisasi, melainkan *historical snapshot* harga pada saat transaksi terjadi agar laporan/struk lama tidak berubah ketika harga master di `produk` diubah.
   - Kolom `total` dipertahankan pada tabel `pembelian` dan `penjualan` sebagai ringkasan transaksi yang dijaga secara atomik dalam blok transaksi aplikasi, sekaligus memungkinkan validasi `CHECK (pembayaran >= total)` ditegakkan langsung oleh database.

---

## 7. Transaksi ACID & Kontrol Konkurensi

Operasi yang memodifikasi lebih dari satu tabel atau mengubah stok dijalankan menggunakan koneksi klien transaksi (`pool.connect()`) pada `src/controller/penjualanController.js` dan `src/controller/restokController.js`:

| Operasi | Lokasi Controller | Alur Transaksi |
| --- | --- | --- |
| **Tambah Pembelian (Restok)** | `restokController.js` (`tambahStok`) | `BEGIN` → insert `pembelian` (`total = 0`) → urutkan `id_produk ASC` → kunci baris produk (`SELECT ... FOR UPDATE`) → insert `detail_pembelian` → `UPDATE produk` (tambah `stok` & update `harga_beli`) → update `pembelian.total` → `COMMIT` (atau `ROLLBACK` jika gagal) |
| **Hapus Pembelian** | `restokController.js` (`hapusPembelian`) | `BEGIN` → kunci `pembelian` (`FOR UPDATE`) → ambil `detail_pembelian` urut `id_produk ASC` → kunci tiap produk (`FOR UPDATE`) → kurangi `stok` (`CHECK stok >= 0` memvalidasi) → `DELETE pembelian` (`CASCADE` ke detail) → `COMMIT` / `ROLLBACK` |
| **Tambah Penjualan (Kasir)** | `penjualanController.js` (`tambahPenjualan`) | `BEGIN` → insert `penjualan` (`total = 0`, `pembayaran`) → urutkan `id_produk ASC` → kunci baris produk (`FOR UPDATE`) → cek `stok >= jumlah` → kurangi `stok` → insert `detail_penjualan` → update `penjualan.total` (`chk_pembayaran_cukup` memvalidasi `pembayaran >= total`) → `COMMIT` / `ROLLBACK` |
| **Hapus Penjualan** | `penjualanController.js` (`hapusPenjualan`) | `BEGIN` → cek `penjualan` → ambil `detail_penjualan` urut `id_produk ASC` → kunci tiap produk (`FOR UPDATE`) → kembalikan `stok` (`stok + jumlah`) → `DELETE penjualan` (`CASCADE` ke detail) → `COMMIT` / `ROLLBACK` |

**Pencegahan Deadlock & Race Condition:**
- **`SELECT ... FOR UPDATE`**: Mengunci baris `produk` yang sedang diproses agar dua transaksi bersamaan tidak membaca atau memodifikasi stok yang sama secara bersamaan (*lost update*).
- **Pengurutan `id_produk ASC`**: Sebelum mengunci baris produk dalam loop, daftar item selalu diurutkan menaik berdasarkan `id_produk` sehingga urutan perolehan *row lock* konsisten lintas sesi dan mencegah **deadlock**.

---

## 8. Data Awal (`db/seed.sql`)

File `db/seed.sql` bersifat opsional dan dijalankan dalam satu blok transaksi (`BEGIN; ... COMMIT;`) untuk menyediakan data uji awal:

1. **8 data `produk`**:
   - Beras Premium 5kg, Minyak Goreng 1L, Gula Pasir 1kg, Indomie Goreng, Telur Ayam 1kg, Kopi Kapal Api Sachet, Air Mineral 600ml, dan Susu Kental Manis Kaleng.
2. **1 transaksi `pembelian` (`id_pembelian = 1`)** senilai `Rp 475.000,00`:
   - 5 unit Beras Premium 5kg (`@ Rp 65.000`) dan 10 unit Minyak Goreng 1L (`@ Rp 15.000`), disertai `UPDATE` penambahan stok pada kedua produk tersebut.
3. **1 transaksi `penjualan` (`id_penjualan = 1`)** dengan total `Rp 24.500,00` dan pembayaran `Rp 30.000,00` (kembalian `Rp 5.500,00`):
   - 1 unit Gula Pasir 1kg (`@ Rp 17.500`) dan 2 unit Indomie Goreng (`@ Rp 3.500`), disertai `UPDATE` pengurangan stok pada kedua produk tersebut.

> **Catatan:** Karena `db/seed.sql` menggunakan nilai ID eksplisit (`1`, `2`, `3`, `4`), jalankan `db/seed.sql` hanya pada database kosong yang baru saja dibuat dengan `db/schema.sql`.
