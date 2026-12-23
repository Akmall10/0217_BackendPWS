const jurnalRepository = require('../repositories/jurnalRepository');
const tanamanRepository = require('../repositories/tanamanRepository');
const { todayWIB } = require('../utils/helpers');
const { AppError } = require('../utils/AppError');

const KONDISI = ['sehat', 'perlu perhatian', 'sakit'];
const isFilled = (v) => v !== undefined && v !== null && v !== '';

// Validasi isian jurnal (JRN-01, JRN-04). Mengembalikan pesan galat atau null.
function validateFields({ tanaman_id, tanggal, kondisi, tinggi_cm, jumlah_daun } = {}) {
    if (!tanaman_id || !tanggal || !kondisi) return 'Tanaman, tanggal, dan kondisi wajib diisi';
    if (!KONDISI.includes(kondisi)) return 'Kondisi tidak valid';
    if (isFilled(tinggi_cm) && Number(tinggi_cm) < 0) return 'Tinggi tanaman tidak boleh negatif';
    if (isFilled(jumlah_daun) && Number(jumlah_daun) < 0) return 'Jumlah daun tidak boleh negatif';
    return null;
}

function createJurnalService({
    jurnalRepo = jurnalRepository,
    tanamanRepo = tanamanRepository,
    getTodayWIB = todayWIB
} = {}) {
    function ensureNotAdmin(role) {
        if (role === 'admin') {
            throw new AppError(403, 'Admin hanya dapat melihat data ini');
        }
    }

    async function getAll(query = {}, user) {
        return jurnalRepo.findAll({
            userId: user.userId,
            role: user.role,
            tanaman_id: query.tanaman_id,
            search: query.search,
            kondisi: query.kondisi
        });
    }

    async function create(body = {}, user) {
        ensureNotAdmin(user.role);

        const invalid = validateFields(body);
        if (invalid) throw new AppError(400, invalid);

        const { tanaman_id, tanggal, tinggi_cm, jumlah_daun, kondisi, catatan, foto_path } = body;
        const tanaman = await tanamanRepo.findById(tanaman_id);
        if (!tanaman) throw new AppError(404, 'Tanaman tidak ditemukan');
        if (tanaman.user_id !== user.userId) {
            throw new AppError(403, 'Akses ditolak');
        }

        if (String(tanggal).slice(0, 10) > getTodayWIB()) {
            throw new AppError(400, 'Tanggal jurnal tidak boleh di masa depan');
        }

        return jurnalRepo.create({
            tanaman_id,
            tanggal,
            tinggi_cm: isFilled(tinggi_cm) ? tinggi_cm : null,
            jumlah_daun: isFilled(jumlah_daun) ? jumlah_daun : null,
            kondisi,
            catatan: catatan || '',
            foto_path: foto_path || ''
        });
    }

    async function update(id, body = {}, user) {
        ensureNotAdmin(user.role);

        const jurnal = await jurnalRepo.findWithOwner(id);
        if (!jurnal) throw new AppError(404, 'Entri jurnal tidak ditemukan');
        if (jurnal.tanaman.user_id !== user.userId) {
            throw new AppError(403, 'Akses ditolak');
        }

        const invalid = validateFields(body);
        if (invalid) throw new AppError(400, invalid);

        const { tanaman_id, tanggal, tinggi_cm, jumlah_daun, kondisi, catatan, foto_path } = body;
        const tanaman = await tanamanRepo.findById(tanaman_id);
        if (!tanaman) throw new AppError(404, 'Tanaman tidak ditemukan');
        if (tanaman.user_id !== user.userId) {
            throw new AppError(403, 'Akses ditolak');
        }

        if (String(tanggal).slice(0, 10) > getTodayWIB()) {
            throw new AppError(400, 'Tanggal jurnal tidak boleh di masa depan');
        }

        // foto_path yang tidak dikirim mempertahankan nilai lama (JRN-04)
        return jurnalRepo.updateAndReload(jurnal, {
            tanaman_id,
            tanggal,
            tinggi_cm: isFilled(tinggi_cm) ? tinggi_cm : null,
            jumlah_daun: isFilled(jumlah_daun) ? jumlah_daun : null,
            kondisi,
            catatan: catatan || '',
            foto_path: foto_path !== undefined ? foto_path : jurnal.foto_path
        });
    }

    async function remove(id, user) {
        ensureNotAdmin(user.role);

        const jurnal = await jurnalRepo.findWithOwner(id);
        if (!jurnal) throw new AppError(404, 'Entri jurnal tidak ditemukan');
        if (jurnal.tanaman.user_id !== user.userId) {
            throw new AppError(403, 'Akses ditolak');
        }

        await jurnalRepo.remove(jurnal);
        return null;
    }

    return { getAll, create, update, remove };
}

const defaultService = createJurnalService();

module.exports = {
    createJurnalService,
    ...defaultService
};
