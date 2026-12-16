const { Op } = require('sequelize');
const { JenisPerawatan, JadwalPerawatan } = require('../models');

function validate(body) {
    const { nama } = body;
    if (!nama) return 'Nama jenis perawatan wajib diisi';
    if (nama.length > 50) return 'Nama jenis perawatan maksimal 50 karakter';
    return null;
}

async function getAll(req, res) {
    try {
        const { search } = req.query;
        const where = search
            ? { [Op.or]: [{ nama: { [Op.iLike]: `%${search}%` } }, { deskripsi: { [Op.iLike]: `%${search}%` } }] }
            : undefined;
        const rows = await JenisPerawatan.findAll({ where, order: [['nama', 'ASC']] });
        return res.status(200).json({ success: true, message: 'Daftar jenis perawatan berhasil diambil', data: rows });
    } catch (err) {
        console.error('Get jenis perawatan error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function create(req, res) {
    try {
        const { nama, satuan, deskripsi } = req.body;
        const invalid = validate(req.body);
        if (invalid) {
            return res.status(400).json({ success: false, message: invalid, data: null });
        }

        const existing = await JenisPerawatan.findOne({ where: { nama } });
        if (existing) {
            return res.status(409).json({ success: false, message: 'Jenis perawatan dengan nama tersebut sudah ada', data: null });
        }

        const created = await JenisPerawatan.create({ nama, satuan: satuan || '', deskripsi: deskripsi || '' });
        return res.status(201).json({ success: true, message: 'Jenis perawatan berhasil ditambahkan', data: created });
    } catch (err) {
        console.error('Create jenis perawatan error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function update(req, res) {
    try {
        const { id } = req.params;
        const { nama, satuan, deskripsi } = req.body;
        const invalid = validate(req.body);
        if (invalid) {
            return res.status(400).json({ success: false, message: invalid, data: null });
        }

        const jenis = await JenisPerawatan.findByPk(id);
        if (!jenis) {
            return res.status(404).json({ success: false, message: 'Jenis perawatan tidak ditemukan', data: null });
        }

        const sameName = await JenisPerawatan.findOne({ where: { nama, id: { [Op.ne]: jenis.id } } });
        if (sameName) {
            return res.status(409).json({ success: false, message: 'Nama jenis perawatan sudah digunakan jenis lain', data: null });
        }

        await jenis.update({ nama, satuan: satuan || '', deskripsi: deskripsi || '' });
        return res.status(200).json({ success: true, message: 'Jenis perawatan berhasil diubah', data: jenis });
    } catch (err) {
        console.error('Update jenis perawatan error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function remove(req, res) {
    try {
        const { id } = req.params;
        const jenis = await JenisPerawatan.findByPk(id);
        if (!jenis) {
            return res.status(404).json({ success: false, message: 'Jenis perawatan tidak ditemukan', data: null });
        }

        // Cek apakah masih dipakai pada jadwal_perawatan (JNS-04)
        const dipakai = await JadwalPerawatan.findOne({ where: { jenis_perawatan_id: jenis.id } });
        if (dipakai) {
            return res.status(409).json({
                success: false,
                message: 'Jenis perawatan tidak dapat dihapus karena masih digunakan oleh jadwal perawatan',
                data: null
            });
        }

        await jenis.destroy();
        return res.status(200).json({ success: true, message: 'Jenis perawatan berhasil dihapus', data: null });
    } catch (err) {
        console.error('Delete jenis perawatan error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

module.exports = { getAll, create, update, remove };
