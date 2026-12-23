// Integration test: Express + Sequelize + PostgreSQL asli.
require('dotenv').config();

const dbUrl = process.env.TEST_DATABASE_URL;
// Pengaman: test menghapus isi database, jadi hanya boleh ke database test.
if (!dbUrl || !new URL(dbUrl).pathname.includes('test')) {
    throw new Error('Set TEST_DATABASE_URL ke database yang namanya mengandung "test"');
}
Object.assign(process.env, {
    DATABASE_URL: dbUrl,
    NODE_ENV: 'test',
    JWT_SECRET: 'test-access',
    JWT_REFRESH_SECRET: 'test-refresh',
    ADMIN_EMAIL: 'admin@plantcare.com',
    ADMIN_PASSWORD: 'admin123',
    AUTH_RATE_LIMIT_MAX: '1000',
    RATE_LIMIT_MAX: '1000'
});

const request = require('supertest');
const app = require('../../server');
const { sequelize } = require('../../src/models');

const auth = (token) => ({ Authorization: `Bearer ${token}` });
const register = (email) =>
    request(app).post('/api/auth/register').send({ nama: 'Uji', email, password: 'password123' });

let admin, userA, userB, kategoriId, jenisId, tanamanId, jadwalId, jurnalId;

beforeAll(async () => {
    jest.spyOn(console, 'log').mockImplementation(() => {});
    await sequelize.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    await request(app).get('/api/kategori'); // memicu pembuatan skema dan seed
    const login = await request(app).post('/api/auth/login')
        .send({ email: 'admin@plantcare.com', password: 'admin123' });
    admin = login.body.data.accessToken;
    userA = (await register('a@test.com')).body.data;
    userB = (await register('b@test.com')).body.data;
    kategoriId = (await request(app).get('/api/kategori').set(auth(admin))).body.data[0].id;
    jenisId = (await request(app).get('/api/jenis-perawatan').set(auth(admin))).body.data[0].id;
});

afterAll(() => sequelize.close());

describe('Sistem dan 404', () => {
    test('root dan health check mengembalikan 200', async () => {
        expect((await request(app).get('/')).status).toBe(200);
        expect((await request(app).get('/api/health')).status).toBe(200);
    });
    test('endpoint tidak dikenal mengembalikan 404 JSON seragam', async () => {
        const res = await request(app).get('/tidak-ada');
        expect(res.status).toBe(404);
        expect(res.body.success).toBe(false);
    });
});

describe('Autentikasi', () => {
    test('register tidak membocorkan hash password', () => {
        expect(userA.user.role).toBe('user');
        expect(userA.user.password_hash).toBeUndefined();
    });
    test('email ganda ditolak 409', async () => {
        expect((await register('A@test.com')).status).toBe(409);
    });
    test('password salah ditolak 401', async () => {
        const res = await request(app).post('/api/auth/login').send({ email: 'a@test.com', password: 'salahsekali' });
        expect(res.status).toBe(401);
    });
    test('refresh token tidak berlaku setelah logout', async () => {
        const { refreshToken } = userB;
        expect((await request(app).post('/api/auth/refresh').send({ refreshToken })).status).toBe(200);
        await request(app).post('/api/auth/logout').send({ refreshToken });
        expect((await request(app).post('/api/auth/refresh').send({ refreshToken })).status).toBe(403);
    });
});

