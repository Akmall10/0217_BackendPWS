const { Op } = require('sequelize');
const { Kategori, Tanaman } = require('../models');

// Lapisan akses data untuk tabel kategori.
function findAll(search) {
    const where = search
        ? { [Op.or]: [{ nama: { [Op.iLike]: `%${search}%` } }, { deskripsi: { [Op.iLike]: `%${search}%` } }] }
        : undefined;
    return Kategori.findAll({ where, order: [['nama', 'ASC']] });
}

function findById(id) {
    return Kategori.findByPk(id);
}

function findByName(nama) {
    return Kategori.findOne({ where: { nama } });
}

function findByNameExcludingId(nama, id) {
    return Kategori.findOne({ where: { nama, id: { [Op.ne]: id } } });
}

function create(data) {
    return Kategori.create(data);
}

async function update(kategori, data) {
    await kategori.update(data);
    return kategori;
}

function remove(kategori) {
    return kategori.destroy();
}

function isUsedByTanaman(kategoriId) {
    return Tanaman.findOne({ where: { kategori_id: kategoriId } });
}

module.exports = {
    findAll,
    findById,
    findByName,
    findByNameExcludingId,
    create,
    update,
    remove,
    isUsedByTanaman
};
