const express = require('express');
const cors = require('cors');
require('dotenv').config();
const seedDatabase = require('./src/seed');

const app = express();
const PORT = process.env.PORT || 5000;

// Di belakang satu reverse proxy (Vercel/Nginx), IP klien dibaca dari X-Forwarded-For.
if (process.env.VERCEL || process.env.TRUST_PROXY) app.set('trust proxy', 1);

app.use(cors());
app.use(express.json());

// Inisialisasi basis data (skema + seeding) dijalankan sekali pada permintaan pertama.
// Pola ini diperlukan di Vercel, tempat server tidak dijalankan lewat app.listen().
let databaseReady = null;
function ensureDatabase() {
    if (!databaseReady) {
        databaseReady = seedDatabase().catch((err) => {
            databaseReady = null; // izinkan percobaan ulang pada permintaan berikutnya
            throw err;
        });
    }
    return databaseReady;
}

// Dokumentasi Swagger dan status layanan dapat diakses tanpa koneksi basis data.
app.use(require('./docs/swagger'));

app.get('/', (req, res) => {
    res.status(200).json({
        success: true,
        message: 'PlantCare v1.1 API is running',
        data: null
    });
});

app.get('/api/health', (req, res) => {
    res.status(200).json({
        success: true,
        message: 'Layanan backend PlantCare aktif',
        data: { status: 'ok', timestamp: new Date().toISOString() }
    });
});

app.use('/api', require('./src/middleware/rateLimit').apiLimiter);

app.use('/api', async (req, res, next) => {
    try {
        await ensureDatabase();
        next();
    } catch (err) {
        console.error('Database initialization failed:', err.message);
        res.status(500).json({ success: false, message: 'Database initialization failed', data: null });
    }
});

// Routes
app.use('/api/auth', require('./src/routes/authRoutes'));
app.use('/api/kategori', require('./src/routes/kategoriRoutes'));
app.use('/api/jenis-perawatan', require('./src/routes/jenisPerawatanRoutes'));
app.use('/api/tanaman', require('./src/routes/tanamanRoutes'));
app.use('/api/jadwal', require('./src/routes/jadwalRoutes'));
app.use('/api/jurnal', require('./src/routes/jurnalRoutes'));

// Handler 404 dengan format respons JSON seragam (SRS 4.4)
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan`,
        data: null
    });
});

// Handler kesalahan global (SRS 4.4)
app.use((err, req, res, next) => {
    console.error('Unhandled server error:', err);
    res.status(500).json({
        success: false,
        message: 'Internal server error',
        data: null
    });
});

// Jalankan listener hanya saat dieksekusi langsung (lokal); Vercel mengimpor app tanpa membuka port.
if (require.main === module && !process.env.VERCEL) {
    ensureDatabase()
        .catch((err) => console.error('Database initialization failed:', err.message))
        .finally(() => {
            app.listen(PORT, () => {
                console.log(`PlantCare server running on port ${PORT}`);
                console.log(`Swagger UI: http://localhost:${PORT}/api-docs`);
            });
        });
}

module.exports = app;
