const db = require('../db');

async function getAll(req, res) {
    try {
        const { search } = req.query;
        let query = 'SELECT * FROM jenis_perawatan';
        let params = [];

        if (search) {
            query += ' WHERE nama ILIKE $1 OR deskripsi ILIKE $1';
            params.push(`%${search}%`);
        }
        query += ' ORDER BY nama ASC';

        const result = await db.query(query, params);
        return res.status(200).json({
            success: true,
            message: 'Daftar jenis perawatan berhasil diambil',
            data: result.rows
        });
    } catch (err) {
        console.error('Get jenis perawatan error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function create(req, res) {
    try {
        const { nama, satuan, deskripsi } = req.body;
        if (!nama) {
            return res.status(400).json({ success: false, message: 'Nama jenis perawatan wajib diisi', data: null });
        }
        if (nama.length > 50) {
            return res.status(400).json({ success: false, message: 'Nama jenis perawatan maksimal 50 karakter', data: null });
        }

        const existing = await db.query('SELECT * FROM jenis_perawatan WHERE nama = $1', [nama]);
        if (existing.rows.length > 0) {
            return res.status(409).json({ success: false, message: 'Jenis perawatan dengan nama tersebut sudah ada', data: null });
        }

        const result = await db.query(
            'INSERT INTO jenis_perawatan (nama, satuan, deskripsi) VALUES ($1, $2, $3) RETURNING *',
            [nama, satuan || '', deskripsi || '']
        );

        return res.status(201).json({
            success: true,
            message: 'Jenis perawatan berhasil ditambahkan',
            data: result.rows[0]
        });
    } catch (err) {
        console.error('Create jenis perawatan error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function update(req, res) {
    try {
        const { id } = req.params;
        const { nama, satuan, deskripsi } = req.body;

        if (!nama) {
            return res.status(400).json({ success: false, message: 'Nama jenis perawatan wajib diisi', data: null });
        }
        if (nama.length > 50) {
            return res.status(400).json({ success: false, message: 'Nama jenis perawatan maksimal 50 karakter', data: null });
        }

        const check = await db.query('SELECT * FROM jenis_perawatan WHERE id = $1', [id]);
        if (check.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Jenis perawatan tidak ditemukan', data: null });
        }

        const existingName = await db.query('SELECT * FROM jenis_perawatan WHERE nama = $1 AND id != $2', [nama, id]);
        if (existingName.rows.length > 0) {
            return res.status(409).json({ success: false, message: 'Nama jenis perawatan sudah digunakan jenis lain', data: null });
        }

        const result = await db.query(
            'UPDATE jenis_perawatan SET nama = $1, satuan = $2, deskripsi = $3 WHERE id = $4 RETURNING *',
            [nama, satuan || '', deskripsi || '', id]
        );

        return res.status(200).json({
            success: true,
            message: 'Jenis perawatan berhasil diubah',
            data: result.rows[0]
        });
    } catch (err) {
        console.error('Update jenis perawatan error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function remove(req, res) {
    try {
        const { id } = req.params;
        const check = await db.query('SELECT * FROM jenis_perawatan WHERE id = $1', [id]);
        if (check.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Jenis perawatan tidak ditemukan', data: null });
        }

        // Cek apakah masih dipakai pada jadwal_perawatan (JNS-04)
        const jadwalCheck = await db.query('SELECT * FROM jadwal_perawatan WHERE jenis_perawatan_id = $1 LIMIT 1', [id]);
        if (jadwalCheck.rows.length > 0) {
            return res.status(409).json({
                success: false,
                message: 'Jenis perawatan tidak dapat dihapus karena masih digunakan oleh jadwal perawatan',
                data: null
            });
        }

        await db.query('DELETE FROM jenis_perawatan WHERE id = $1', [id]);
        return res.status(200).json({
            success: true,
            message: 'Jenis perawatan berhasil dihapus',
            data: null
        });
    } catch (err) {
        console.error('Delete jenis perawatan error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

module.exports = {
    getAll,
    create,
    update,
    remove
};
