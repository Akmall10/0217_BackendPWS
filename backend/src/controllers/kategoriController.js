const kategoriService = require('../services/kategoriService');
const { handleControllerError } = require('../utils/AppError');

async function getAll(req, res) {
    try {
        const rows = await kategoriService.getAll(req.query.search);
        return res.status(200).json({ success: true, message: 'Daftar kategori berhasil diambil', data: rows });
    } catch (err) {
        return handleControllerError(res, err, 'Get kategori error');
    }
}

async function create(req, res) {
    try {
        const created = await kategoriService.create(req.body);
        return res.status(201).json({ success: true, message: 'Kategori berhasil ditambahkan', data: created });
    } catch (err) {
        return handleControllerError(res, err, 'Create kategori error');
    }
}

async function update(req, res) {
    try {
        const updated = await kategoriService.update(req.params.id, req.body);
        return res.status(200).json({ success: true, message: 'Kategori berhasil diubah', data: updated });
    } catch (err) {
        return handleControllerError(res, err, 'Update kategori error');
    }
}

async function remove(req, res) {
    try {
        await kategoriService.remove(req.params.id);
        return res.status(200).json({ success: true, message: 'Kategori berhasil dihapus', data: null });
    } catch (err) {
        return handleControllerError(res, err, 'Delete kategori error');
    }
}

module.exports = { getAll, create, update, remove };
