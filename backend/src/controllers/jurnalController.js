const jurnalService = require('../services/jurnalService');
const { handleControllerError } = require('../utils/AppError');

async function getAll(req, res) {
    try {
        const rows = await jurnalService.getAll(req.query, req.user);
        return res.status(200).json({ success: true, message: 'Daftar jurnal pertumbuhan berhasil diambil', data: rows });
    } catch (err) {
        return handleControllerError(res, err, 'Get jurnal error');
    }
}

async function create(req, res) {
    try {
        const created = await jurnalService.create(req.body, req.user);
        return res.status(201).json({ success: true, message: 'Entri jurnal berhasil ditambahkan', data: created });
    } catch (err) {
        return handleControllerError(res, err, 'Create jurnal error');
    }
}

async function update(req, res) {
    try {
        const updated = await jurnalService.update(req.params.id, req.body, req.user);
        return res.status(200).json({ success: true, message: 'Entri jurnal berhasil diubah', data: updated });
    } catch (err) {
        return handleControllerError(res, err, 'Update jurnal error');
    }
}

async function remove(req, res) {
    try {
        await jurnalService.remove(req.params.id, req.user);
        return res.status(200).json({ success: true, message: 'Entri jurnal berhasil dihapus', data: null });
    } catch (err) {
        return handleControllerError(res, err, 'Delete jurnal error');
    }
}

module.exports = { getAll, create, update, remove };
