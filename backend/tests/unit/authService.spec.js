const { createAuthService } = require('../../src/services/authService');
const { AppError } = require('../../src/utils/AppError');

function createMockRepo() {
    return {
        findUserByEmail: jest.fn(),
        findUserById: jest.fn(),
        createUser: jest.fn(),
        createRefreshToken: jest.fn(),
        findActiveRefreshToken: jest.fn(),
        revokeRefreshToken: jest.fn()
    };
}

describe('Unit Test authService (mock repository)', () => {
    let authRepo;
    let hashFn;
    let compareFn;
    let signFn;
    let verifyFn;
    let service;

    beforeEach(() => {
        process.env.JWT_SECRET = 'unit-access-secret';
        process.env.JWT_REFRESH_SECRET = 'unit-refresh-secret';
        authRepo = createMockRepo();
        hashFn = jest.fn().mockResolvedValue('hashed_pw');
        compareFn = jest.fn().mockResolvedValue(true);
        signFn = jest.fn((payload, secret, opts) => (opts.jwtid ? `refresh_${opts.jwtid}` : 'access_token_mock'));
        verifyFn = jest.fn().mockReturnValue({ userId: 7, email: 'budi@test.com', role: 'user' });
        service = createAuthService({ authRepo, hashFn, compareFn, signFn, verifyFn });
    });

    describe('register', () => {
        test('menolak jika ada field wajib yang kosong (400)', async () => {
            await expect(service.register({ nama: 'Budi', email: '' }))
                .rejects.toMatchObject({ statusCode: 400, message: 'Semua field wajib diisi' });
            expect(authRepo.findUserByEmail).not.toHaveBeenCalled();
        });

        test('menolak format email tidak valid (400)', async () => {
            await expect(service.register({ nama: 'Budi', email: 'bukan-email', password: 'password123' }))
                .rejects.toMatchObject({ statusCode: 400, message: 'Format email tidak valid' });
        });

        test('menolak password kurang dari 8 karakter (400)', async () => {
            await expect(service.register({ nama: 'Budi', email: 'budi@test.com', password: '123' }))
                .rejects.toMatchObject({ statusCode: 400, message: 'Password minimal 8 karakter' });
        });

        test('menolak email yang sudah terdaftar (409)', async () => {
            authRepo.findUserByEmail.mockResolvedValue({ id: 1, email: 'budi@test.com' });
            await expect(service.register({ nama: 'Budi', email: 'BUDI@test.com', password: 'password123' }))
                .rejects.toMatchObject({ statusCode: 409, message: 'Email sudah terdaftar' });
            expect(authRepo.findUserByEmail).toHaveBeenCalledWith('budi@test.com');
        });

        test('berhasil registrasi, hash password, simpan refresh token, tanpa membocorkan hash', async () => {
            authRepo.findUserByEmail.mockResolvedValue(null);
            authRepo.createUser.mockResolvedValue({
                id: 7,
                nama: 'Budi',
                email: 'budi@test.com',
                role: 'user',
                password_hash: 'hashed_pw',
                created_at: '2026-01-10T00:00:00.000Z'
            });

            const res = await service.register({ nama: 'Budi', email: '  Budi@Test.com ', password: 'password123' });

            expect(hashFn).toHaveBeenCalledWith('password123');
            expect(authRepo.createUser).toHaveBeenCalledWith({
                nama: 'Budi',
                email: 'budi@test.com',
                password_hash: 'hashed_pw',
                role: 'user'
            });
            expect(authRepo.createRefreshToken).toHaveBeenCalledTimes(1);
            expect(res.user).toEqual({
                id: 7,
                nama: 'Budi',
                email: 'budi@test.com',
                role: 'user',
                created_at: '2026-01-10T00:00:00.000Z'
            });
            expect(res.user.password_hash).toBeUndefined();
            expect(res.accessToken).toBe('access_token_mock');
            expect(res.refreshToken).toMatch(/^refresh_/);
        });
    });

    describe('login', () => {
        test('menolak jika email atau password kosong (400)', async () => {
            await expect(service.login({ email: 'budi@test.com' }))
                .rejects.toMatchObject({ statusCode: 400, message: 'Email dan password wajib diisi' });
        });

        test('menolak format email tidak valid (400)', async () => {
            await expect(service.login({ email: 'salah', password: 'password123' }))
                .rejects.toMatchObject({ statusCode: 400, message: 'Format email tidak valid' });
        });

        test('menolak jika user tidak ditemukan (401)', async () => {
            authRepo.findUserByEmail.mockResolvedValue(null);
            await expect(service.login({ email: 'budi@test.com', password: 'password123' }))
                .rejects.toMatchObject({ statusCode: 401, message: 'Email atau password salah' });
        });

        test('menolak jika password tidak cocok (401)', async () => {
            authRepo.findUserByEmail.mockResolvedValue({ id: 7, email: 'budi@test.com', password_hash: 'hashed' });
            compareFn.mockResolvedValue(false);
            await expect(service.login({ email: 'budi@test.com', password: 'wrongpassword' }))
                .rejects.toMatchObject({ statusCode: 401, message: 'Email atau password salah' });
        });

        test('berhasil login dan menyembunyikan password_hash', async () => {
            authRepo.findUserByEmail.mockResolvedValue({
                id: 7,
                nama: 'Budi',
                email: 'budi@test.com',
                role: 'user',
                password_hash: 'hashed',
                toJSON() {
                    return { id: 7, nama: 'Budi', email: 'budi@test.com', role: 'user', password_hash: 'hashed' };
                }
            });

            const res = await service.login({ email: 'budi@test.com', password: 'password123' });

            expect(authRepo.createRefreshToken).toHaveBeenCalledTimes(1);
            expect(res.user).toEqual({ id: 7, nama: 'Budi', email: 'budi@test.com', role: 'user' });
            expect(res.accessToken).toBe('access_token_mock');
        });
    });

    describe('refreshToken dan logout', () => {
        test('menolak jika refreshToken tidak dikirim (400)', async () => {
            await expect(service.refreshToken({}))
                .rejects.toThrow(AppError);
            await expect(service.refreshToken({}))
                .rejects.toMatchObject({ statusCode: 400, message: 'Refresh token wajib diisi' });
        });

        test('menolak jika refreshToken tidak aktif atau dicabut (403)', async () => {
            authRepo.findActiveRefreshToken.mockResolvedValue(null);
            await expect(service.refreshToken({ refreshToken: 'revoked' }))
                .rejects.toMatchObject({ statusCode: 403, message: 'Refresh token tidak valid atau sudah dicabut' });
        });

        test('menolak jika verifikasi JWT gagal / kedaluwarsa (403)', async () => {
            authRepo.findActiveRefreshToken.mockResolvedValue({ token: 'expired' });
            verifyFn.mockImplementation(() => { throw new Error('jwt expired'); });
            await expect(service.refreshToken({ refreshToken: 'expired' }))
                .rejects.toMatchObject({ statusCode: 403, message: 'Refresh token kedaluwarsa' });
        });

        test('menolak jika user dari token sudah tidak ada (404)', async () => {
            authRepo.findActiveRefreshToken.mockResolvedValue({ token: 'valid' });
            authRepo.findUserById.mockResolvedValue(null);
            await expect(service.refreshToken({ refreshToken: 'valid' }))
                .rejects.toMatchObject({ statusCode: 404, message: 'Pengguna tidak ditemukan' });
        });

        test('berhasil menerbitkan accessToken baru', async () => {
            authRepo.findActiveRefreshToken.mockResolvedValue({ token: 'valid' });
            authRepo.findUserById.mockResolvedValue({ id: 7, nama: 'Budi', email: 'budi@test.com', role: 'user' });

            const res = await service.refreshToken({ refreshToken: 'valid' });
            expect(res).toEqual({ accessToken: 'access_token_mock' });
        });

        test('logout mencabut token jika diberikan, dan aman jika kosong', async () => {
            await service.logout({ refreshToken: 'abc' });
            expect(authRepo.revokeRefreshToken).toHaveBeenCalledWith('abc');

            authRepo.revokeRefreshToken.mockClear();
            await service.logout({});
            expect(authRepo.revokeRefreshToken).not.toHaveBeenCalled();
        });
    });
});
