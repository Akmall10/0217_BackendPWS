const { createTanamanService } = require('../../src/services/tanamanService');

function createMockTanamanRepo() {
    return {
        findAll: jest.fn(),
        findDetailById: jest.fn(),
        findById: jest.fn(),
        findJadwalByTanamanId: jest.fn(),
        findJurnalByTanamanId: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        remove: jest.fn()
    };
}

describe('Unit Test tanamanService (mock repository)', () => {
    let tanamanRepo;
    let kategoriRepo;
    let service;
    const userA = { userId: 10, role: 'user' };
    const userB = { userId: 20, role: 'user' };
    const admin = { userId: 1, role: 'admin' };

    beforeEach(() => {
        tanamanRepo = createMockTanamanRepo();
        kategoriRepo = { findById: jest.fn() };
        service = createTanamanService({
            tanamanRepo,
            kategoriRepo,
            getTodayWIB: () => '2026-06-15'
        });
    });

    test('getAll meneruskan filter dan user ke repository', async () => {
        tanamanRepo.findAll.mockResolvedValue([{ id: 1, nama: 'Monstera' }]);
        const rows = await service.getAll({ search: 'mon', kategori_id: '2' }, userA);
        expect(tanamanRepo.findAll).toHaveBeenCalledWith({
            userId: 10,
            role: 'user',
            search: 'mon',
            kategori_id: '2'
        });
        expect(rows).toHaveLength(1);
    });

    test('getById menangani 404, 403 user lain, dan menyertakan jadwal serta jurnal', async () => {
        tanamanRepo.findDetailById.mockResolvedValueOnce(null);
        await expect(service.getById(99, userA)).rejects.toMatchObject({ statusCode: 404 });

        tanamanRepo.findDetailById.mockResolvedValueOnce({ id: 1, user_id: 10, nama: 'Monstera' });
        await expect(service.getById(1, userB)).rejects.toMatchObject({ statusCode: 403 });

        tanamanRepo.findDetailById.mockResolvedValueOnce({ id: 1, user_id: 10, nama: 'Monstera' });
        tanamanRepo.findJadwalByTanamanId.mockResolvedValueOnce([{ id: 5, interval_hari: 3 }]);
        tanamanRepo.findJurnalByTanamanId.mockResolvedValueOnce([{ id: 9, kondisi: 'sehat' }]);

        const detail = await service.getById(1, admin);
        expect(detail.jadwal).toEqual([{ id: 5, interval_hari: 3 }]);
        expect(detail.jurnal).toEqual([{ id: 9, kondisi: 'sehat' }]);
    });

    test('create menolak admin (403), validasi gagal (400), kategori tidak ada (404), dan sukses', async () => {
        await expect(service.create({}, admin)).rejects.toMatchObject({ statusCode: 403 });

        await expect(service.create({ nama: 'Monstera' }, userA)).rejects.toMatchObject({ statusCode: 400 });
        await expect(service.create({
            kategori_id: 1, nama: 'a'.repeat(101), tanggal_tanam: '2026-06-10', jumlah: 1
        }, userA)).rejects.toMatchObject({ statusCode: 400 });
        await expect(service.create({
            kategori_id: 1, nama: 'Monstera', tanggal_tanam: '2026-06-10', jumlah: -1
        }, userA)).rejects.toMatchObject({ statusCode: 400 });
        await expect(service.create({
            kategori_id: 1, nama: 'Monstera', tanggal_tanam: '2026-06-20', jumlah: 1
        }, userA)).rejects.toMatchObject({ statusCode: 400, message: 'Tanggal tanam tidak boleh di masa depan' });

        kategoriRepo.findById.mockResolvedValueOnce(null);
        await expect(service.create({
            kategori_id: 99, nama: 'Monstera', tanggal_tanam: '2026-06-10', jumlah: 1
        }, userA)).rejects.toMatchObject({ statusCode: 404 });

        kategoriRepo.findById.mockResolvedValueOnce({ id: 1 });
        tanamanRepo.create.mockResolvedValue({ id: 5, nama: 'Monstera' });
        const created = await service.create({
            kategori_id: 1, nama: 'Monstera', tanggal_tanam: '2026-06-10', jumlah: 2
        }, userA);
        expect(tanamanRepo.create).toHaveBeenCalledWith({
            user_id: 10,
            kategori_id: 1,
            nama: 'Monstera',
            nama_latin: '',
            tanggal_tanam: '2026-06-10',
            lokasi: '',
            jumlah: 2,
            catatan: ''
        });
        expect(created.id).toBe(5);
    });

    test('update dan remove memverifikasi role admin, 404, kepemilikan 403, dan sukses', async () => {
        await expect(service.update(1, {}, admin)).rejects.toMatchObject({ statusCode: 403 });
        await expect(service.remove(1, admin)).rejects.toMatchObject({ statusCode: 403 });

        tanamanRepo.findById.mockResolvedValueOnce(null);
        await expect(service.update(1, {}, userA)).rejects.toMatchObject({ statusCode: 404 });

        const milikA = { id: 1, user_id: 10, nama: 'Monstera' };
        tanamanRepo.findById.mockResolvedValueOnce(milikA);
        await expect(service.update(1, {}, userB)).rejects.toMatchObject({ statusCode: 403 });

        tanamanRepo.findById.mockResolvedValueOnce(milikA);
        kategoriRepo.findById.mockResolvedValueOnce(null);
        await expect(service.update(1, {
            kategori_id: 99, nama: 'Monstera', tanggal_tanam: '2026-06-10', jumlah: 1
        }, userA)).rejects.toMatchObject({ statusCode: 404 });

        tanamanRepo.findById.mockResolvedValueOnce(milikA);
        kategoriRepo.findById.mockResolvedValueOnce({ id: 1 });
        tanamanRepo.update.mockResolvedValue({ id: 1, nama: 'Monstera Variegata' });
        const updated = await service.update(1, {
            kategori_id: 1, nama: 'Monstera Variegata', tanggal_tanam: '2026-06-10', jumlah: 1
        }, userA);
        expect(updated.nama).toBe('Monstera Variegata');

        tanamanRepo.findById.mockResolvedValueOnce(null);
        await expect(service.remove(99, userA)).rejects.toMatchObject({ statusCode: 404 });

        tanamanRepo.findById.mockResolvedValueOnce(milikA);
        await expect(service.remove(1, userB)).rejects.toMatchObject({ statusCode: 403 });

        tanamanRepo.findById.mockResolvedValueOnce(milikA);
        await service.remove(1, userA);
        expect(tanamanRepo.remove).toHaveBeenCalledWith(milikA);
    });
});
