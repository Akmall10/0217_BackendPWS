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

let admin, userA, userB, kategoriId, jenisId, tanamanId;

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

describe('RBAC dan token', () => {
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
    test('admin bisa membuat kategori, nama ganda 409', async () => {
        const body = { nama: 'Kaktus', kebutuhan_cahaya: 'tinggi' };
        expect((await request(app).post('/api/kategori').set(auth(admin)).send(body)).status).toBe(201);
        expect((await request(app).post('/api/kategori').set(auth(admin)).send(body)).status).toBe(409);
    });
});

describe('Tanaman, jadwal, jurnal', () => {
    test('validasi tanaman 400', async () => {
        const res = await request(app).post('/api/tanaman').set(auth(userA.accessToken)).send({});
        expect(res.status).toBe(400);
    });
    test('pemilik membuat tanaman', async () => {
        const res = await request(app).post('/api/tanaman').set(auth(userA.accessToken))
            .send({ kategori_id: kategoriId, nama: 'Monstera', tanggal_tanam: '2026-01-10', jumlah: 1 });
        expect(res.status).toBe(201);
        tanamanId = res.body.data.id;
    });
    test('user lain tidak bisa melihat atau menghapus', async () => {
        const url = `/api/tanaman/${tanamanId}`;
        expect((await request(app).get(url).set(auth(userB.accessToken))).status).toBe(403);
        expect((await request(app).delete(url).set(auth(userB.accessToken))).status).toBe(403);
    });
    test('jadwal dibuat lalu ditandai selesai', async () => {
        const created = await request(app).post('/api/jadwal').set(auth(userA.accessToken))
            .send({ tanaman_id: tanamanId, jenis_perawatan_id: jenisId, interval_hari: 3, tanggal_berikutnya: '2026-01-10' });
        expect(created.status).toBe(201);
        const done = await request(app).patch(`/api/jadwal/${created.body.data.id}/selesai`).set(auth(userA.accessToken));
        expect(done.status).toBe(200);
        expect(done.body.data.tanggal_berikutnya).not.toBe('2026-01-10');
    });
    test('jurnal dengan tanggal masa depan ditolak', async () => {
        const res = await request(app).post('/api/jurnal').set(auth(userA.accessToken))
            .send({ tanaman_id: tanamanId, tanggal: '2999-01-01', kondisi: 'sehat' });
        expect(res.status).toBe(400);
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
