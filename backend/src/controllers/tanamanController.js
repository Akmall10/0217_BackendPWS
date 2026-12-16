const db = require('../db');
const { todayWIB, adminReadOnly } = require('../utils/helpers');

async function getAll(req, res) {
    try {
        const { search, kategori_id } = req.query;
        const { userId, role } = req.user;

        let query = `
            SELECT t.*, k.nama AS kategori_nama, u.nama AS owner_nama
            FROM tanaman t
            JOIN kategori k ON t.kategori_id = k.id
            JOIN users u ON t.user_id = u.id
            WHERE 1=1
        `;
        let params = [];
        let paramIndex = 1;

        if (role !== 'admin') {
            query += ` AND t.user_id = $${paramIndex++}`;
            params.push(userId);
        }

        if (search) {
            query += ` AND (t.nama ILIKE $${paramIndex} OR t.nama_latin ILIKE $${paramIndex})`;
            params.push(`%${search}%`);
            paramIndex++;
        }

        if (kategori_id) {
            query += ` AND t.kategori_id = $${paramIndex++}`;
            params.push(kategori_id);
        }

        query += ' ORDER BY t.created_at DESC';

        const result = await db.query(query, params);
        return res.status(200).json({
            success: true,
            message: 'Daftar tanaman berhasil diambil',
            data: result.rows
        });
    } catch (err) {
        console.error('Get tanaman error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function getById(req, res) {
    try {
        const { id } = req.params;
        const { userId, role } = req.user;

        const query = `
            SELECT t.*, k.nama AS kategori_nama, k.kebutuhan_cahaya, u.nama AS owner_nama
            FROM tanaman t
            JOIN kategori k ON t.kategori_id = k.id
            JOIN users u ON t.user_id = u.id
            WHERE t.id = $1
        `;
        const result = await db.query(query, [id]);
        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Tanaman tidak ditemukan', data: null });
        }

        const tanaman = result.rows[0];
        if (role !== 'admin' && tanaman.user_id !== userId) {
            return res.status(403).json({ success: false, message: 'Akses ditolak. Anda tidak memiliki izin atas tanaman ini.', data: null });
        }

        // Ambil jadwal perawatan dan jurnal pertumbuhan terkait (TAN-03)
        const jadwalRes = await db.query(`
            SELECT j.*, jp.nama AS jenis_perawatan_nama, jp.satuan
            FROM jadwal_perawatan j
            JOIN jenis_perawatan jp ON j.jenis_perawatan_id = jp.id
            WHERE j.tanaman_id = $1
            ORDER BY j.tanggal_berikutnya ASC
        `, [id]);

        const jurnalRes = await db.query(`
            SELECT * FROM jurnal_pertumbuhan
            WHERE tanaman_id = $1
            ORDER BY tanggal DESC
        `, [id]);

        tanaman.jadwal = jadwalRes.rows;
        tanaman.jurnal = jurnalRes.rows;

        return res.status(200).json({
            success: true,
            message: 'Detail tanaman berhasil diambil',
            data: tanaman
        });
    } catch (err) {
        console.error('Get tanaman by id error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function create(req, res) {
    try {
        console.log('[PlantCareBackend] POST /api/tanaman body:', req.body, 'user:', req.user);
        const { kategori_id, nama, nama_latin, tanggal_tanam, lokasi, jumlah, catatan } = req.body;
        const { userId, role } = req.user;
        if (role === 'admin') return adminReadOnly(res);

        if (!kategori_id || !nama || !tanggal_tanam || !jumlah) {
            console.log('[PlantCareBackend] POST /api/tanaman validation failed: missing required fields');
            return res.status(400).json({ success: false, message: 'Kategori, nama, tanggal tanam, dan jumlah wajib diisi', data: null });
        }
        if (nama.length > 100) {
            return res.status(400).json({ success: false, message: 'Nama tanaman maksimal 100 karakter', data: null });
        }
        if (Number(jumlah) < 1) {
            return res.status(400).json({ success: false, message: 'Jumlah tanaman minimal 1', data: null });
        }

        // Validasi tanggal tanam tidak boleh di masa depan (WIB, UTC+7)
        if (String(tanggal_tanam).slice(0, 10) > todayWIB()) {
            return res.status(400).json({ success: false, message: 'Tanggal tanam tidak boleh di masa depan', data: null });
        }

        const catCheck = await db.query('SELECT * FROM kategori WHERE id = $1', [kategori_id]);
        if (catCheck.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Kategori tidak ditemukan', data: null });
        }

        const result = await db.query(
            `INSERT INTO tanaman (user_id, kategori_id, nama, nama_latin, tanggal_tanam, lokasi, jumlah, catatan)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
            [userId, kategori_id, nama, nama_latin || '', tanggal_tanam, lokasi || '', jumlah, catatan || '']
        );

        return res.status(201).json({
            success: true,
            message: 'Tanaman berhasil ditambahkan',
            data: result.rows[0]
        });
    } catch (err) {
        console.error('Create tanaman error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function update(req, res) {
    try {
        const { id } = req.params;
        const { kategori_id, nama, nama_latin, tanggal_tanam, lokasi, jumlah, catatan } = req.body;
        const { userId, role } = req.user;
        if (role === 'admin') return adminReadOnly(res);

        const check = await db.query('SELECT * FROM tanaman WHERE id = $1', [id]);
        if (check.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Tanaman tidak ditemukan', data: null });
        }

        const tanaman = check.rows[0];
        if (tanaman.user_id !== userId) {
            return res.status(403).json({ success: false, message: 'Akses ditolak. Anda tidak memiliki izin mengubah tanaman ini.', data: null });
        }

        if (!kategori_id || !nama || !tanggal_tanam || !jumlah) {
            return res.status(400).json({ success: false, message: 'Kategori, nama, tanggal tanam, dan jumlah wajib diisi', data: null });
        }
        if (nama.length > 100) {
            return res.status(400).json({ success: false, message: 'Nama tanaman maksimal 100 karakter', data: null });
        }
        if (Number(jumlah) < 1) {
            return res.status(400).json({ success: false, message: 'Jumlah tanaman minimal 1', data: null });
        }
        if (String(tanggal_tanam).slice(0, 10) > todayWIB()) {
            return res.status(400).json({ success: false, message: 'Tanggal tanam tidak boleh di masa depan', data: null });
        }

        const catCheck = await db.query('SELECT * FROM kategori WHERE id = $1', [kategori_id]);
        if (catCheck.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Kategori tidak ditemukan', data: null });
        }

        const result = await db.query(
            `UPDATE tanaman SET kategori_id = $1, nama = $2, nama_latin = $3, tanggal_tanam = $4, lokasi = $5, jumlah = $6, catatan = $7
             WHERE id = $8 RETURNING *`,
            [kategori_id, nama, nama_latin || '', tanggal_tanam, lokasi || '', jumlah, catatan || '', id]
        );

        return res.status(200).json({
            success: true,
            message: 'Tanaman berhasil diubah',
            data: result.rows[0]
        });
    } catch (err) {
        console.error('Update tanaman error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function remove(req, res) {
    try {
        const { id } = req.params;
        const { userId, role } = req.user;
        if (role === 'admin') return adminReadOnly(res);

        const check = await db.query('SELECT * FROM tanaman WHERE id = $1', [id]);
        if (check.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Tanaman tidak ditemukan', data: null });
        }

        const tanaman = check.rows[0];
        if (tanaman.user_id !== userId) {
            return res.status(403).json({ success: false, message: 'Akses ditolak. Anda tidak memiliki izin menghapus tanaman ini.', data: null });
        }

        await db.query('DELETE FROM tanaman WHERE id = $1', [id]);
        return res.status(200).json({
            success: true,
            message: 'Tanaman dan data terkait berhasil dihapus',
            data: null
        });
    } catch (err) {
        console.error('Delete tanaman error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

module.exports = {
    getAll,
    getById,
    create,
    update,
    remove
};
