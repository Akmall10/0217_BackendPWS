const { createJadwalService } = require('../../src/services/jadwalService');

describe('Unit Test jadwalService (mock repository)', () => {
    let jadwalRepo;
    let tanamanRepo;
    let jenisRepo;
    let service;
    const userA = { userId: 10, role: 'user' };
    const userB = { userId: 20, role: 'user' };
    const admin = { userId: 1, role: 'admin' };

    beforeEach(() => {
        jadwalRepo = {
            findAll: jest.fn(),
            findById: jest.fn(),
            findWithOwner: jest.fn(),
            create: jest.fn(),
            updateAndReload: jest.fn(),
            remove: jest.fn()
        };
        tanamanRepo = { findById: jest.fn() };
        jenisRepo = { findById: jest.fn() };
        service = createJadwalService({
            jadwalRepo,
            tanamanRepo,
            jenisRepo,
            getNextDate: (interval) => `2026-06-${15 + Number(interval)}`
        });
    });

    test('getAll meneruskan filter status dan search ke repository', async () => {
        jadwalRepo.findAll.mockResolvedValue([{ id: 1 }]);
        const rows = await service.getAll({ status: 'aktif', search: 'siram' }, userA);
        expect(jadwalRepo.findAll).toHaveBeenCalledWith({
            userId: 10,
            role: 'user',
            status: 'aktif',
            search: 'siram'
        });
        expect(rows).toHaveLength(1);
    });

    test('create menolak admin, field kosong, interval < 1, status salah, tanaman/jenis tidak ada atau bukan milik', async () => {
        await expect(service.create({}, admin)).rejects.toMatchObject({ statusCode: 403 });
        await expect(service.create({ tanaman_id: 1 }, userA)).rejects.toMatchObject({ statusCode: 400 });
        await expect(service.create({
            tanaman_id: 1, jenis_perawatan_id: 1, interval_hari: -2, tanggal_berikutnya: '2026-06-15'
        }, userA)).rejects.toMatchObject({ statusCode: 400 });
        await expect(service.create({
            tanaman_id: 1, jenis_perawatan_id: 1, interval_hari: 3, tanggal_berikutnya: '2026-06-15', status: 'salah'
        }, userA)).rejects.toMatchObject({ statusCode: 400 });

        tanamanRepo.findById.mockResolvedValueOnce(null);
        await expect(service.create({
            tanaman_id: 99, jenis_perawatan_id: 1, interval_hari: 3, tanggal_berikutnya: '2026-06-15'
        }, userA)).rejects.toMatchObject({ statusCode: 404 });

        tanamanRepo.findById.mockResolvedValueOnce({ id: 1, user_id: 20 });
        await expect(service.create({
            tanaman_id: 1, jenis_perawatan_id: 1, interval_hari: 3, tanggal_berikutnya: '2026-06-15'
        }, userA)).rejects.toMatchObject({ statusCode: 403 });

        tanamanRepo.findById.mockResolvedValueOnce({ id: 1, user_id: 10 });
        jenisRepo.findById.mockResolvedValueOnce(null);
        await expect(service.create({
            tanaman_id: 1, jenis_perawatan_id: 99, interval_hari: 3, tanggal_berikutnya: '2026-06-15'
        }, userA)).rejects.toMatchObject({ statusCode: 404 });

        tanamanRepo.findById.mockResolvedValueOnce({ id: 1, user_id: 10 });
        jenisRepo.findById.mockResolvedValueOnce({ id: 2 });
        jadwalRepo.create.mockResolvedValue({ id: 11 });
        const created = await service.create({
            tanaman_id: 1, jenis_perawatan_id: 2, interval_hari: 3, tanggal_berikutnya: '2026-06-15'
        }, userA);
        expect(created.id).toBe(11);
        expect(jadwalRepo.create).toHaveBeenCalledWith(expect.objectContaining({
            jam_perawatan: '08:00',
            status: 'aktif',
            catatan: ''
        }));
    });

    test('update, remove, dan tandaiSelesai memverifikasi kepemilikan dan memperbarui tanggal berikutnya', async () => {
        const jadwalMilikA = { id: 11, interval_hari: 3, tanaman: { user_id: 10 } };

        jadwalRepo.findWithOwner.mockResolvedValueOnce(null);
        await expect(service.update(99, {}, userA)).rejects.toMatchObject({ statusCode: 404 });

        jadwalRepo.findWithOwner.mockResolvedValueOnce(jadwalMilikA);
        await expect(service.update(11, {}, userB)).rejects.toMatchObject({ statusCode: 403 });

        jadwalRepo.findWithOwner.mockResolvedValueOnce(jadwalMilikA);
        tanamanRepo.findById.mockResolvedValueOnce({ id: 1, user_id: 10 });
        jenisRepo.findById.mockResolvedValueOnce({ id: 2 });
        jadwalRepo.updateAndReload.mockResolvedValueOnce({ id: 11, status: 'nonaktif' });
        const updated = await service.update(11, {
            tanaman_id: 1, jenis_perawatan_id: 2, interval_hari: 5, tanggal_berikutnya: '2026-06-20', status: 'nonaktif'
        }, userA);
        expect(updated.status).toBe('nonaktif');

        jadwalRepo.findWithOwner.mockResolvedValueOnce(jadwalMilikA);
        jadwalRepo.updateAndReload.mockResolvedValueOnce({ id: 11, tanggal_berikutnya: '2026-06-18' });
        const done = await service.tandaiSelesai(11, userA);
        expect(jadwalRepo.updateAndReload).toHaveBeenLastCalledWith(jadwalMilikA, {
            tanggal_berikutnya: '2026-06-18'
        });
        expect(done.tanggal_berikutnya).toBe('2026-06-18');

        jadwalRepo.findWithOwner.mockResolvedValueOnce(jadwalMilikA);
        await expect(service.remove(11, userB)).rejects.toMatchObject({ statusCode: 403 });

        jadwalRepo.findWithOwner.mockResolvedValueOnce(jadwalMilikA);
        await service.remove(11, userA);
        expect(jadwalRepo.remove).toHaveBeenCalledWith(jadwalMilikA);
    });
});
