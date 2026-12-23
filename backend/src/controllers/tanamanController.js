const tanamanService = require('../services/tanamanService');
const { handleControllerError } = require('../utils/AppError');

async function getAll(req, res) {
    try {
        const rows = await tanamanService.getAll(req.query, req.user);
        return res.status(200).json({ success: true, message: 'Daftar tanaman berhasil diambil', data: rows });
    } catch (err) {
        return handleControllerError(res, err, 'Get tanaman error');
    }
}

async function getById(req, res) {
    try {
        const tanaman = await tanamanService.getById(req.params.id, req.user);
        return res.status(200).json({ success: true, message: 'Detail tanaman berhasil diambil', data: tanaman });
    } catch (err) {
        return handleControllerError(res, err, 'Get tanaman by id error');
    }
}

async function create(req, res) {
    try {
        const created = await tanamanService.create(req.body, req.user);
        return res.status(201).json({ success: true, message: 'Tanaman berhasil ditambahkan', data: created });
    } catch (err) {
        return handleControllerError(res, err, 'Create tanaman error');
    }
}

async function update(req, res) {
    try {
        const updated = await tanamanService.update(req.params.id, req.body, req.user);
        return res.status(200).json({ success: true, message: 'Tanaman berhasil diubah', data: updated });
    } catch (err) {
        return handleControllerError(res, err, 'Update tanaman error');
    }
}

async function remove(req, res) {
    try {
        await tanamanService.remove(req.params.id, req.user);
        return res.status(200).json({ success: true, message: 'Tanaman dan data terkait berhasil dihapus', data: null });
    } catch (err) {
        return handleControllerError(res, err, 'Delete tanaman error');
    }
}

module.exports = { getAll, getById, create, update, remove };
