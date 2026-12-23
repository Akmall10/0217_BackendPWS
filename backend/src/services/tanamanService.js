const tanamanRepository = require('../repositories/tanamanRepository');
const kategoriRepository = require('../repositories/kategoriRepository');
const { todayWIB } = require('../utils/helpers');
const { AppError } = require('../utils/AppError');

function toPlain(item) {
    return typeof item.toJSON === 'function' ? item.toJSON() : { ...item };
}

function createTanamanService({
    tanamanRepo = tanamanRepository,
    kategoriRepo = kategoriRepository,
    getTodayWIB = todayWIB
} = {}) {
    // Mengembalikan pesan galat validasi, atau null bila body valid (TAN-01, TAN-04).
    function validate(body = {}) {
        const { kategori_id, nama, tanggal_tanam, jumlah } = body;
        if (!kategori_id || !nama || !tanggal_tanam || !jumlah) {
            return 'Kategori, nama, tanggal tanam, dan jumlah wajib diisi';
        }
        if (nama.length > 100) return 'Nama tanaman maksimal 100 karakter';
        if (Number(jumlah) < 1) return 'Jumlah tanaman minimal 1';
        if (String(tanggal_tanam).slice(0, 10) > getTodayWIB()) {
            return 'Tanggal tanam tidak boleh di masa depan';
        }
        return null;
    }

    function ensureNotAdmin(role) {
        if (role === 'admin') {
            throw new AppError(403, 'Admin hanya dapat melihat data ini');
        }
    }

    async function getAll(query = {}, user) {
        return tanamanRepo.findAll({
            userId: user.userId,
            role: user.role,
            search: query.search,
            kategori_id: query.kategori_id
        });
    }

    async function getById(id, user) {
        const row = await tanamanRepo.findDetailById(id);
        if (!row) throw new AppError(404, 'Tanaman tidak ditemukan');

        if (user.role !== 'admin' && row.user_id !== user.userId) {
            throw new AppError(403, 'Akses ditolak. Anda tidak memiliki izin atas tanaman ini.');
        }

        // Ambil jadwal perawatan dan jurnal pertumbuhan terkait (TAN-03)
        const jadwal = await tanamanRepo.findJadwalByTanamanId(id);
        const jurnal = await tanamanRepo.findJurnalByTanamanId(id);

        const tanaman = toPlain(row);
        tanaman.jadwal = jadwal.map(toPlain);
        tanaman.jurnal = jurnal.map(toPlain);
        return tanaman;
    }

    async function create(body = {}, user) {
        ensureNotAdmin(user.role);

        const invalid = validate(body);
        if (invalid) throw new AppError(400, invalid);

        const { kategori_id, nama, nama_latin, tanggal_tanam, lokasi, jumlah, catatan } = body;
        const kategori = await kategoriRepo.findById(kategori_id);
        if (!kategori) throw new AppError(404, 'Kategori tidak ditemukan');

        return tanamanRepo.create({
            user_id: user.userId,
            kategori_id,
            nama,
            nama_latin: nama_latin || '',
            tanggal_tanam,
            lokasi: lokasi || '',
            jumlah,
            catatan: catatan || ''
        });
    }

    async function update(id, body = {}, user) {
        ensureNotAdmin(user.role);

        const tanaman = await tanamanRepo.findById(id);
        if (!tanaman) throw new AppError(404, 'Tanaman tidak ditemukan');
        if (tanaman.user_id !== user.userId) {
            throw new AppError(403, 'Akses ditolak. Anda tidak memiliki izin mengubah tanaman ini.');
        }

        const invalid = validate(body);
        if (invalid) throw new AppError(400, invalid);

        const { kategori_id, nama, nama_latin, tanggal_tanam, lokasi, jumlah, catatan } = body;
        const kategori = await kategoriRepo.findById(kategori_id);
        if (!kategori) throw new AppError(404, 'Kategori tidak ditemukan');

        return tanamanRepo.update(tanaman, {
            kategori_id,
            nama,
            nama_latin: nama_latin || '',
            tanggal_tanam,
            lokasi: lokasi || '',
            jumlah,
            catatan: catatan || ''
        });
    }

    async function remove(id, user) {
        ensureNotAdmin(user.role);

        const tanaman = await tanamanRepo.findById(id);
        if (!tanaman) throw new AppError(404, 'Tanaman tidak ditemukan');
        if (tanaman.user_id !== user.userId) {
            throw new AppError(403, 'Akses ditolak. Anda tidak memiliki izin menghapus tanaman ini.');
        }

        // Jadwal dan jurnal terkait ikut terhapus oleh ON DELETE CASCADE di basis data (TAN-05)
        await tanamanRepo.remove(tanaman);
        return null;
    }

    return { getAll, getById, create, update, remove };
}

const defaultService = createTanamanService();

module.exports = {
    createTanamanService,
    ...defaultService
};
