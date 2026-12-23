const { Op } = require('sequelize');
const { JenisPerawatan, JadwalPerawatan } = require('../models');

// Lapisan akses data untuk tabel jenis_perawatan.
function findAll(search) {
    const where = search
        ? { [Op.or]: [{ nama: { [Op.iLike]: `%${search}%` } }, { deskripsi: { [Op.iLike]: `%${search}%` } }] }
        : undefined;
    return JenisPerawatan.findAll({ where, order: [['nama', 'ASC']] });
}

function findById(id) {
    return JenisPerawatan.findByPk(id);
}

function findByName(nama) {
    return JenisPerawatan.findOne({ where: { nama } });
}

function findByNameExcludingId(nama, id) {
    return JenisPerawatan.findOne({ where: { nama, id: { [Op.ne]: id } } });
}

function create(data) {
    return JenisPerawatan.create(data);
}

async function update(jenis, data) {
    await jenis.update(data);
    return jenis;
}

function remove(jenis) {
    return jenis.destroy();
}

function isUsedByJadwal(jenisId) {
    return JadwalPerawatan.findOne({ where: { jenis_perawatan_id: jenisId } });
}

module.exports = {
    findAll,
    findById,
    findByName,
    findByNameExcludingId,
    create,
    update,
    remove,
    isUsedByJadwal
};
