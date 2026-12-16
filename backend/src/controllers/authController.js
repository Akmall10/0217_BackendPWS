const db = require('../db');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const ACCESS_TOKEN_EXPIRY = '15m';
const REFRESH_TOKEN_EXPIRY = '7d';

// Format email valid: ada satu "@", domain, dan titik pada domain. Domain bebas (tidak dibatasi).
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function generateTokens(user) {
    const accessToken = jwt.sign(
        { userId: user.id, email: user.email, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: ACCESS_TOKEN_EXPIRY }
    );
    const refreshToken = jwt.sign(
        { userId: user.id, email: user.email, role: user.role },
        process.env.JWT_REFRESH_SECRET,
        { expiresIn: REFRESH_TOKEN_EXPIRY }
    );
    return { accessToken, refreshToken };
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

        const existing = await db.query('SELECT * FROM users WHERE LOWER(email) = $1', [email]);
        if (existing.rows.length > 0) {
            return res.status(409).json({ success: false, message: 'Email sudah terdaftar', data: null });
        }

        const password_hash = await bcrypt.hash(password, 10);
        const result = await db.query(
            'INSERT INTO users (nama, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id, nama, email, role, created_at',
            [nama, email, password_hash, 'user']
        );

        const newUser = result.rows[0];
        const tokens = generateTokens(newUser);

        // Simpan refresh token
        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
        await db.query(
            'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)',
            [newUser.id, tokens.refreshToken, expiresAt]
        );

        return res.status(201).json({
            success: true,
            message: 'Registrasi berhasil',
            data: {
                user: newUser,
                accessToken: tokens.accessToken,
                refreshToken: tokens.refreshToken
            }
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

        const result = await db.query('SELECT * FROM users WHERE LOWER(email) = $1', [email]);
        if (result.rows.length === 0) {
            return res.status(401).json({ success: false, message: 'Email atau password salah', data: null });
        }

        const user = result.rows[0];
        const match = await bcrypt.compare(password, user.password_hash);
        if (!match) {
            return res.status(401).json({ success: false, message: 'Email atau password salah', data: null });
        }

        const tokens = generateTokens(user);
        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
        await db.query(
            'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)',
            [user.id, tokens.refreshToken, expiresAt]
        );

        const { password_hash, ...userWithoutPassword } = user;

        return res.status(200).json({
            success: true,
            message: 'Login berhasil',
            data: {
                user: userWithoutPassword,
                accessToken: tokens.accessToken,
                refreshToken: tokens.refreshToken
            }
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

        const tokenRecord = await db.query('SELECT * FROM refresh_tokens WHERE token = $1 AND revoked = FALSE', [refreshToken]);
        if (tokenRecord.rows.length === 0) {
            return res.status(403).json({ success: false, message: 'Refresh token tidak valid atau sudah dicabut', data: null });
        }

        jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET, async (err, decoded) => {
            if (err) {
                return res.status(403).json({ success: false, message: 'Refresh token kedaluwarsa', data: null });
            }

            const userRes = await db.query('SELECT id, nama, email, role FROM users WHERE id = $1', [decoded.userId]);
            if (userRes.rows.length === 0) {
                return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan', data: null });
            }

            const user = userRes.rows[0];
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
            await db.query('UPDATE refresh_tokens SET revoked = TRUE WHERE token = $1', [refreshToken]);
        }
        return res.status(200).json({ success: true, message: 'Logout berhasil', data: null });
    } catch (err) {
        console.error('Logout error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

module.exports = {
    register,
    login,
    refreshToken,
    logout
};
