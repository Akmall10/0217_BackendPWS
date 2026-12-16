const express = require('express');
const cors = require('cors');
require('dotenv').config();
const seedDatabase = require('./src/seed');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Routes
app.use('/api/auth', require('./src/routes/authRoutes'));
app.use('/api/kategori', require('./src/routes/kategoriRoutes'));
app.use('/api/jenis-perawatan', require('./src/routes/jenisPerawatanRoutes'));
app.use('/api/tanaman', require('./src/routes/tanamanRoutes'));
app.use('/api/jadwal', require('./src/routes/jadwalRoutes'));
app.use('/api/jurnal', require('./src/routes/jurnalRoutes'));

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

if (require.main === module) {
    seedDatabase().then(() => {
        app.listen(PORT, () => {
            console.log(`PlantCare server running on port ${PORT}`);
        });
    });
}

module.exports = app;
