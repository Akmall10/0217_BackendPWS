const crypto = require('crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { Op, where, fn, col } = require('sequelize');
const { User, RefreshToken } = require('../models');

const ACCESS_TOKEN_EXPIRY = '15m';
const REFRESH_TOKEN_EXPIRY = '7d';
const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

// Format email valid: ada satu "@", domain, dan titik pada domain. Domain bebas (tidak dibatasi).
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function generateTokens(user) {
    const payload = { userId: user.id, email: user.email, role: user.role };
    const accessToken = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: ACCESS_TOKEN_EXPIRY });
    // jwtid membuat setiap refresh token unik, sehingga dua login dalam detik yang sama
    // tidak lagi menabrak constraint UNIQUE pada refresh_tokens.token.
    const refreshToken = jwt.sign(payload, process.env.JWT_REFRESH_SECRET, {
        expiresIn: REFRESH_TOKEN_EXPIRY,
        jwtid: crypto.randomUUID()
    });
    return { accessToken, refreshToken };
}

function findByEmail(email) {
    return User.findOne({ where: where(fn('LOWER', col('email')), email) });
}

async function register(req, res) {
    try {
        const { nama, password } = req.body;
        const email = String(req.body.email || '').trim().toLowerCase();
        if (!nama || !email || !password) {
            return res.status(400).json({ success: false, message: 'Semua field wajib diisi', data: null });
        }
        if (!EMAIL_REGEX.test(email)) {
            return res.status(400).json({ success: false, message: 'Format email tidak valid', data: null });
        }
        if (password.length < 8) {
            return res.status(400).json({ success: false, message: 'Password minimal 8 karakter', data: null });
        }

        const existing = await findByEmail(email);
        if (existing) {
            return res.status(409).json({ success: false, message: 'Email sudah terdaftar', data: null });
        }

        const password_hash = await bcrypt.hash(password, 10);
        const created = await User.create({ nama, email, password_hash, role: 'user' });
        const newUser = {
            id: created.id,
            nama: created.nama,
            email: created.email,
            role: created.role,
            created_at: created.created_at
        };

        const tokens = generateTokens(newUser);
        await RefreshToken.create({
            user_id: newUser.id,
            token: tokens.refreshToken,
            expires_at: new Date(Date.now() + REFRESH_TOKEN_TTL_MS)
        });

        return res.status(201).json({
            success: true,
            message: 'Registrasi berhasil',
            data: { user: newUser, accessToken: tokens.accessToken, refreshToken: tokens.refreshToken }
        });
    } catch (err) {
        console.error('Register error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function login(req, res) {
    try {
        const { password } = req.body;
        const email = String(req.body.email || '').trim().toLowerCase();
        if (!email || !password) {
            return res.status(400).json({ success: false, message: 'Email dan password wajib diisi', data: null });
        }
        if (!EMAIL_REGEX.test(email)) {
            return res.status(400).json({ success: false, message: 'Format email tidak valid', data: null });
        }

        const user = await findByEmail(email);
        if (!user) {
            return res.status(401).json({ success: false, message: 'Email atau password salah', data: null });
        }

        const match = await bcrypt.compare(password, user.password_hash);
        if (!match) {
            return res.status(401).json({ success: false, message: 'Email atau password salah', data: null });
        }

        const tokens = generateTokens(user);
        await RefreshToken.create({
            user_id: user.id,
            token: tokens.refreshToken,
            expires_at: new Date(Date.now() + REFRESH_TOKEN_TTL_MS)
        });

        const { password_hash, ...userWithoutPassword } = user.toJSON();

        return res.status(200).json({
            success: true,
            message: 'Login berhasil',
            data: { user: userWithoutPassword, accessToken: tokens.accessToken, refreshToken: tokens.refreshToken }
        });
    } catch (err) {
        console.error('Login error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function refreshToken(req, res) {
    try {
        const { refreshToken } = req.body;
        if (!refreshToken) {
            return res.status(400).json({ success: false, message: 'Refresh token wajib diisi', data: null });
        }

        const tokenRecord = await RefreshToken.findOne({ where: { token: refreshToken, revoked: false } });
        if (!tokenRecord) {
            return res.status(403).json({ success: false, message: 'Refresh token tidak valid atau sudah dicabut', data: null });
        }

        let decoded;
        try {
            decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
        } catch (err) {
            return res.status(403).json({ success: false, message: 'Refresh token kedaluwarsa', data: null });
        }

        const user = await User.findByPk(decoded.userId, { attributes: ['id', 'nama', 'email', 'role'] });
        if (!user) {
            return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan', data: null });
        }

        const newAccessToken = jwt.sign(
            { userId: user.id, email: user.email, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: ACCESS_TOKEN_EXPIRY }
        );

        return res.status(200).json({
            success: true,
            message: 'Token berhasil diperbarui',
            data: { accessToken: newAccessToken }
        });
    } catch (err) {
        console.error('Refresh token error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function logout(req, res) {
    try {
        const { refreshToken } = req.body;
        if (refreshToken) {
            await RefreshToken.update({ revoked: true }, { where: { token: refreshToken } });
        }
        return res.status(200).json({ success: true, message: 'Logout berhasil', data: null });
    } catch (err) {
        console.error('Logout error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

module.exports = { register, login, refreshToken, logout };
