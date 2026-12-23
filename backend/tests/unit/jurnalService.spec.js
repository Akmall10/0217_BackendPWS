const { createJurnalService } = require('../../src/services/jurnalService');

describe('Unit Test jurnalService (mock repository)', () => {
    let jurnalRepo;
    let tanamanRepo;
    let service;
    const userA = { userId: 10, role: 'user' };
    const userB = { userId: 20, role: 'user' };
    const admin = { userId: 1, role: 'admin' };

    beforeEach(() => {
        jurnalRepo = {
            findAll: jest.fn(),
            findById: jest.fn(),
            findWithOwner: jest.fn(),
            create: jest.fn(),
            updateAndReload: jest.fn(),
            remove: jest.fn()
        };
        tanamanRepo = { findById: jest.fn() };
        service = createJurnalService({
            jurnalRepo,
            tanamanRepo,
            getTodayWIB: () => '2026-06-15'
        });
    });

    test('getAll meneruskan filter tanaman, kondisi, dan search ke repository', async () => {
        jurnalRepo.findAll.mockResolvedValue([{ id: 1 }]);
        const rows = await service.getAll({ tanaman_id: '5', kondisi: 'sehat', search: 'tunas' }, userA);
        expect(jurnalRepo.findAll).toHaveBeenCalledWith({
            userId: 10,
            role: 'user',
            tanaman_id: '5',
            kondisi: 'sehat',
            search: 'tunas'
        });
        expect(rows).toHaveLength(1);
    });

    test('create memvalidasi field, kondisi, nilai negatif, kepemilikan, tanggal masa depan, dan sukses', async () => {
        await expect(service.create({}, admin)).rejects.toMatchObject({ statusCode: 403 });
        await expect(service.create({ tanaman_id: 1 }, userA)).rejects.toMatchObject({ statusCode: 400 });
        await expect(service.create({ tanaman_id: 1, tanggal: '2026-06-10', kondisi: 'layu' }, userA))
            .rejects.toMatchObject({ statusCode: 400, message: 'Kondisi tidak valid' });
        await expect(service.create({ tanaman_id: 1, tanggal: '2026-06-10', kondisi: 'sehat', tinggi_cm: -1 }, userA))
            .rejects.toMatchObject({ statusCode: 400, message: 'Tinggi tanaman tidak boleh negatif' });
        await expect(service.create({ tanaman_id: 1, tanggal: '2026-06-10', kondisi: 'sehat', jumlah_daun: -2 }, userA))
            .rejects.toMatchObject({ statusCode: 400, message: 'Jumlah daun tidak boleh negatif' });

        tanamanRepo.findById.mockResolvedValueOnce(null);
        await expect(service.create({ tanaman_id: 99, tanggal: '2026-06-10', kondisi: 'sehat' }, userA))
            .rejects.toMatchObject({ statusCode: 404 });

        tanamanRepo.findById.mockResolvedValueOnce({ id: 1, user_id: 20 });
        await expect(service.create({ tanaman_id: 1, tanggal: '2026-06-10', kondisi: 'sehat' }, userA))
            .rejects.toMatchObject({ statusCode: 403 });

        tanamanRepo.findById.mockResolvedValueOnce({ id: 1, user_id: 10 });
        await expect(service.create({ tanaman_id: 1, tanggal: '2026-06-20', kondisi: 'sehat' }, userA))
            .rejects.toMatchObject({ statusCode: 400, message: 'Tanggal jurnal tidak boleh di masa depan' });

        tanamanRepo.findById.mockResolvedValueOnce({ id: 1, user_id: 10 });
        jurnalRepo.create.mockResolvedValue({ id: 3, kondisi: 'sehat' });
        const created = await service.create({
            tanaman_id: 1, tanggal: '2026-06-10', kondisi: 'sehat', tinggi_cm: 25, jumlah_daun: 8
        }, userA);
        expect(created.id).toBe(3);
    });

    test('update mempertahankan foto_path lama jika tidak dikirim, serta remove memeriksa kepemilikan', async () => {
        const jurnalMilikA = { id: 3, foto_path: '/img/lama.jpg', tanaman: { user_id: 10 } };

        jurnalRepo.findWithOwner.mockResolvedValueOnce(null);
        await expect(service.update(99, {}, userA)).rejects.toMatchObject({ statusCode: 404 });

        jurnalRepo.findWithOwner.mockResolvedValueOnce(jurnalMilikA);
        await expect(service.update(3, {}, userB)).rejects.toMatchObject({ statusCode: 403 });

        jurnalRepo.findWithOwner.mockResolvedValueOnce(jurnalMilikA);
        tanamanRepo.findById.mockResolvedValueOnce({ id: 1, user_id: 10 });
        jurnalRepo.updateAndReload.mockResolvedValueOnce({ id: 3, foto_path: '/img/lama.jpg' });
        await service.update(3, { tanaman_id: 1, tanggal: '2026-06-10', kondisi: 'perlu perhatian' }, userA);
        expect(jurnalRepo.updateAndReload).toHaveBeenCalledWith(jurnalMilikA, expect.objectContaining({
            foto_path: '/img/lama.jpg',
            tinggi_cm: null,
            jumlah_daun: null
        }));

        jurnalRepo.findWithOwner.mockResolvedValueOnce(jurnalMilikA);
        await expect(service.remove(3, userB)).rejects.toMatchObject({ statusCode: 403 });

        jurnalRepo.findWithOwner.mockResolvedValueOnce(jurnalMilikA);
        await service.remove(3, userA);
        expect(jurnalRepo.remove).toHaveBeenCalledWith(jurnalMilikA);
    });
});
