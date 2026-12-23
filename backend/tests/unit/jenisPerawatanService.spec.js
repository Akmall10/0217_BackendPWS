const { createJenisPerawatanService } = require('../../src/services/jenisPerawatanService');

function createMockRepo() {
    return {
        findAll: jest.fn(),
        findById: jest.fn(),
        findByName: jest.fn(),
        findByNameExcludingId: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        remove: jest.fn(),
        isUsedByJadwal: jest.fn()
    };
}

describe('Unit Test jenisPerawatanService (mock repository)', () => {
    let jenisRepo;
    let service;

    beforeEach(() => {
        jenisRepo = createMockRepo();
        service = createJenisPerawatanService({ jenisRepo });
    });

    test('getAll meneruskan query search ke repository', async () => {
        jenisRepo.findAll.mockResolvedValue([{ id: 1, nama: 'Menyiram' }]);
        const rows = await service.getAll('siram');
        expect(jenisRepo.findAll).toHaveBeenCalledWith('siram');
        expect(rows).toHaveLength(1);
    });

    test('create memvalidasi nama wajib, batas 50 karakter, duplikasi 409, dan sukses', async () => {
        await expect(service.create({})).rejects.toMatchObject({ statusCode: 400 });
        await expect(service.create({ nama: 'x'.repeat(51) })).rejects.toMatchObject({ statusCode: 400 });

        jenisRepo.findByName.mockResolvedValueOnce({ id: 1, nama: 'Menyiram' });
        await expect(service.create({ nama: 'Menyiram' })).rejects.toMatchObject({ statusCode: 409 });

        jenisRepo.findByName.mockResolvedValueOnce(null);
        jenisRepo.create.mockResolvedValue({ id: 5, nama: 'Menyemprot', satuan: 'ml', deskripsi: '' });
        const created = await service.create({ nama: 'Menyemprot', satuan: 'ml' });
        expect(jenisRepo.create).toHaveBeenCalledWith({ nama: 'Menyemprot', satuan: 'ml', deskripsi: '' });
        expect(created.id).toBe(5);
    });

    test('update menangani 404, 409 nama ganda, dan sukses ubah', async () => {
        jenisRepo.findById.mockResolvedValueOnce(null);
        await expect(service.update(99, { nama: 'Baru' })).rejects.toMatchObject({ statusCode: 404 });

        const existing = { id: 5, nama: 'Menyemprot' };
        jenisRepo.findById.mockResolvedValueOnce(existing);
        jenisRepo.findByNameExcludingId.mockResolvedValueOnce({ id: 1, nama: 'Menyiram' });
        await expect(service.update(5, { nama: 'Menyiram' })).rejects.toMatchObject({ statusCode: 409 });

        jenisRepo.findById.mockResolvedValueOnce(existing);
        jenisRepo.findByNameExcludingId.mockResolvedValueOnce(null);
        jenisRepo.update.mockResolvedValue({ id: 5, nama: 'Misting', satuan: 'semprot', deskripsi: 'Halus' });
        const updated = await service.update(5, { nama: 'Misting', satuan: 'semprot', deskripsi: 'Halus' });
        expect(updated.nama).toBe('Misting');
    });

    test('remove menangani 404, 409 masih dipakai jadwal, dan sukses hapus', async () => {
        jenisRepo.findById.mockResolvedValueOnce(null);
        await expect(service.remove(99)).rejects.toMatchObject({ statusCode: 404 });

        const existing = { id: 5, nama: 'Misting' };
        jenisRepo.findById.mockResolvedValueOnce(existing);
        jenisRepo.isUsedByJadwal.mockResolvedValueOnce({ id: 3 });
        await expect(service.remove(5)).rejects.toMatchObject({ statusCode: 409 });

        jenisRepo.findById.mockResolvedValueOnce(existing);
        jenisRepo.isUsedByJadwal.mockResolvedValueOnce(null);
        await service.remove(5);
        expect(jenisRepo.remove).toHaveBeenCalledWith(existing);
    });
});
