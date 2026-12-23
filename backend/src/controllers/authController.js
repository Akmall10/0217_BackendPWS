const authService = require('../services/authService');
const { handleControllerError } = require('../utils/AppError');

async function register(req, res) {
    try {
        const data = await authService.register(req.body);
        return res.status(201).json({ success: true, message: 'Registrasi berhasil', data });
    } catch (err) {
        return handleControllerError(res, err, 'Register error');
    }
}

async function login(req, res) {
    try {
        const data = await authService.login(req.body);
        return res.status(200).json({ success: true, message: 'Login berhasil', data });
    } catch (err) {
        return handleControllerError(res, err, 'Login error');
    }
}

async function refreshToken(req, res) {
    try {
        const data = await authService.refreshToken(req.body);
        return res.status(200).json({ success: true, message: 'Token berhasil diperbarui', data });
    } catch (err) {
        return handleControllerError(res, err, 'Refresh token error');
    }
}

async function logout(req, res) {
    try {
        await authService.logout(req.body);
        return res.status(200).json({ success: true, message: 'Logout berhasil', data: null });
    } catch (err) {
        return handleControllerError(res, err, 'Logout error');
    }
}

module.exports = { register, login, refreshToken, logout };
