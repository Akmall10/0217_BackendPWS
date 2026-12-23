const bcrypt = require('bcrypt');
const { User, Kategori, JenisPerawatan, sequelize, syncSchema } = require('./models');

async function seedDatabase() {
    try {
        console.log('Running database schema and seeding...');
        await syncSchema();

        // Seed Admin user (AUTH-08)
        const adminEmail = (process.env.ADMIN_EMAIL || 'admin@plantcare.com').trim().toLowerCase();
        const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';
        if ((process.env.NODE_ENV === 'production' || process.env.VERCEL) && !process.env.ADMIN_PASSWORD) {
            console.warn('PERINGATAN: ADMIN_PASSWORD belum disetel di environment production; memakai password default.');
        }
        const adminExists = await User.findOne({ where: { email: adminEmail } });
        if (!adminExists) {
            const hashedPassword = await bcrypt.hash(adminPassword, 10);
            await User.create({ nama: 'Administrator', email: adminEmail, password_hash: hashedPassword, role: 'admin' });
            console.log(`Admin user seeded: ${adminEmail}`);
        }

        // Seed Jenis Perawatan (JNS-06)
        const defaultJenisPerawatan = [
            { nama: 'Menyiram', satuan: 'ml', deskripsi: 'Memberikan air secukupnya pada media tanam' },
            { nama: 'Memupuk', satuan: 'gram', deskripsi: 'Memberikan nutrisi tambahan untuk pertumbuhan tanaman' },
            { nama: 'Memangkas', satuan: 'helai/cabang', deskripsi: 'Membuang daun atau cabang yang mati atau berpenyakit' },
            { nama: 'Mengganti Media Tanam', satuan: 'pot', deskripsi: 'Penyegaran media tanam dan pemeriksaan akar' }
        ];
        for (const jp of defaultJenisPerawatan) {
            await JenisPerawatan.findOrCreate({ where: { nama: jp.nama }, defaults: jp });
        }
        console.log('Jenis perawatan seeded successfully.');

        // Seed default kategori jika masih kosong
        if ((await Kategori.count()) === 0) {
            await Kategori.bulkCreate([
                { nama: 'Tanaman Hias Daun', deskripsi: 'Tanaman yang dinikmati keindahan daunnya', kebutuhan_cahaya: 'sedang' },
                { nama: 'Tanaman Hias Bunga', deskripsi: 'Tanaman yang menghasilkan bunga indah', kebutuhan_cahaya: 'tinggi' }
            ]);
            console.log('Default categories seeded.');
        }

        console.log('Seeding completed.');
    } catch (err) {
        console.error('Error seeding database:', err);
        throw err;
    }
}

if (require.main === module) {
    seedDatabase()
        .catch(() => { process.exitCode = 1; })
        .finally(() => sequelize.close());
}

module.exports = seedDatabase;
