require('dotenv').config()
const path = require('path');
const express = require('express')
const methodOverride = require('method-override');

require('./src/config/db')
const cekDB = require('./src/utils/test-db')

const {PORT} = process.env

const app = express()

app.set('view engine', 'ejs')
app.set('views', path.join(__dirname, 'src', 'views'));

app.use(express.urlencoded({ extended: true }))
app.use(express.json())
app.use(express.static(path.join(__dirname, 'src', 'public')))
app.use(methodOverride('_method'))

// Middleware format harga dan tanggal, state nav active, 
app.use(function (req, res, next) {
  res.locals.currentPath = req.path;
  res.locals.success = req.query.success || '';
  res.locals.error = req.query.error || '';

  res.locals.formatRupiah = function (angka) {
    const nilai = Number(angka) || 0;
    return 'Rp ' + nilai.toLocaleString('id-ID');
  };

  res.locals.formatTanggal = function (tanggal) {
    if (!tanggal) return '-';
    return new Date(tanggal).toLocaleString('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  };

  next();
});

app.use('/produk', require('./src/routes/produkRoutes'))
app.use('/pembelian', require('./src/routes/restokRoutes'))
app.use('/penjualan', require('./src/routes/penjualanRoutes'))

app.get('/', (req,res) => {
    res.redirect('/penjualan')
})


app.listen(PORT, async()=> {
    cekDB()
    console.log(`http://127.0.0.1:${PORT}`);
})