describe('RBAC, Kategori, dan Jenis Perawatan', () => {
    test('tanpa token 401', async () => {
        expect((await request(app).get('/api/tanaman')).status).toBe(401);
    });
    test('token rusak 401', async () => {
        expect((await request(app).get('/api/tanaman').set(auth('abc'))).status).toBe(401);
    });
    test('user biasa tidak bisa membuat kategori', async () => {
        const res = await request(app).post('/api/kategori').set(auth(userA.accessToken))
            .send({ nama: 'Kaktus', kebutuhan_cahaya: 'tinggi' });
        expect(res.status).toBe(403);
    });
    test('admin CRUD + search kategori, nama ganda 409', async () => {
        const body = { nama: 'Kaktus', deskripsi: 'Gurun', kebutuhan_cahaya: 'tinggi' };
        const created = await request(app).post('/api/kategori').set(auth(admin)).send(body);
        expect(created.status).toBe(201);
        expect((await request(app).post('/api/kategori').set(auth(admin)).send(body)).status).toBe(409);

        const id = created.body.data.id;
        const found = await request(app).get('/api/kategori?search=kak').set(auth(userA.accessToken));
        expect(found.status).toBe(200);
        expect(found.body.data.some((k) => k.id === id)).toBe(true);

        const updated = await request(app).put(`/api/kategori/${id}`).set(auth(admin))
            .send({ nama: 'Kaktus Hias', deskripsi: 'Gurun kering', kebutuhan_cahaya: 'tinggi' });
        expect(updated.status).toBe(200);
        expect(updated.body.data.nama).toBe('Kaktus Hias');

        const deleted = await request(app).delete(`/api/kategori/${id}`).set(auth(admin));
        expect(deleted.status).toBe(200);
    });
    test('admin CRUD + search jenis perawatan', async () => {
        const created = await request(app).post('/api/jenis-perawatan').set(auth(admin))
            .send({ nama: 'Misting', satuan: 'semprot', deskripsi: 'Kelembaban daun' });
        expect(created.status).toBe(201);
        const id = created.body.data.id;

        const searched = await request(app).get('/api/jenis-perawatan?search=mist').set(auth(userA.accessToken));
        expect(searched.status).toBe(200);
        expect(searched.body.data.some((j) => j.id === id)).toBe(true);

        const updated = await request(app).put(`/api/jenis-perawatan/${id}`).set(auth(admin))
            .send({ nama: 'Misting Daun', satuan: 'semprot', deskripsi: 'Halus' });
        expect(updated.status).toBe(200);

        const deleted = await request(app).delete(`/api/jenis-perawatan/${id}`).set(auth(admin));
        expect(deleted.status).toBe(200);
    });
});

