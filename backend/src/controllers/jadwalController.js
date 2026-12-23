const jadwalService = require('../services/jadwalService');
const { handleControllerError } = require('../utils/AppError');

async function getAll(req, res) {
    try {
        const rows = await jadwalService.getAll(req.query, req.user);
        return res.status(200).json({ success: true, message: 'Daftar jadwal perawatan berhasil diambil', data: rows });
    } catch (err) {
        return handleControllerError(res, err, 'Get jadwal error');
    }
}

async function create(req, res) {
    try {
        const created = await jadwalService.create(req.body, req.user);
        return res.status(201).json({ success: true, message: 'Jadwal perawatan berhasil ditambahkan', data: created });
    } catch (err) {
        return handleControllerError(res, err, 'Create jadwal error');
    }
}

async function update(req, res) {
    try {
        const updated = await jadwalService.update(req.params.id, req.body, req.user);
        return res.status(200).json({ success: true, message: 'Jadwal berhasil diubah', data: updated });
    } catch (err) {
        return handleControllerError(res, err, 'Update jadwal error');
    }
}

async function remove(req, res) {
    try {
        await jadwalService.remove(req.params.id, req.user);
        return res.status(200).json({ success: true, message: 'Jadwal berhasil dihapus', data: null });
    } catch (err) {
        return handleControllerError(res, err, 'Delete jadwal error');
    }
}

async function tandaiSelesai(req, res) {
    try {
        const updated = await jadwalService.tandaiSelesai(req.params.id, req.user);
        return res.status(200).json({
            success: true,
            message: 'Jadwal ditandai selesai dan tanggal berikutnya diperbarui',
            data: updated
        });
    } catch (err) {
        return handleControllerError(res, err, 'Tandai selesai error');
    }
}

module.exports = { getAll, create, update, remove, tandaiSelesai };
