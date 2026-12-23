const crypto = require('crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const authRepository = require('../repositories/authRepository');
const { AppError } = require('../utils/AppError');

const ACCESS_TOKEN_EXPIRY = '15m';
const REFRESH_TOKEN_EXPIRY = '7d';
const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

// Format email valid: ada satu "@", domain, dan titik pada domain. Domain bebas (tidak dibatasi).
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function createAuthService({
    authRepo = authRepository,
    hashFn = (plain) => bcrypt.hash(plain, 10),
    compareFn = (plain, hashed) => bcrypt.compare(plain, hashed),
    signFn = (payload, secret, opts) => jwt.sign(payload, secret, opts),
    verifyFn = (token, secret) => jwt.verify(token, secret)
} = {}) {
    function generateTokens(user) {
        const payload = { userId: user.id, email: user.email, role: user.role };
        const accessToken = signFn(payload, process.env.JWT_SECRET, { expiresIn: ACCESS_TOKEN_EXPIRY });
        // jwtid membuat setiap refresh token unik, sehingga dua login dalam detik yang sama
        // tidak menabrak constraint UNIQUE pada refresh_tokens.token.
        const refreshToken = signFn(payload, process.env.JWT_REFRESH_SECRET, {
            expiresIn: REFRESH_TOKEN_EXPIRY,
            jwtid: crypto.randomUUID()
        });
        return { accessToken, refreshToken };
    }

    async function register(body = {}) {
        const { nama, password } = body;
        const email = String(body.email || '').trim().toLowerCase();
        if (!nama || !email || !password) {
            throw new AppError(400, 'Semua field wajib diisi');
        }
        if (!EMAIL_REGEX.test(email)) {
            throw new AppError(400, 'Format email tidak valid');
        }
        if (password.length < 8) {
            throw new AppError(400, 'Password minimal 8 karakter');
        }

        const existing = await authRepo.findUserByEmail(email);
        if (existing) {
            throw new AppError(409, 'Email sudah terdaftar');
        }

        const password_hash = await hashFn(password);
        const created = await authRepo.createUser({ nama, email, password_hash, role: 'user' });
        const newUser = {
            id: created.id,
            nama: created.nama,
            email: created.email,
            role: created.role,
            created_at: created.created_at
        };

        const tokens = generateTokens(newUser);
        await authRepo.createRefreshToken({
            user_id: newUser.id,
            token: tokens.refreshToken,
            expires_at: new Date(Date.now() + REFRESH_TOKEN_TTL_MS)
        });

        return { user: newUser, accessToken: tokens.accessToken, refreshToken: tokens.refreshToken };
    }

    async function login(body = {}) {
        const { password } = body;
        const email = String(body.email || '').trim().toLowerCase();
        if (!email || !password) {
            throw new AppError(400, 'Email dan password wajib diisi');
        }
        if (!EMAIL_REGEX.test(email)) {
            throw new AppError(400, 'Format email tidak valid');
        }

        const user = await authRepo.findUserByEmail(email);
        if (!user) {
            throw new AppError(401, 'Email atau password salah');
        }

        const match = await compareFn(password, user.password_hash);
        if (!match) {
            throw new AppError(401, 'Email atau password salah');
        }

        const tokens = generateTokens(user);
        await authRepo.createRefreshToken({
            user_id: user.id,
            token: tokens.refreshToken,
            expires_at: new Date(Date.now() + REFRESH_TOKEN_TTL_MS)
        });

        const plainUser = typeof user.toJSON === 'function' ? user.toJSON() : { ...user };
        const { password_hash, ...userWithoutPassword } = plainUser;

        return { user: userWithoutPassword, accessToken: tokens.accessToken, refreshToken: tokens.refreshToken };
    }

    async function refreshToken(body = {}) {
        const { refreshToken: token } = body;
        if (!token) {
            throw new AppError(400, 'Refresh token wajib diisi');
        }

        const tokenRecord = await authRepo.findActiveRefreshToken(token);
        if (!tokenRecord) {
            throw new AppError(403, 'Refresh token tidak valid atau sudah dicabut');
        }

        let decoded;
        try {
            decoded = verifyFn(token, process.env.JWT_REFRESH_SECRET);
        } catch (err) {
            throw new AppError(403, 'Refresh token kedaluwarsa');
        }

        const user = await authRepo.findUserById(decoded.userId);
        if (!user) {
            throw new AppError(404, 'Pengguna tidak ditemukan');
        }

        const newAccessToken = signFn(
            { userId: user.id, email: user.email, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: ACCESS_TOKEN_EXPIRY }
        );

        return { accessToken: newAccessToken };
    }

    async function logout(body = {}) {
        const { refreshToken: token } = body;
        if (token) {
            await authRepo.revokeRefreshToken(token);
        }
        return null;
    }

    return { register, login, refreshToken, logout };
}

const defaultService = createAuthService();

module.exports = {
    createAuthService,
    ...defaultService
};
