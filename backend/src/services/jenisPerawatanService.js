const jenisPerawatanRepository = require('../repositories/jenisPerawatanRepository');
const { AppError } = require('../utils/AppError');

function validate(body = {}) {
    const { nama } = body;
    if (!nama) return 'Nama jenis perawatan wajib diisi';
    if (nama.length > 50) return 'Nama jenis perawatan maksimal 50 karakter';
    return null;
}

function createJenisPerawatanService({ jenisRepo = jenisPerawatanRepository } = {}) {
    async function getAll(search) {
        return jenisRepo.findAll(search);
    }

    async function create(body = {}) {
        const { nama, satuan, deskripsi } = body;
        const invalid = validate(body);
        if (invalid) throw new AppError(400, invalid);

        const existing = await jenisRepo.findByName(nama);
        if (existing) {
            throw new AppError(409, 'Jenis perawatan dengan nama tersebut sudah ada');
        }

        return jenisRepo.create({ nama, satuan: satuan || '', deskripsi: deskripsi || '' });
    }

    async function update(id, body = {}) {
        const { nama, satuan, deskripsi } = body;
        const invalid = validate(body);
        if (invalid) throw new AppError(400, invalid);

        const jenis = await jenisRepo.findById(id);
        if (!jenis) throw new AppError(404, 'Jenis perawatan tidak ditemukan');

        const sameName = await jenisRepo.findByNameExcludingId(nama, jenis.id);
        if (sameName) {
            throw new AppError(409, 'Nama jenis perawatan sudah digunakan jenis lain');
        }

        return jenisRepo.update(jenis, { nama, satuan: satuan || '', deskripsi: deskripsi || '' });
    }

    async function remove(id) {
        const jenis = await jenisRepo.findById(id);
        if (!jenis) throw new AppError(404, 'Jenis perawatan tidak ditemukan');

        // Cek apakah masih dipakai pada jadwal_perawatan (JNS-04)
        const dipakai = await jenisRepo.isUsedByJadwal(jenis.id);
        if (dipakai) {
            throw new AppError(409, 'Jenis perawatan tidak dapat dihapus karena masih digunakan oleh jadwal perawatan');
        }

        await jenisRepo.remove(jenis);
        return null;
    }

    return { getAll, create, update, remove };
}

const defaultService = createJenisPerawatanService();

module.exports = {
    createJenisPerawatanService,
    ...defaultService
};