describe('Tanaman, jadwal, dan jurnal', () => {
    test('validasi tanaman 400 dan admin mode baca saja 403', async () => {
        expect((await request(app).post('/api/tanaman').set(auth(userA.accessToken)).send({})).status).toBe(400);
        expect((await request(app).post('/api/tanaman').set(auth(admin))
            .send({ kategori_id: kategoriId, nama: 'Admin Plant', tanggal_tanam: '2026-01-10', jumlah: 1 })).status).toBe(403);
    });
    test('pemilik CRUD, search, dan filter tanaman serta proteksi kategori 409', async () => {
        const res = await request(app).post('/api/tanaman').set(auth(userA.accessToken))
            .send({ kategori_id: kategoriId, nama: 'Monstera', nama_latin: 'Monstera deliciosa', tanggal_tanam: '2026-01-10', jumlah: 1 });
        expect(res.status).toBe(201);
        tanamanId = res.body.data.id;

        // Kategori yang masih dipakai tanaman tidak boleh dihapus (KAT-04)
        expect((await request(app).delete(`/api/kategori/${kategoriId}`).set(auth(admin))).status).toBe(409);

        const list = await request(app).get(`/api/tanaman?search=mon&kategori_id=${kategoriId}`).set(auth(userA.accessToken));
        expect(list.status).toBe(200);
        expect(list.body.data.some((t) => t.id === tanamanId)).toBe(true);

        const updated = await request(app).put(`/api/tanaman/${tanamanId}`).set(auth(userA.accessToken))
            .send({ kategori_id: kategoriId, nama: 'Monstera Thai', tanggal_tanam: '2026-01-10', jumlah: 2 });
        expect(updated.status).toBe(200);
        expect(updated.body.data.nama).toBe('Monstera Thai');
    });
    test('user lain tidak bisa melihat, mengubah, atau menghapus tanaman', async () => {
        const url = `/api/tanaman/${tanamanId}`;
        expect((await request(app).get(url).set(auth(userB.accessToken))).status).toBe(403);
        expect((await request(app).put(url).set(auth(userB.accessToken))
            .send({ kategori_id: kategoriId, nama: 'X', tanggal_tanam: '2026-01-10', jumlah: 1 })).status).toBe(403);
        expect((await request(app).delete(url).set(auth(userB.accessToken))).status).toBe(403);
    });
    test('jadwal CRUD, filter, tandai selesai, dan proteksi jenis perawatan 409', async () => {
        const created = await request(app).post('/api/jadwal').set(auth(userA.accessToken))
            .send({ tanaman_id: tanamanId, jenis_perawatan_id: jenisId, interval_hari: 3, tanggal_berikutnya: '2026-01-10' });
        expect(created.status).toBe(201);
        jadwalId = created.body.data.id;

        // Jenis perawatan yang dipakai jadwal tidak boleh dihapus (JNS-04)
        expect((await request(app).delete(`/api/jenis-perawatan/${jenisId}`).set(auth(admin))).status).toBe(409);

        const list = await request(app).get('/api/jadwal?status=aktif&search=mon').set(auth(userA.accessToken));
        expect(list.status).toBe(200);
        expect(list.body.data.some((j) => j.id === jadwalId)).toBe(true);

        const updated = await request(app).put(`/api/jadwal/${jadwalId}`).set(auth(userA.accessToken))
            .send({ tanaman_id: tanamanId, jenis_perawatan_id: jenisId, interval_hari: 5, tanggal_berikutnya: '2026-01-10', status: 'aktif' });
        expect(updated.status).toBe(200);
        expect(updated.body.data.interval_hari).toBe(5);

        const done = await request(app).patch(`/api/jadwal/${jadwalId}/selesai`).set(auth(userA.accessToken));
        expect(done.status).toBe(200);
        expect(done.body.data.tanggal_berikutnya).not.toBe('2026-01-10');
    });
    test('jurnal CRUD, filter, tanggal masa depan ditolak, dan mempertahankan foto_path', async () => {
        const future = await request(app).post('/api/jurnal').set(auth(userA.accessToken))
            .send({ tanaman_id: tanamanId, tanggal: '2999-01-01', kondisi: 'sehat' });
        expect(future.status).toBe(400);

        const created = await request(app).post('/api/jurnal').set(auth(userA.accessToken))
            .send({ tanaman_id: tanamanId, tanggal: '2026-01-12', tinggi_cm: 20, jumlah_daun: 5, kondisi: 'sehat', catatan: 'Tunas baru', foto_path: '/foto/a.jpg' });
        expect(created.status).toBe(201);
        jurnalId = created.body.data.id;

        const list = await request(app).get(`/api/jurnal?tanaman_id=${tanamanId}&kondisi=sehat&search=tunas`).set(auth(userA.accessToken));
        expect(list.status).toBe(200);
        expect(list.body.data.some((j) => j.id === jurnalId)).toBe(true);

        const updated = await request(app).put(`/api/jurnal/${jurnalId}`).set(auth(userA.accessToken))
            .send({ tanaman_id: tanamanId, tanggal: '2026-01-12', tinggi_cm: 22, jumlah_daun: 6, kondisi: 'perlu perhatian', catatan: 'Daun agak menguning' });
        expect(updated.status).toBe(200);
        expect(updated.body.data.foto_path).toBe('/foto/a.jpg');
    });
    test('detail tanaman memuat jadwal dan jurnal, lalu hapus tanaman cascade', async () => {
        const detail = await request(app).get(`/api/tanaman/${tanamanId}`).set(auth(userA.accessToken));
        expect(detail.status).toBe(200);
        expect(detail.body.data.jadwal.length).toBeGreaterThanOrEqual(1);
        expect(detail.body.data.jurnal.length).toBeGreaterThanOrEqual(1);

        expect((await request(app).delete(`/api/jurnal/${jurnalId}`).set(auth(userA.accessToken))).status).toBe(200);
        expect((await request(app).delete(`/api/jadwal/${jadwalId}`).set(auth(userA.accessToken))).status).toBe(200);
        expect((await request(app).delete(`/api/tanaman/${tanamanId}`).set(auth(userA.accessToken))).status).toBe(200);
    });
});

describe('Rate limiting', () => {
    test('permintaan melewati batas mendapat 429', async () => {
        const express = require('express');
        const { createLimiter } = require('../../src/middleware/rateLimit');
        const mini = express().use(createLimiter(2, 'Batas tercapai'), (req, res) => res.sendStatus(200));
        await request(mini).get('/');
        await request(mini).get('/');
        const res = await request(mini).get('/');
        expect(res.status).toBe(429);
        expect(res.body.success).toBe(false);
    });
});
