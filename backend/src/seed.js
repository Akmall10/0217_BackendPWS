const db = require('./db');
const bcrypt = require('bcrypt');
const fs = require('fs');
const path = require('path');

async function seedDatabase() {
    try {
        console.log('Running database schema and seeding...');
        const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
        await db.query(schemaSql);

        // Seed Admin user (AUTH-08)
        const adminEmail = 'admin@plantcare.com';
        const adminCheck = await db.query('SELECT * FROM users WHERE email = $1', [adminEmail]);
        if (adminCheck.rows.length === 0) {
            const hashedPassword = await bcrypt.hash('admin123', 10);
            await db.query(
                'INSERT INTO users (nama, email, password_hash, role) VALUES ($1, $2, $3, $4)',
                ['Administrator', adminEmail, hashedPassword, 'admin']
            );
            console.log('Admin user seeded: admin@plantcare.com');
        }

        // Seed Jenis Perawatan (JNS-06)
        const defaultJenisPerawatan = [
            { nama: 'Menyiram', satuan: 'ml', deskripsi: 'Memberikan air secukupnya pada media tanam' },
            { nama: 'Memupuk', satuan: 'gram', deskripsi: 'Memberikan nutrisi tambahan untuk pertumbuhan tanaman' },
            { nama: 'Memangkas', satuan: 'helai/cabang', deskripsi: 'Membuang daun atau cabang yang mati atau berpenyakit' },
            { nama: 'Mengganti Media Tanam', satuan: 'pot', deskripsi: 'Penyegaran media tanam dan pemeriksaan akar' }
        ];

        for (const jp of defaultJenisPerawatan) {
            const exists = await db.query('SELECT * FROM jenis_perawatan WHERE nama = $1', [jp.nama]);
            if (exists.rows.length === 0) {
                await db.query(
                    'INSERT INTO jenis_perawatan (nama, satuan, deskripsi) VALUES ($1, $2, $3)',
                    [jp.nama, jp.satuan, jp.deskripsi]
                );
            }
        }
        console.log('Jenis perawatan seeded successfully.');

        // Seed default kategori jika masih kosong
        const catCheck = await db.query('SELECT * FROM kategori LIMIT 1');
        if (catCheck.rows.length === 0) {
            await db.query(
                'INSERT INTO kategori (nama, deskripsi, kebutuhan_cahaya) VALUES ($1, $2, $3)',
                ['Tanaman Hias Daun', 'Tanaman yang dinikmati keindahan daunnya', 'sedang']
            );
            await db.query(
                'INSERT INTO kategori (nama, deskripsi, kebutuhan_cahaya) VALUES ($1, $2, $3)',
                ['Tanaman Hias Bunga', 'Tanaman yang menghasilkan bunga indah', 'tinggi']
            );
            console.log('Default categories seeded.');
        }

        console.log('Seeding completed.');
    } catch (err) {
        console.error('Error seeding database:', err);
    }
}

if (require.main === module) {
    seedDatabase().finally(() => db.pool.end());
}

module.exports = seedDatabase;
