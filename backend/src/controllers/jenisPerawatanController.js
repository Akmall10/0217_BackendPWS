const jenisPerawatanService = require('../services/jenisPerawatanService');
const { handleControllerError } = require('../utils/AppError');

async function getAll(req, res) {
    try {
        const rows = await jenisPerawatanService.getAll(req.query.search);
        return res.status(200).json({ success: true, message: 'Daftar jenis perawatan berhasil diambil', data: rows });
    } catch (err) {
        return handleControllerError(res, err, 'Get jenis perawatan error');
    }
}

async function create(req, res) {
    try {
        const created = await jenisPerawatanService.create(req.body);
        return res.status(201).json({ success: true, message: 'Jenis perawatan berhasil ditambahkan', data: created });
    } catch (err) {
        return handleControllerError(res, err, 'Create jenis perawatan error');
    }
}

async function update(req, res) {
    try {
        const updated = await jenisPerawatanService.update(req.params.id, req.body);
        return res.status(200).json({ success: true, message: 'Jenis perawatan berhasil diubah', data: updated });
    } catch (err) {
        return handleControllerError(res, err, 'Update jenis perawatan error');
    }
}

async function remove(req, res) {
    try {
        await jenisPerawatanService.remove(req.params.id);
        return res.status(200).json({ success: true, message: 'Jenis perawatan berhasil dihapus', data: null });
    } catch (err) {
        return handleControllerError(res, err, 'Delete jenis perawatan error');
    }
}

module.exports = { getAll, create, update, remove };
