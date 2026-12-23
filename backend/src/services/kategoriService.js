const kategoriRepository = require('../repositories/kategoriRepository');
const { AppError } = require('../utils/AppError');

const CAHAYA = ['rendah', 'sedang', 'tinggi'];

function validate(body = {}) {
    const { nama, kebutuhan_cahaya } = body;
    if (!nama || !kebutuhan_cahaya) return 'Nama dan kebutuhan cahaya wajib diisi';
    if (nama.length > 50) return 'Nama kategori maksimal 50 karakter';
    if (!CAHAYA.includes(kebutuhan_cahaya)) return 'Kebutuhan cahaya harus rendah, sedang, atau tinggi';
    return null;
}

function createKategoriService({ kategoriRepo = kategoriRepository } = {}) {
    async function getAll(search) {
        return kategoriRepo.findAll(search);
    }

    async function create(body = {}) {
        const { nama, deskripsi, kebutuhan_cahaya } = body;
        const invalid = validate(body);
        if (invalid) throw new AppError(400, invalid);

        const existing = await kategoriRepo.findByName(nama);
        if (existing) {
            throw new AppError(409, 'Kategori dengan nama tersebut sudah ada');
        }

        return kategoriRepo.create({ nama, deskripsi: deskripsi || '', kebutuhan_cahaya });
    }

    async function update(id, body = {}) {
        const { nama, deskripsi, kebutuhan_cahaya } = body;
        const invalid = validate(body);
        if (invalid) throw new AppError(400, invalid);

        const kategori = await kategoriRepo.findById(id);
        if (!kategori) throw new AppError(404, 'Kategori tidak ditemukan');

        const sameName = await kategoriRepo.findByNameExcludingId(nama, kategori.id);
        if (sameName) {
            throw new AppError(409, 'Nama kategori sudah digunakan kategori lain');
        }

        return kategoriRepo.update(kategori, { nama, deskripsi: deskripsi || '', kebutuhan_cahaya });
    }

    async function remove(id) {
        const kategori = await kategoriRepo.findById(id);
        if (!kategori) throw new AppError(404, 'Kategori tidak ditemukan');

        // Cek apakah kategori masih digunakan oleh tanaman (KAT-04)
        const dipakai = await kategoriRepo.isUsedByTanaman(kategori.id);
        if (dipakai) {
            throw new AppError(409, 'Kategori tidak dapat dihapus karena masih digunakan oleh data tanaman');
        }

        await kategoriRepo.remove(kategori);
        return null;
    }

    return { getAll, create, update, remove };
}

const defaultService = createKategoriService();

module.exports = {
    createKategoriService,
    ...defaultService
};
