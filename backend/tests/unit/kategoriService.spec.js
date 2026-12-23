const { createKategoriService } = require('../../src/services/kategoriService');

function createMockRepo() {
    return {
        findAll: jest.fn(),
        findById: jest.fn(),
        findByName: jest.fn(),
        findByNameExcludingId: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        remove: jest.fn(),
        isUsedByTanaman: jest.fn()
    };
}

describe('Unit Test kategoriService (mock repository)', () => {
    let kategoriRepo;
    let service;

    beforeEach(() => {
        kategoriRepo = createMockRepo();
        service = createKategoriService({ kategoriRepo });
    });

    test('getAll meneruskan parameter search ke repository', async () => {
        kategoriRepo.findAll.mockResolvedValue([{ id: 1, nama: 'Kaktus' }]);
        const rows = await service.getAll('kak');
        expect(kategoriRepo.findAll).toHaveBeenCalledWith('kak');
        expect(rows).toHaveLength(1);
    });

    test('create menolak field wajib kosong, nama > 50 karakter, atau cahaya tidak valid (400)', async () => {
        await expect(service.create({ nama: 'Kaktus' }))
            .rejects.toMatchObject({ statusCode: 400, message: 'Nama dan kebutuhan cahaya wajib diisi' });

        await expect(service.create({ nama: 'a'.repeat(51), kebutuhan_cahaya: 'tinggi' }))
            .rejects.toMatchObject({ statusCode: 400, message: 'Nama kategori maksimal 50 karakter' });

        await expect(service.create({ nama: 'Kaktus', kebutuhan_cahaya: 'gelap' }))
            .rejects.toMatchObject({ statusCode: 400, message: 'Kebutuhan cahaya harus rendah, sedang, atau tinggi' });
    });

    test('create menolak nama ganda (409) dan berhasil membuat kategori baru', async () => {
        kategoriRepo.findByName.mockResolvedValueOnce({ id: 1, nama: 'Kaktus' });
        await expect(service.create({ nama: 'Kaktus', kebutuhan_cahaya: 'tinggi' }))
            .rejects.toMatchObject({ statusCode: 409 });

        kategoriRepo.findByName.mockResolvedValueOnce(null);
        kategoriRepo.create.mockResolvedValue({ id: 2, nama: 'Sukulen', deskripsi: '', kebutuhan_cahaya: 'tinggi' });
        const created = await service.create({ nama: 'Sukulen', kebutuhan_cahaya: 'tinggi' });
        expect(kategoriRepo.create).toHaveBeenCalledWith({
            nama: 'Sukulen',
            deskripsi: '',
            kebutuhan_cahaya: 'tinggi'
        });
        expect(created.id).toBe(2);
    });

    test('update menangani 404, 409 nama dipakai kategori lain, dan sukses', async () => {
        kategoriRepo.findById.mockResolvedValueOnce(null);
        await expect(service.update(99, { nama: 'Baru', kebutuhan_cahaya: 'sedang' }))
            .rejects.toMatchObject({ statusCode: 404 });

        const existing = { id: 2, nama: 'Lama' };
        kategoriRepo.findById.mockResolvedValueOnce(existing);
        kategoriRepo.findByNameExcludingId.mockResolvedValueOnce({ id: 1, nama: 'Bunga' });
        await expect(service.update(2, { nama: 'Bunga', kebutuhan_cahaya: 'sedang' }))
            .rejects.toMatchObject({ statusCode: 409 });

        kategoriRepo.findById.mockResolvedValueOnce(existing);
        kategoriRepo.findByNameExcludingId.mockResolvedValueOnce(null);
        kategoriRepo.update.mockResolvedValue({ id: 2, nama: 'Baru', deskripsi: 'Desc', kebutuhan_cahaya: 'rendah' });
        const updated = await service.update(2, { nama: 'Baru', deskripsi: 'Desc', kebutuhan_cahaya: 'rendah' });
        expect(updated.nama).toBe('Baru');
    });

    test('remove menangani 404, 409 masih dipakai tanaman, dan sukses hapus', async () => {
        kategoriRepo.findById.mockResolvedValueOnce(null);
        await expect(service.remove(99)).rejects.toMatchObject({ statusCode: 404 });

        const existing = { id: 2, nama: 'Kaktus' };
        kategoriRepo.findById.mockResolvedValueOnce(existing);
        kategoriRepo.isUsedByTanaman.mockResolvedValueOnce({ id: 10 });
        await expect(service.remove(2)).rejects.toMatchObject({ statusCode: 409 });

        kategoriRepo.findById.mockResolvedValueOnce(existing);
        kategoriRepo.isUsedByTanaman.mockResolvedValueOnce(null);
        await service.remove(2);
        expect(kategoriRepo.remove).toHaveBeenCalledWith(existing);
    });
});
