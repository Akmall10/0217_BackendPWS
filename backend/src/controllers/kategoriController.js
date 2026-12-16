const { Op } = require('sequelize');
const { Kategori, Tanaman } = require('../models');

const CAHAYA = ['rendah', 'sedang', 'tinggi'];

function validate(body) {
    const { nama, kebutuhan_cahaya } = body;
    if (!nama || !kebutuhan_cahaya) return 'Nama dan kebutuhan cahaya wajib diisi';
    if (nama.length > 50) return 'Nama kategori maksimal 50 karakter';
    if (!CAHAYA.includes(kebutuhan_cahaya)) return 'Kebutuhan cahaya harus rendah, sedang, atau tinggi';
    return null;
}

async function getAll(req, res) {
    try {
        const { search } = req.query;
        const where = search
            ? { [Op.or]: [{ nama: { [Op.iLike]: `%${search}%` } }, { deskripsi: { [Op.iLike]: `%${search}%` } }] }
            : undefined;
        const rows = await Kategori.findAll({ where, order: [['nama', 'ASC']] });
        return res.status(200).json({ success: true, message: 'Daftar kategori berhasil diambil', data: rows });
    } catch (err) {
        console.error('Get kategori error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function create(req, res) {
    try {
        const { nama, deskripsi, kebutuhan_cahaya } = req.body;
        const invalid = validate(req.body);
        if (invalid) {
            return res.status(400).json({ success: false, message: invalid, data: null });
        }

        const existing = await Kategori.findOne({ where: { nama } });
        if (existing) {
            return res.status(409).json({ success: false, message: 'Kategori dengan nama tersebut sudah ada', data: null });
        }

        const created = await Kategori.create({ nama, deskripsi: deskripsi || '', kebutuhan_cahaya });
        return res.status(201).json({ success: true, message: 'Kategori berhasil ditambahkan', data: created });
    } catch (err) {
        console.error('Create kategori error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function update(req, res) {
    try {
        const { id } = req.params;
        const { nama, deskripsi, kebutuhan_cahaya } = req.body;
        const invalid = validate(req.body);
        if (invalid) {
            return res.status(400).json({ success: false, message: invalid, data: null });
        }

        const kategori = await Kategori.findByPk(id);
        if (!kategori) {
            return res.status(404).json({ success: false, message: 'Kategori tidak ditemukan', data: null });
        }

        const sameName = await Kategori.findOne({ where: { nama, id: { [Op.ne]: kategori.id } } });
        if (sameName) {
            return res.status(409).json({ success: false, message: 'Nama kategori sudah digunakan kategori lain', data: null });
        }

        await kategori.update({ nama, deskripsi: deskripsi || '', kebutuhan_cahaya });
        return res.status(200).json({ success: true, message: 'Kategori berhasil diubah', data: kategori });
    } catch (err) {
        console.error('Update kategori error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function remove(req, res) {
    try {
        const { id } = req.params;
        const kategori = await Kategori.findByPk(id);
        if (!kategori) {
            return res.status(404).json({ success: false, message: 'Kategori tidak ditemukan', data: null });
        }

        // Cek apakah kategori masih digunakan oleh tanaman (KAT-04)
        const dipakai = await Tanaman.findOne({ where: { kategori_id: kategori.id } });
        if (dipakai) {
            return res.status(409).json({
                success: false,
                message: 'Kategori tidak dapat dihapus karena masih digunakan oleh data tanaman',
                data: null
            });
        }

        await kategori.destroy();
        return res.status(200).json({ success: true, message: 'Kategori berhasil dihapus', data: null });
    } catch (err) {
        console.error('Delete kategori error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

module.exports = { getAll, create, update, remove };
