const db = require('../db');

async function getAll(req, res) {
    try {
        const { search } = req.query;
        let query = 'SELECT * FROM kategori';
        let params = [];

        if (search) {
            query += ' WHERE nama ILIKE $1 OR deskripsi ILIKE $1';
            params.push(`%${search}%`);
        }
        query += ' ORDER BY nama ASC';

        const result = await db.query(query, params);
        return res.status(200).json({
            success: true,
            message: 'Daftar kategori berhasil diambil',
            data: result.rows
        });
    } catch (err) {
        console.error('Get kategori error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function create(req, res) {
    try {
        const { nama, deskripsi, kebutuhan_cahaya } = req.body;
        if (!nama || !kebutuhan_cahaya) {
            return res.status(400).json({ success: false, message: 'Nama dan kebutuhan cahaya wajib diisi', data: null });
        }
        if (nama.length > 50) {
            return res.status(400).json({ success: false, message: 'Nama kategori maksimal 50 karakter', data: null });
        }
        if (!['rendah', 'sedang', 'tinggi'].includes(kebutuhan_cahaya)) {
            return res.status(400).json({ success: false, message: 'Kebutuhan cahaya harus rendah, sedang, atau tinggi', data: null });
        }

        const existing = await db.query('SELECT * FROM kategori WHERE nama = $1', [nama]);
        if (existing.rows.length > 0) {
            return res.status(409).json({ success: false, message: 'Kategori dengan nama tersebut sudah ada', data: null });
        }

        const result = await db.query(
            'INSERT INTO kategori (nama, deskripsi, kebutuhan_cahaya) VALUES ($1, $2, $3) RETURNING *',
            [nama, deskripsi || '', kebutuhan_cahaya]
        );

        return res.status(201).json({
            success: true,
            message: 'Kategori berhasil ditambahkan',
            data: result.rows[0]
        });
    } catch (err) {
        console.error('Create kategori error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function update(req, res) {
    try {
        const { id } = req.params;
        const { nama, deskripsi, kebutuhan_cahaya } = req.body;

        if (!nama || !kebutuhan_cahaya) {
            return res.status(400).json({ success: false, message: 'Nama dan kebutuhan cahaya wajib diisi', data: null });
        }
        if (nama.length > 50) {
            return res.status(400).json({ success: false, message: 'Nama kategori maksimal 50 karakter', data: null });
        }
        if (!['rendah', 'sedang', 'tinggi'].includes(kebutuhan_cahaya)) {
            return res.status(400).json({ success: false, message: 'Kebutuhan cahaya harus rendah, sedang, atau tinggi', data: null });
        }

        const check = await db.query('SELECT * FROM kategori WHERE id = $1', [id]);
        if (check.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Kategori tidak ditemukan', data: null });
        }

        const existingName = await db.query('SELECT * FROM kategori WHERE nama = $1 AND id != $2', [nama, id]);
        if (existingName.rows.length > 0) {
            return res.status(409).json({ success: false, message: 'Nama kategori sudah digunakan kategori lain', data: null });
        }

        const result = await db.query(
            'UPDATE kategori SET nama = $1, deskripsi = $2, kebutuhan_cahaya = $3 WHERE id = $4 RETURNING *',
            [nama, deskripsi || '', kebutuhan_cahaya, id]
        );

        return res.status(200).json({
            success: true,
            message: 'Kategori berhasil diubah',
            data: result.rows[0]
        });
    } catch (err) {
        console.error('Update kategori error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function remove(req, res) {
    try {
        const { id } = req.params;
        const check = await db.query('SELECT * FROM kategori WHERE id = $1', [id]);
        if (check.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Kategori tidak ditemukan', data: null });
        }

        // Cek apakah kategori masih digunakan oleh tanaman (KAT-04)
        const tanamanCheck = await db.query('SELECT * FROM tanaman WHERE kategori_id = $1 LIMIT 1', [id]);
        if (tanamanCheck.rows.length > 0) {
            return res.status(409).json({
                success: false,
                message: 'Kategori tidak dapat dihapus karena masih digunakan oleh data tanaman',
                data: null
            });
        }

        await db.query('DELETE FROM kategori WHERE id = $1', [id]);
        return res.status(200).json({
            success: true,
            message: 'Kategori berhasil dihapus',
            data: null
        });
    } catch (err) {
        console.error('Delete kategori error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

module.exports = {
    getAll,
    create,
    update,
    remove
};
