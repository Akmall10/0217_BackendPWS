const { Op, col } = require('sequelize');
const { Tanaman, Kategori, User, JadwalPerawatan, JenisPerawatan, JurnalPertumbuhan } = require('../models');
const { todayWIB, adminReadOnly } = require('../utils/helpers');

// Mengembalikan pesan galat validasi, atau null bila body valid (TAN-01, TAN-04).
function validate(body) {
    const { kategori_id, nama, tanggal_tanam, jumlah } = body;
    if (!kategori_id || !nama || !tanggal_tanam || !jumlah) return 'Kategori, nama, tanggal tanam, dan jumlah wajib diisi';
    if (nama.length > 100) return 'Nama tanaman maksimal 100 karakter';
    if (Number(jumlah) < 1) return 'Jumlah tanaman minimal 1';
    // Tanggal tanam tidak boleh di masa depan (WIB, UTC+7)
    if (String(tanggal_tanam).slice(0, 10) > todayWIB()) return 'Tanggal tanam tidak boleh di masa depan';
    return null;
}

async function getAll(req, res) {
    try {
        const { search, kategori_id } = req.query;
        const { userId, role } = req.user;

        const where = {};
        if (role !== 'admin') where.user_id = userId;
        if (search) {
            where[Op.or] = [{ nama: { [Op.iLike]: `%${search}%` } }, { nama_latin: { [Op.iLike]: `%${search}%` } }];
        }
        if (kategori_id) where.kategori_id = kategori_id;

        const rows = await Tanaman.findAll({
            attributes: { include: [[col('kategori.nama'), 'kategori_nama'], [col('owner.nama'), 'owner_nama']] },
            include: [
                { model: Kategori, as: 'kategori', attributes: [], required: true },
                { model: User, as: 'owner', attributes: [], required: true }
            ],
            where,
            order: [['created_at', 'DESC']]
        });

        return res.status(200).json({ success: true, message: 'Daftar tanaman berhasil diambil', data: rows });
    } catch (err) {
        console.error('Get tanaman error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function getById(req, res) {
    try {
        const { id } = req.params;
        const { userId, role } = req.user;

        const row = await Tanaman.findOne({
            attributes: {
                include: [
                    [col('kategori.nama'), 'kategori_nama'],
                    [col('kategori.kebutuhan_cahaya'), 'kebutuhan_cahaya'],
                    [col('owner.nama'), 'owner_nama']
                ]
            },
            include: [
                { model: Kategori, as: 'kategori', attributes: [], required: true },
                { model: User, as: 'owner', attributes: [], required: true }
            ],
            where: { id }
        });
        if (!row) {
            return res.status(404).json({ success: false, message: 'Tanaman tidak ditemukan', data: null });
        }

        if (role !== 'admin' && row.user_id !== userId) {
            return res.status(403).json({ success: false, message: 'Akses ditolak. Anda tidak memiliki izin atas tanaman ini.', data: null });
        }

        // Ambil jadwal perawatan dan jurnal pertumbuhan terkait (TAN-03)
        const jadwal = await JadwalPerawatan.findAll({
            attributes: { include: [[col('jenisPerawatan.nama'), 'jenis_perawatan_nama'], [col('jenisPerawatan.satuan'), 'satuan']] },
            include: [{ model: JenisPerawatan, as: 'jenisPerawatan', attributes: [], required: true }],
            where: { tanaman_id: id },
            order: [['tanggal_berikutnya', 'ASC']]
        });
        const jurnal = await JurnalPertumbuhan.findAll({ where: { tanaman_id: id }, order: [['tanggal', 'DESC']] });

        const tanaman = row.toJSON();
        tanaman.jadwal = jadwal.map((j) => j.toJSON());
        tanaman.jurnal = jurnal.map((j) => j.toJSON());

        return res.status(200).json({ success: true, message: 'Detail tanaman berhasil diambil', data: tanaman });
    } catch (err) {
        console.error('Get tanaman by id error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function create(req, res) {
    try {
        const { kategori_id, nama, nama_latin, tanggal_tanam, lokasi, jumlah, catatan } = req.body;
        const { userId, role } = req.user;
        if (role === 'admin') return adminReadOnly(res);

        const invalid = validate(req.body);
        if (invalid) {
            return res.status(400).json({ success: false, message: invalid, data: null });
        }

        const kategori = await Kategori.findByPk(kategori_id);
        if (!kategori) {
            return res.status(404).json({ success: false, message: 'Kategori tidak ditemukan', data: null });
        }

        const created = await Tanaman.create({
            user_id: userId,
            kategori_id,
            nama,
            nama_latin: nama_latin || '',
            tanggal_tanam,
            lokasi: lokasi || '',
            jumlah,
            catatan: catatan || ''
        });

        return res.status(201).json({ success: true, message: 'Tanaman berhasil ditambahkan', data: created });
    } catch (err) {
        console.error('Create tanaman error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function update(req, res) {
    try {
        const { id } = req.params;
        const { kategori_id, nama, nama_latin, tanggal_tanam, lokasi, jumlah, catatan } = req.body;
        const { userId, role } = req.user;
        if (role === 'admin') return adminReadOnly(res);

        const tanaman = await Tanaman.findByPk(id);
        if (!tanaman) {
            return res.status(404).json({ success: false, message: 'Tanaman tidak ditemukan', data: null });
        }
        if (tanaman.user_id !== userId) {
            return res.status(403).json({ success: false, message: 'Akses ditolak. Anda tidak memiliki izin mengubah tanaman ini.', data: null });
        }

        const invalid = validate(req.body);
        if (invalid) {
            return res.status(400).json({ success: false, message: invalid, data: null });
        }

        const kategori = await Kategori.findByPk(kategori_id);
        if (!kategori) {
            return res.status(404).json({ success: false, message: 'Kategori tidak ditemukan', data: null });
        }

        await tanaman.update({
            kategori_id,
            nama,
            nama_latin: nama_latin || '',
            tanggal_tanam,
            lokasi: lokasi || '',
            jumlah,
            catatan: catatan || ''
        });

        return res.status(200).json({ success: true, message: 'Tanaman berhasil diubah', data: tanaman });
    } catch (err) {
        console.error('Update tanaman error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function remove(req, res) {
    try {
        const { id } = req.params;
        const { userId, role } = req.user;
        if (role === 'admin') return adminReadOnly(res);

        const tanaman = await Tanaman.findByPk(id);
        if (!tanaman) {
            return res.status(404).json({ success: false, message: 'Tanaman tidak ditemukan', data: null });
        }
        if (tanaman.user_id !== userId) {
            return res.status(403).json({ success: false, message: 'Akses ditolak. Anda tidak memiliki izin menghapus tanaman ini.', data: null });
        }

        // Jadwal dan jurnal terkait ikut terhapus oleh ON DELETE CASCADE di basis data (TAN-05)
        await tanaman.destroy();
        return res.status(200).json({ success: true, message: 'Tanaman dan data terkait berhasil dihapus', data: null });
    } catch (err) {
        console.error('Delete tanaman error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

module.exports = { getAll, getById, create, update, remove };
