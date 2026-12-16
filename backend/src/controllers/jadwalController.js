const { Op, col } = require('sequelize');
const { JadwalPerawatan, Tanaman, JenisPerawatan } = require('../models');
const { addDaysFromTodayWIB, adminReadOnly } = require('../utils/helpers');

const STATUS = ['aktif', 'nonaktif'];

// Jadwal beserta pemilik tanamannya, dipakai untuk pemeriksaan kepemilikan (ROL-03).
function findWithOwner(id) {
    return JadwalPerawatan.findByPk(id, {
        include: [{ model: Tanaman, as: 'tanaman', attributes: ['user_id'], required: true }]
    });
}

async function getAll(req, res) {
    try {
        const { search, status } = req.query;
        const { userId, role } = req.user;

        const conditions = [];
        if (role !== 'admin') conditions.push({ '$tanaman.user_id$': userId });
        if (status) conditions.push({ status });
        if (search) {
            conditions.push({
                [Op.or]: [
                    { '$tanaman.nama$': { [Op.iLike]: `%${search}%` } },
                    { '$jenisPerawatan.nama$': { [Op.iLike]: `%${search}%` } }
                ]
            });
        }

        const rows = await JadwalPerawatan.findAll({
            attributes: {
                include: [
                    [col('tanaman.nama'), 'tanaman_nama'],
                    [col('tanaman.user_id'), 'user_id'],
                    [col('jenisPerawatan.nama'), 'jenis_perawatan_nama'],
                    [col('jenisPerawatan.satuan'), 'satuan']
                ]
            },
            include: [
                { model: Tanaman, as: 'tanaman', attributes: [], required: true },
                { model: JenisPerawatan, as: 'jenisPerawatan', attributes: [], required: true }
            ],
            where: { [Op.and]: conditions },
            order: [['tanggal_berikutnya', 'ASC']]
        });

        return res.status(200).json({ success: true, message: 'Daftar jadwal perawatan berhasil diambil', data: rows });
    } catch (err) {
        console.error('Get jadwal error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function create(req, res) {
    try {
        const { tanaman_id, jenis_perawatan_id, interval_hari, tanggal_berikutnya, jam_perawatan, status, catatan } = req.body;
        const { userId, role } = req.user;
        if (role === 'admin') return adminReadOnly(res);

        if (!tanaman_id || !jenis_perawatan_id || !interval_hari || !tanggal_berikutnya) {
            return res.status(400).json({ success: false, message: 'Tanaman, jenis perawatan, interval, dan tanggal berikutnya wajib diisi', data: null });
        }
        if (Number(interval_hari) < 1) {
            return res.status(400).json({ success: false, message: 'Interval hari minimal 1', data: null });
        }
        if (status && !STATUS.includes(status)) {
            return res.status(400).json({ success: false, message: 'Status jadwal harus aktif atau nonaktif', data: null });
        }

        // Validasi kepemilikan tanaman
        const tanaman = await Tanaman.findByPk(tanaman_id);
        if (!tanaman) {
            return res.status(404).json({ success: false, message: 'Tanaman tidak ditemukan', data: null });
        }
        if (tanaman.user_id !== userId) {
            return res.status(403).json({ success: false, message: 'Akses ditolak. Tanaman bukan milik Anda.', data: null });
        }

        // Validasi jenis perawatan tersedia
        const jenis = await JenisPerawatan.findByPk(jenis_perawatan_id);
        if (!jenis) {
            return res.status(404).json({ success: false, message: 'Jenis perawatan tidak ditemukan', data: null });
        }

        const created = await JadwalPerawatan.create({
            tanaman_id,
            jenis_perawatan_id,
            interval_hari,
            tanggal_berikutnya,
            jam_perawatan: jam_perawatan || '08:00',
            status: status || 'aktif',
            catatan: catatan || ''
        });

        return res.status(201).json({ success: true, message: 'Jadwal perawatan berhasil ditambahkan', data: created });
    } catch (err) {
        console.error('Create jadwal error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function update(req, res) {
    try {
        const { id } = req.params;
        const { tanaman_id, jenis_perawatan_id, interval_hari, tanggal_berikutnya, jam_perawatan, status, catatan } = req.body;
        const { userId, role } = req.user;
        if (role === 'admin') return adminReadOnly(res);

        const jadwal = await findWithOwner(id);
        if (!jadwal) {
            return res.status(404).json({ success: false, message: 'Jadwal tidak ditemukan', data: null });
        }
        if (jadwal.tanaman.user_id !== userId) {
            return res.status(403).json({ success: false, message: 'Akses ditolak', data: null });
        }

        if (!tanaman_id || !jenis_perawatan_id || !interval_hari || !tanggal_berikutnya) {
            return res.status(400).json({ success: false, message: 'Semua field wajib diisi', data: null });
        }
        if (Number(interval_hari) < 1) {
            return res.status(400).json({ success: false, message: 'Interval hari minimal 1', data: null });
        }
        if (status && !STATUS.includes(status)) {
            return res.status(400).json({ success: false, message: 'Status jadwal harus aktif atau nonaktif', data: null });
        }

        const tanaman = await Tanaman.findByPk(tanaman_id);
        if (!tanaman) {
            return res.status(404).json({ success: false, message: 'Tanaman tidak ditemukan', data: null });
        }
        if (tanaman.user_id !== userId) {
            return res.status(403).json({ success: false, message: 'Akses ditolak. Tanaman bukan milik Anda.', data: null });
        }

        const jenis = await JenisPerawatan.findByPk(jenis_perawatan_id);
        if (!jenis) {
            return res.status(404).json({ success: false, message: 'Jenis perawatan tidak ditemukan', data: null });
        }

        await jadwal.update({
            tanaman_id,
            jenis_perawatan_id,
            interval_hari,
            tanggal_berikutnya,
            jam_perawatan: jam_perawatan || '08:00',
            status: status || 'aktif',
            catatan: catatan || ''
        });

        return res.status(200).json({ success: true, message: 'Jadwal berhasil diubah', data: await JadwalPerawatan.findByPk(jadwal.id) });
    } catch (err) {
        console.error('Update jadwal error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function remove(req, res) {
    try {
        const { id } = req.params;
        const { userId, role } = req.user;
        if (role === 'admin') return adminReadOnly(res);

        const jadwal = await findWithOwner(id);
        if (!jadwal) {
            return res.status(404).json({ success: false, message: 'Jadwal tidak ditemukan', data: null });
        }
        if (jadwal.tanaman.user_id !== userId) {
            return res.status(403).json({ success: false, message: 'Akses ditolak', data: null });
        }

        await jadwal.destroy();
        return res.status(200).json({ success: true, message: 'Jadwal berhasil dihapus', data: null });
    } catch (err) {
        console.error('Delete jadwal error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function tandaiSelesai(req, res) {
    try {
        const { id } = req.params;
        const { userId, role } = req.user;
        if (role === 'admin') return adminReadOnly(res);

        const jadwal = await findWithOwner(id);
        if (!jadwal) {
            return res.status(404).json({ success: false, message: 'Jadwal tidak ditemukan', data: null });
        }
        if (jadwal.tanaman.user_id !== userId) {
            return res.status(403).json({ success: false, message: 'Akses ditolak', data: null });
        }

        // Hitung ulang tanggal berikutnya: hari ini (WIB) + interval_hari (JDW-04)
        await jadwal.update({ tanggal_berikutnya: addDaysFromTodayWIB(jadwal.interval_hari) });

        return res.status(200).json({
            success: true,
            message: 'Jadwal ditandai selesai dan tanggal berikutnya diperbarui',
            data: await JadwalPerawatan.findByPk(jadwal.id)
        });
    } catch (err) {
        console.error('Tandai selesai error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

module.exports = { getAll, create, update, remove, tandaiSelesai };
