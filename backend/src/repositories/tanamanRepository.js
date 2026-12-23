const { Op, col } = require('sequelize');
const { Tanaman, Kategori, User, JadwalPerawatan, JenisPerawatan, JurnalPertumbuhan } = require('../models');

// Lapisan akses data untuk tabel tanaman beserta relasinya.
function findAll({ userId, role, search, kategori_id }) {
    const where = {};
    if (role !== 'admin') where.user_id = userId;
    if (search) {
        where[Op.or] = [{ nama: { [Op.iLike]: `%${search}%` } }, { nama_latin: { [Op.iLike]: `%${search}%` } }];
    }
    if (kategori_id) where.kategori_id = kategori_id;

    return Tanaman.findAll({
        attributes: { include: [[col('kategori.nama'), 'kategori_nama'], [col('owner.nama'), 'owner_nama']] },
        include: [
            { model: Kategori, as: 'kategori', attributes: [], required: true },
            { model: User, as: 'owner', attributes: [], required: true }
        ],
        where,
        order: [['created_at', 'DESC']]
    });
}

function findDetailById(id) {
    return Tanaman.findOne({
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
}

function findById(id) {
    return Tanaman.findByPk(id);
}

function findJadwalByTanamanId(tanamanId) {
    return JadwalPerawatan.findAll({
        attributes: { include: [[col('jenisPerawatan.nama'), 'jenis_perawatan_nama'], [col('jenisPerawatan.satuan'), 'satuan']] },
        include: [{ model: JenisPerawatan, as: 'jenisPerawatan', attributes: [], required: true }],
        where: { tanaman_id: tanamanId },
        order: [['tanggal_berikutnya', 'ASC']]
    });
}

function findJurnalByTanamanId(tanamanId) {
    return JurnalPertumbuhan.findAll({
        where: { tanaman_id: tanamanId },
        order: [['tanggal', 'DESC']]
    });
}

function create(data) {
    return Tanaman.create(data);
}

async function update(tanaman, data) {
    await tanaman.update(data);
    return tanaman;
}

function remove(tanaman) {
    return tanaman.destroy();
}

module.exports = {
    findAll,
    findDetailById,
    findById,
    findJadwalByTanamanId,
    findJurnalByTanamanId,
    create,
    update,
    remove
};
