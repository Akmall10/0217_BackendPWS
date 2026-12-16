const { Op, col } = require('sequelize');
const { JurnalPertumbuhan, Tanaman } = require('../models');
const { todayWIB, adminReadOnly } = require('../utils/helpers');

const KONDISI = ['sehat', 'perlu perhatian', 'sakit'];

const isFilled = (v) => v !== undefined && v !== null && v !== '';

// Jurnal beserta pemilik tanamannya, dipakai untuk pemeriksaan kepemilikan (ROL-03).
function findWithOwner(id) {
    return JurnalPertumbuhan.findByPk(id, {
        include: [{ model: Tanaman, as: 'tanaman', attributes: ['user_id'], required: true }]
    });
}

// Validasi isian jurnal (JRN-01, JRN-04). Mengembalikan pesan galat atau null.
function validateFields({ tanaman_id, tanggal, kondisi, tinggi_cm, jumlah_daun }) {
    if (!tanaman_id || !tanggal || !kondisi) return 'Tanaman, tanggal, dan kondisi wajib diisi';
    if (!KONDISI.includes(kondisi)) return 'Kondisi tidak valid';
    if (isFilled(tinggi_cm) && Number(tinggi_cm) < 0) return 'Tinggi tanaman tidak boleh negatif';
    if (isFilled(jumlah_daun) && Number(jumlah_daun) < 0) return 'Jumlah daun tidak boleh negatif';
    return null;
}

async function getAll(req, res) {
    try {
        const { tanaman_id, search, kondisi } = req.query;
        const { userId, role } = req.user;

        const conditions = [];
        if (role !== 'admin') conditions.push({ '$tanaman.user_id$': userId });
        if (tanaman_id) conditions.push({ tanaman_id });
        if (kondisi) conditions.push({ kondisi });
        if (search) conditions.push({ catatan: { [Op.iLike]: `%${search}%` } });

        const rows = await JurnalPertumbuhan.findAll({
            attributes: { include: [[col('tanaman.nama'), 'tanaman_nama'], [col('tanaman.user_id'), 'user_id']] },
            include: [{ model: Tanaman, as: 'tanaman', attributes: [], required: true }],
            where: { [Op.and]: conditions },
            order: [['tanggal', 'DESC'], ['created_at', 'DESC']]
        });

        return res.status(200).json({ success: true, message: 'Daftar jurnal pertumbuhan berhasil diambil', data: rows });
    } catch (err) {
        console.error('Get jurnal error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function create(req, res) {
    try {
        const { tanaman_id, tanggal, tinggi_cm, jumlah_daun, kondisi, catatan, foto_path } = req.body;
        const { userId, role } = req.user;
        if (role === 'admin') return adminReadOnly(res);

        const invalid = validateFields(req.body);
        if (invalid) {
            return res.status(400).json({ success: false, message: invalid, data: null });
        }

        const tanaman = await Tanaman.findByPk(tanaman_id);
        if (!tanaman) {
            return res.status(404).json({ success: false, message: 'Tanaman tidak ditemukan', data: null });
        }
        if (tanaman.user_id !== userId) {
            return res.status(403).json({ success: false, message: 'Akses ditolak', data: null });
        }

        if (String(tanggal).slice(0, 10) > todayWIB()) {
            return res.status(400).json({ success: false, message: 'Tanggal jurnal tidak boleh di masa depan', data: null });
        }

        const created = await JurnalPertumbuhan.create({
            tanaman_id,
            tanggal,
            tinggi_cm: isFilled(tinggi_cm) ? tinggi_cm : null,
            jumlah_daun: isFilled(jumlah_daun) ? jumlah_daun : null,
            kondisi,
            catatan: catatan || '',
            foto_path: foto_path || ''
        });

        return res.status(201).json({ success: true, message: 'Entri jurnal berhasil ditambahkan', data: created });
    } catch (err) {
        console.error('Create jurnal error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function update(req, res) {
    try {
        const { id } = req.params;
        const { tanaman_id, tanggal, tinggi_cm, jumlah_daun, kondisi, catatan, foto_path } = req.body;
        const { userId, role } = req.user;
        if (role === 'admin') return adminReadOnly(res);

        const jurnal = await findWithOwner(id);
        if (!jurnal) {
            return res.status(404).json({ success: false, message: 'Entri jurnal tidak ditemukan', data: null });
        }
        if (jurnal.tanaman.user_id !== userId) {
            return res.status(403).json({ success: false, message: 'Akses ditolak', data: null });
        }

        const invalid = validateFields(req.body);
        if (invalid) {
            return res.status(400).json({ success: false, message: invalid, data: null });
        }

        const tanaman = await Tanaman.findByPk(tanaman_id);
        if (!tanaman) {
            return res.status(404).json({ success: false, message: 'Tanaman tidak ditemukan', data: null });
        }
        if (tanaman.user_id !== userId) {
            return res.status(403).json({ success: false, message: 'Akses ditolak', data: null });
        }

        if (String(tanggal).slice(0, 10) > todayWIB()) {
            return res.status(400).json({ success: false, message: 'Tanggal jurnal tidak boleh di masa depan', data: null });
        }

        // foto_path yang tidak dikirim mempertahankan nilai lama (JRN-04)
        await jurnal.update({
            tanaman_id,
            tanggal,
            tinggi_cm: isFilled(tinggi_cm) ? tinggi_cm : null,
            jumlah_daun: isFilled(jumlah_daun) ? jumlah_daun : null,
            kondisi,
            catatan: catatan || '',
            foto_path: foto_path !== undefined ? foto_path : jurnal.foto_path
        });

        return res.status(200).json({ success: true, message: 'Entri jurnal berhasil diubah', data: await JurnalPertumbuhan.findByPk(jurnal.id) });
    } catch (err) {
        console.error('Update jurnal error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function remove(req, res) {
    try {
        const { id } = req.params;
        const { userId, role } = req.user;
        if (role === 'admin') return adminReadOnly(res);

        const jurnal = await findWithOwner(id);
        if (!jurnal) {
            return res.status(404).json({ success: false, message: 'Entri jurnal tidak ditemukan', data: null });
        }
        if (jurnal.tanaman.user_id !== userId) {
            return res.status(403).json({ success: false, message: 'Akses ditolak', data: null });
        }

        await jurnal.destroy();
        return res.status(200).json({ success: true, message: 'Entri jurnal berhasil dihapus', data: null });
    } catch (err) {
        console.error('Delete jurnal error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

module.exports = { getAll, create, update, remove };
