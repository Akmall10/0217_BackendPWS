const db = require('../db');
const { todayWIB, adminReadOnly } = require('../utils/helpers');

async function getAll(req, res) {
    try {
        const { tanaman_id, search, kondisi } = req.query;
        const { userId, role } = req.user;

        let query = `
            SELECT j.*, t.nama AS tanaman_nama, t.user_id
            FROM jurnal_pertumbuhan j
            JOIN tanaman t ON j.tanaman_id = t.id
            WHERE 1=1
        `;
        let params = [];
        let paramIndex = 1;

        if (role !== 'admin') {
            query += ` AND t.user_id = $${paramIndex++}`;
            params.push(userId);
        }

        if (tanaman_id) {
            query += ` AND j.tanaman_id = $${paramIndex++}`;
            params.push(tanaman_id);
        }

        if (kondisi) {
            query += ` AND j.kondisi = $${paramIndex++}`;
            params.push(kondisi);
        }

        if (search) {
            query += ` AND j.catatan ILIKE $${paramIndex++}`;
            params.push(`%${search}%`);
        }

        query += ' ORDER BY j.tanggal DESC, j.created_at DESC';

        const result = await db.query(query, params);
        return res.status(200).json({
            success: true,
            message: 'Daftar jurnal pertumbuhan berhasil diambil',
            data: result.rows
        });
    } catch (err) {
        console.error('Get jurnal error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function create(req, res) {
    try {
        console.log('[PlantCareBackend] POST /api/jurnal body:', req.body, 'user:', req.user);
        const { tanaman_id, tanggal, tinggi_cm, jumlah_daun, kondisi, catatan, foto_path } = req.body;
        const { userId, role } = req.user;
        if (role === 'admin') return adminReadOnly(res);

        if (!tanaman_id || !tanggal || !kondisi) {
            console.log('[PlantCareBackend] POST /api/jurnal validation failed: missing required fields');
            return res.status(400).json({ success: false, message: 'Tanaman, tanggal, dan kondisi wajib diisi', data: null });
        }
        if (!['sehat', 'perlu perhatian', 'sakit'].includes(kondisi)) {
            console.log('[PlantCareBackend] POST /api/jurnal validation failed: invalid kondisi', kondisi);
            return res.status(400).json({ success: false, message: 'Kondisi tidak valid', data: null });
        }

        const hasTinggi = tinggi_cm !== undefined && tinggi_cm !== null && tinggi_cm !== '';
        const hasDaun = jumlah_daun !== undefined && jumlah_daun !== null && jumlah_daun !== '';
        if (hasTinggi && Number(tinggi_cm) < 0) {
            return res.status(400).json({ success: false, message: 'Tinggi tanaman tidak boleh negatif', data: null });
        }
        if (hasDaun && Number(jumlah_daun) < 0) {
            return res.status(400).json({ success: false, message: 'Jumlah daun tidak boleh negatif', data: null });
        }

        const tanCheck = await db.query('SELECT * FROM tanaman WHERE id = $1', [tanaman_id]);
        if (tanCheck.rows.length === 0) {
            console.log('[PlantCareBackend] POST /api/jurnal plant not found:', tanaman_id);
            return res.status(404).json({ success: false, message: 'Tanaman tidak ditemukan', data: null });
        }
        const tanaman = tanCheck.rows[0];
        if (tanaman.user_id !== userId) {
            console.log('[PlantCareBackend] POST /api/jurnal permission denied');
            return res.status(403).json({ success: false, message: 'Akses ditolak', data: null });
        }

        const todayStr = todayWIB();
        if (String(tanggal).slice(0, 10) > todayStr) {
            console.log('[PlantCareBackend] POST /api/jurnal date in future:', tanggal, 'today:', todayStr);
            return res.status(400).json({ success: false, message: 'Tanggal jurnal tidak boleh di masa depan', data: null });
        }

        const result = await db.query(
            `INSERT INTO jurnal_pertumbuhan (tanaman_id, tanggal, tinggi_cm, jumlah_daun, kondisi, catatan, foto_path)
             VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
            [
                tanaman_id,
                tanggal,
                hasTinggi ? tinggi_cm : null,
                hasDaun ? jumlah_daun : null,
                kondisi,
                catatan || '',
                foto_path || ''
            ]
        );

        return res.status(201).json({
            success: true,
            message: 'Entri jurnal berhasil ditambahkan',
            data: result.rows[0]
        });
    } catch (err) {
        console.error('Create jurnal error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function update(req, res) {
    try {
        const { id } = req.params;
        const { tanaman_id, tanggal, tinggi_cm, jumlah_daun, kondisi, catatan, foto_path } = req.body;
        const { userId, role } = req.user;
        if (role === 'admin') return adminReadOnly(res);

        const check = await db.query(`
            SELECT j.*, t.user_id FROM jurnal_pertumbuhan j
            JOIN tanaman t ON j.tanaman_id = t.id
            WHERE j.id = $1
        `, [id]);

        if (check.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Entri jurnal tidak ditemukan', data: null });
        }

        const jurnal = check.rows[0];
        if (jurnal.user_id !== userId) {
            return res.status(403).json({ success: false, message: 'Akses ditolak', data: null });
        }

        if (!tanaman_id || !tanggal || !kondisi) {
            return res.status(400).json({ success: false, message: 'Tanaman, tanggal, dan kondisi wajib diisi', data: null });
        }
        if (!['sehat', 'perlu perhatian', 'sakit'].includes(kondisi)) {
            return res.status(400).json({ success: false, message: 'Kondisi tidak valid', data: null });
        }

        const hasTinggi = tinggi_cm !== undefined && tinggi_cm !== null && tinggi_cm !== '';
        const hasDaun = jumlah_daun !== undefined && jumlah_daun !== null && jumlah_daun !== '';
        if (hasTinggi && Number(tinggi_cm) < 0) {
            return res.status(400).json({ success: false, message: 'Tinggi tanaman tidak boleh negatif', data: null });
        }
        if (hasDaun && Number(jumlah_daun) < 0) {
            return res.status(400).json({ success: false, message: 'Jumlah daun tidak boleh negatif', data: null });
        }

        const tanCheck = await db.query('SELECT * FROM tanaman WHERE id = $1', [tanaman_id]);
        if (tanCheck.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Tanaman tidak ditemukan', data: null });
        }
        if (tanCheck.rows[0].user_id !== userId) {
            return res.status(403).json({ success: false, message: 'Akses ditolak', data: null });
        }

        if (String(tanggal).slice(0, 10) > todayWIB()) {
            return res.status(400).json({ success: false, message: 'Tanggal jurnal tidak boleh di masa depan', data: null });
        }

        const nextFotoPath = foto_path !== undefined ? foto_path : jurnal.foto_path;
        const result = await db.query(
            `UPDATE jurnal_pertumbuhan SET tanaman_id = $1, tanggal = $2, tinggi_cm = $3, jumlah_daun = $4, kondisi = $5, catatan = $6, foto_path = $7
             WHERE id = $8 RETURNING *`,
            [
                tanaman_id,
                tanggal,
                hasTinggi ? tinggi_cm : null,
                hasDaun ? jumlah_daun : null,
                kondisi,
                catatan || '',
                nextFotoPath,
                id
            ]
        );

        return res.status(200).json({
            success: true,
            message: 'Entri jurnal berhasil diubah',
            data: result.rows[0]
        });
    } catch (err) {
        console.error('Update jurnal error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function remove(req, res) {
    try {
        const { id } = req.params;
        const { userId, role } = req.user;
        if (role === 'admin') return adminReadOnly(res);

        const check = await db.query(`
            SELECT j.*, t.user_id FROM jurnal_pertumbuhan j
            JOIN tanaman t ON j.tanaman_id = t.id
            WHERE j.id = $1
        `, [id]);

        if (check.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Entri jurnal tidak ditemukan', data: null });
        }

        const jurnal = check.rows[0];
        if (jurnal.user_id !== userId) {
            return res.status(403).json({ success: false, message: 'Akses ditolak', data: null });
        }

        await db.query('DELETE FROM jurnal_pertumbuhan WHERE id = $1', [id]);
        return res.status(200).json({ success: true, message: 'Entri jurnal berhasil dihapus', data: null });
    } catch (err) {
        console.error('Delete jurnal error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

module.exports = {
    getAll,
    create,
    update,
    remove
};
