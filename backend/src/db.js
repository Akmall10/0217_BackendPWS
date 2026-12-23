const { Sequelize } = require('sequelize');
const pg = require('pg');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const useSsl = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);

// Konfigurasi koneksi dibaca dari DATABASE_URL (lokal maupun Supabase).
// Parameter sslmode dihapus dari URL karena SSL diatur lewat dialectOptions.
function buildConnectionUrl() {
    const raw = process.env.DATABASE_URL || 'postgres://postgres@localhost:5432/plantcare';
    const url = new URL(raw);
    url.searchParams.delete('sslmode');
    return url.toString();
}

const sequelize = new Sequelize(buildConnectionUrl(), {
    dialect: 'postgres',
    dialectModule: pg,
    logging: false,
    define: { timestamps: false },
    dialectOptions: useSsl ? { ssl: { require: true, rejectUnauthorized: false } } : {}
});

// Membuat tabel dari schema.sql (idempotent: CREATE TABLE IF NOT EXISTS).
// DDL dipertahankan agar constraint CHECK, UNIQUE, dan ON DELETE tetap sesuai ERD.
async function syncSchema() {
    const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
    await sequelize.query(schemaSql);
}

module.exports = { sequelize, syncSchema };
