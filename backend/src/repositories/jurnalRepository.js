const { Op, col } = require('sequelize');
const { JurnalPertumbuhan, Tanaman } = require('../models');

// Lapisan akses data untuk tabel jurnal_pertumbuhan.
function findAll({ userId, role, tanaman_id, search, kondisi }) {
    const conditions = [];
    if (role !== 'admin') conditions.push({ '$tanaman.user_id$': userId });
    if (tanaman_id) conditions.push({ tanaman_id });
    if (kondisi) conditions.push({ kondisi });
    if (search) conditions.push({ catatan: { [Op.iLike]: `%${search}%` } });

    return JurnalPertumbuhan.findAll({
        attributes: { include: [[col('tanaman.nama'), 'tanaman_nama'], [col('tanaman.user_id'), 'user_id']] },
        include: [{ model: Tanaman, as: 'tanaman', attributes: [], required: true }],
        where: { [Op.and]: conditions },
        order: [['tanggal', 'DESC'], ['created_at', 'DESC']]
    });
}

function findById(id) {
    return JurnalPertumbuhan.findByPk(id);
}

// Jurnal beserta pemilik tanamannya, dipakai untuk pemeriksaan kepemilikan (ROL-03).
function findWithOwner(id) {
    return JurnalPertumbuhan.findByPk(id, {
        include: [{ model: Tanaman, as: 'tanaman', attributes: ['user_id'], required: true }]
    });
}

function create(data) {
    return JurnalPertumbuhan.create(data);
}

async function updateAndReload(jurnal, data) {
    await jurnal.update(data);
    return JurnalPertumbuhan.findByPk(jurnal.id);
}

function remove(jurnal) {
    return jurnal.destroy();
}

module.exports = {
    findAll,
    findById,
    findWithOwner,
    create,
    updateAndReload,
    remove
};
