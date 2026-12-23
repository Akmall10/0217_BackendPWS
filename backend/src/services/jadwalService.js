const jadwalRepository = require('../repositories/jadwalRepository');
const tanamanRepository = require('../repositories/tanamanRepository');
const jenisPerawatanRepository = require('../repositories/jenisPerawatanRepository');
const { addDaysFromTodayWIB } = require('../utils/helpers');
const { AppError } = require('../utils/AppError');

const STATUS = ['aktif', 'nonaktif'];

function createJadwalService({
    jadwalRepo = jadwalRepository,
    tanamanRepo = tanamanRepository,
    jenisRepo = jenisPerawatanRepository,
    getNextDate = addDaysFromTodayWIB
} = {}) {
    function ensureNotAdmin(role) {
        if (role === 'admin') {
            throw new AppError(403, 'Admin hanya dapat melihat data ini');
        }
    }

    async function getAll(query = {}, user) {
        return jadwalRepo.findAll({
            userId: user.userId,
            role: user.role,
            search: query.search,
            status: query.status
        });
    }

    async function create(body = {}, user) {
        ensureNotAdmin(user.role);

        const { tanaman_id, jenis_perawatan_id, interval_hari, tanggal_berikutnya, jam_perawatan, status, catatan } = body;
        if (!tanaman_id || !jenis_perawatan_id || !interval_hari || !tanggal_berikutnya) {
            throw new AppError(400, 'Tanaman, jenis perawatan, interval, dan tanggal berikutnya wajib diisi');
        }
        if (Number(interval_hari) < 1) {
            throw new AppError(400, 'Interval hari minimal 1');
        }
        if (status && !STATUS.includes(status)) {
            throw new AppError(400, 'Status jadwal harus aktif atau nonaktif');
        }

        // Validasi kepemilikan tanaman
        const tanaman = await tanamanRepo.findById(tanaman_id);
        if (!tanaman) throw new AppError(404, 'Tanaman tidak ditemukan');
        if (tanaman.user_id !== user.userId) {
            throw new AppError(403, 'Akses ditolak. Tanaman bukan milik Anda.');
        }

        // Validasi jenis perawatan tersedia
        const jenis = await jenisRepo.findById(jenis_perawatan_id);
        if (!jenis) throw new AppError(404, 'Jenis perawatan tidak ditemukan');

        return jadwalRepo.create({
            tanaman_id,
            jenis_perawatan_id,
            interval_hari,
            tanggal_berikutnya,
            jam_perawatan: jam_perawatan || '08:00',
            status: status || 'aktif',
            catatan: catatan || ''
        });
    }

    async function update(id, body = {}, user) {
        ensureNotAdmin(user.role);

        const jadwal = await jadwalRepo.findWithOwner(id);
        if (!jadwal) throw new AppError(404, 'Jadwal tidak ditemukan');
        if (jadwal.tanaman.user_id !== user.userId) {
            throw new AppError(403, 'Akses ditolak');
        }

        const { tanaman_id, jenis_perawatan_id, interval_hari, tanggal_berikutnya, jam_perawatan, status, catatan } = body;
        if (!tanaman_id || !jenis_perawatan_id || !interval_hari || !tanggal_berikutnya) {
            throw new AppError(400, 'Semua field wajib diisi');
        }
        if (Number(interval_hari) < 1) {
            throw new AppError(400, 'Interval hari minimal 1');
        }
        if (status && !STATUS.includes(status)) {
            throw new AppError(400, 'Status jadwal harus aktif atau nonaktif');
        }

        const tanaman = await tanamanRepo.findById(tanaman_id);
        if (!tanaman) throw new AppError(404, 'Tanaman tidak ditemukan');
        if (tanaman.user_id !== user.userId) {
            throw new AppError(403, 'Akses ditolak. Tanaman bukan milik Anda.');
        }

        const jenis = await jenisRepo.findById(jenis_perawatan_id);
        if (!jenis) throw new AppError(404, 'Jenis perawatan tidak ditemukan');

        return jadwalRepo.updateAndReload(jadwal, {
            tanaman_id,
            jenis_perawatan_id,
            interval_hari,
            tanggal_berikutnya,
            jam_perawatan: jam_perawatan || '08:00',
            status: status || 'aktif',
            catatan: catatan || ''
        });
    }

    async function remove(id, user) {
        ensureNotAdmin(user.role);

        const jadwal = await jadwalRepo.findWithOwner(id);
        if (!jadwal) throw new AppError(404, 'Jadwal tidak ditemukan');
        if (jadwal.tanaman.user_id !== user.userId) {
            throw new AppError(403, 'Akses ditolak');
        }

        await jadwalRepo.remove(jadwal);
        return null;
    }

    async function tandaiSelesai(id, user) {
        ensureNotAdmin(user.role);

        const jadwal = await jadwalRepo.findWithOwner(id);
        if (!jadwal) throw new AppError(404, 'Jadwal tidak ditemukan');
        if (jadwal.tanaman.user_id !== user.userId) {
            throw new AppError(403, 'Akses ditolak');
        }

        // Hitung ulang tanggal berikutnya: hari ini (WIB) + interval_hari (JDW-04)
        return jadwalRepo.updateAndReload(jadwal, {
            tanggal_berikutnya: getNextDate(jadwal.interval_hari)
        });
    }

    return { getAll, create, update, remove, tandaiSelesai };
}

const defaultService = createJadwalService();

module.exports = {
    createJadwalService,
    ...defaultService
};
