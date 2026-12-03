require('dotenv').config()
const {Pool} = require('pg')

const {PG_HOST, PG_PORT, PG_DBNAME, PG_USER, PG_PASSWORD} = process.env

const pool = new Pool({
    host: PG_HOST,
    port: PG_PORT,
    database: PG_DBNAME,
    user: PG_USER,
    password: PG_PASSWORD
})

module.exports = pool