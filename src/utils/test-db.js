const pool = require('../config/db')

async function cekDB() {
    try {
        const dbDetail = await pool.query('SELECT current_database() AS nama_db, current_user AS nama_user, NOW() AS waktu')
        console.log(`===[DB INFO]===`);
        console.log(`DBName: ${dbDetail.rows[0].nama_db}\nDBUser: ${dbDetail.rows[0].nama_user}\nTime: ${dbDetail.rows[0].waktu}`);
    } catch (error) {
        console.error(`Koneksi database error: \n${err}`);
     }
}

module.exports = cekDB