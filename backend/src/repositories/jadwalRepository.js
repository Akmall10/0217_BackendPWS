const { Op, col } = require('sequelize');
const { JadwalPerawatan, Tanaman, JenisPerawatan } = require('../models');

// Lapisan akses data untuk tabel jadwal_perawatan.
function findAll({ userId, role, search, status }) {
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

    return JadwalPerawatan.findAll({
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
}

function findById(id) {
    return JadwalPerawatan.findByPk(id);
}

// Jadwal beserta pemilik tanamannya, dipakai untuk pemeriksaan kepemilikan (ROL-03).
function findWithOwner(id) {
    return JadwalPerawatan.findByPk(id, {
        include: [{ model: Tanaman, as: 'tanaman', attributes: ['user_id'], required: true }]
    });
}

function create(data) {
    return JadwalPerawatan.create(data);
}

async function updateAndReload(jadwal, data) {
    await jadwal.update(data);
    return JadwalPerawatan.findByPk(jadwal.id);
}

function remove(jadwal) {
    return jadwal.destroy();
}

module.exports = {
    findAll,
    findById,
    findWithOwner,
    create,
    updateAndReload,
    remove
};
