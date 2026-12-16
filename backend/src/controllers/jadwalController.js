const db = require('../db');
const { addDaysFromTodayWIB, adminReadOnly } = require('../utils/helpers');

async function getAll(req, res) {
    try {
        const { search, status } = req.query;
        const { userId, role } = req.user;

        let query = `
            SELECT j.*, t.nama AS tanaman_nama, t.user_id, jp.nama AS jenis_perawatan_nama, jp.satuan
            FROM jadwal_perawatan j
            JOIN tanaman t ON j.tanaman_id = t.id
            JOIN jenis_perawatan jp ON j.jenis_perawatan_id = jp.id
            WHERE 1=1
        `;
        let params = [];
        let paramIndex = 1;

        if (role !== 'admin') {
            query += ` AND t.user_id = $${paramIndex++}`;
            params.push(userId);
        }

        if (status) {
            query += ` AND j.status = $${paramIndex++}`;
            params.push(status);
        }

        if (search) {
            query += ` AND (t.nama ILIKE $${paramIndex} OR jp.nama ILIKE $${paramIndex})`;
            params.push(`%${search}%`);
            paramIndex++;
        }

        query += ' ORDER BY j.tanggal_berikutnya ASC';

        const result = await db.query(query, params);
        return res.status(200).json({
            success: true,
            message: 'Daftar jadwal perawatan berhasil diambil',
            data: result.rows
        });
    } catch (err) {
        console.error('Get jadwal error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function create(req, res) {
    try {
        const { tanaman_id, jenis_perawatan_id, interval_hari, tanggal_berikutnya, jam_perawatan, status, catatan } = req.body;
        const { userId, role } = req.user;
        if (role === 'admin') return adminReadOnly(res);

        if (!tanaman_id || !jenis_perawatan_id || !interval_hari || !tanggal_berikutnya) {
            return res.status(400).json({ success: false, message: 'Tanaman, jenis perawatan, interval, dan tanggal berikutnya wajib diisi', data: null });
        }
        if (Number(interval_hari) < 1) {
            return res.status(400).json({ success: false, message: 'Interval hari minimal 1', data: null });
        }
        if (status && !['aktif', 'nonaktif'].includes(status)) {
            return res.status(400).json({ success: false, message: 'Status jadwal harus aktif atau nonaktif', data: null });
        }

        // Validasi kepemilikan tanaman
        const tanCheck = await db.query('SELECT * FROM tanaman WHERE id = $1', [tanaman_id]);
        if (tanCheck.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Tanaman tidak ditemukan', data: null });
        }
        const tanaman = tanCheck.rows[0];
        if (tanaman.user_id !== userId) {
            return res.status(403).json({ success: false, message: 'Akses ditolak. Tanaman bukan milik Anda.', data: null });
        }

        // Validasi jenis perawatan tersedia
        const jpCheck = await db.query('SELECT * FROM jenis_perawatan WHERE id = $1', [jenis_perawatan_id]);
        if (jpCheck.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Jenis perawatan tidak ditemukan', data: null });
        }

        const result = await db.query(
            `INSERT INTO jadwal_perawatan (tanaman_id, jenis_perawatan_id, interval_hari, tanggal_berikutnya, jam_perawatan, status, catatan)
             VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
            [tanaman_id, jenis_perawatan_id, interval_hari, tanggal_berikutnya, jam_perawatan || '08:00', status || 'aktif', catatan || '']
        );

        return res.status(201).json({
            success: true,
            message: 'Jadwal perawatan berhasil ditambahkan',
            data: result.rows[0]
        });
    } catch (err) {
        console.error('Create jadwal error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function update(req, res) {
    try {
        const { id } = req.params;
        const { tanaman_id, jenis_perawatan_id, interval_hari, tanggal_berikutnya, jam_perawatan, status, catatan } = req.body;
        const { userId, role } = req.user;
        if (role === 'admin') return adminReadOnly(res);

        const check = await db.query(`
            SELECT j.*, t.user_id FROM jadwal_perawatan j
            JOIN tanaman t ON j.tanaman_id = t.id
            WHERE j.id = $1
        `, [id]);

        if (check.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Jadwal tidak ditemukan', data: null });
        }

        const jadwal = check.rows[0];
        if (jadwal.user_id !== userId) {
            return res.status(403).json({ success: false, message: 'Akses ditolak', data: null });
        }

        if (!tanaman_id || !jenis_perawatan_id || !interval_hari || !tanggal_berikutnya) {
            return res.status(400).json({ success: false, message: 'Semua field wajib diisi', data: null });
        }
        if (Number(interval_hari) < 1) {
            return res.status(400).json({ success: false, message: 'Interval hari minimal 1', data: null });
        }
        if (status && !['aktif', 'nonaktif'].includes(status)) {
            return res.status(400).json({ success: false, message: 'Status jadwal harus aktif atau nonaktif', data: null });
        }

        const tanCheck = await db.query('SELECT * FROM tanaman WHERE id = $1', [tanaman_id]);
        if (tanCheck.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Tanaman tidak ditemukan', data: null });
        }
        if (tanCheck.rows[0].user_id !== userId) {
            return res.status(403).json({ success: false, message: 'Akses ditolak. Tanaman bukan milik Anda.', data: null });
        }

        const jpCheck = await db.query('SELECT * FROM jenis_perawatan WHERE id = $1', [jenis_perawatan_id]);
        if (jpCheck.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Jenis perawatan tidak ditemukan', data: null });
        }

        const result = await db.query(
            `UPDATE jadwal_perawatan SET tanaman_id = $1, jenis_perawatan_id = $2, interval_hari = $3, tanggal_berikutnya = $4, jam_perawatan = $5, status = $6, catatan = $7
             WHERE id = $8 RETURNING *`,
            [tanaman_id, jenis_perawatan_id, interval_hari, tanggal_berikutnya, jam_perawatan || '08:00', status || 'aktif', catatan || '', id]
        );

        return res.status(200).json({
            success: true,
            message: 'Jadwal berhasil diubah',
            data: result.rows[0]
        });
    } catch (err) {
        console.error('Update jadwal error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function remove(req, res) {
    try {
        const { id } = req.params;
        const { userId, role } = req.user;
        if (role === 'admin') return adminReadOnly(res);

        const check = await db.query(`
            SELECT j.*, t.user_id FROM jadwal_perawatan j
            JOIN tanaman t ON j.tanaman_id = t.id
            WHERE j.id = $1
        `, [id]);

        if (check.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Jadwal tidak ditemukan', data: null });
        }

        const jadwal = check.rows[0];
        if (jadwal.user_id !== userId) {
            return res.status(403).json({ success: false, message: 'Akses ditolak', data: null });
        }

        await db.query('DELETE FROM jadwal_perawatan WHERE id = $1', [id]);
        return res.status(200).json({ success: true, message: 'Jadwal berhasil dihapus', data: null });
    } catch (err) {
        console.error('Delete jadwal error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

async function tandaiSelesai(req, res) {
    try {
        const { id } = req.params;
        const { userId, role } = req.user;
        if (role === 'admin') return adminReadOnly(res);

        const check = await db.query(`
            SELECT j.*, t.user_id FROM jadwal_perawatan j
            JOIN tanaman t ON j.tanaman_id = t.id
            WHERE j.id = $1
        `, [id]);

        if (check.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Jadwal tidak ditemukan', data: null });
        }

        const jadwal = check.rows[0];
        if (jadwal.user_id !== userId) {
            return res.status(403).json({ success: false, message: 'Akses ditolak', data: null });
        }

        // Hitung ulang tanggal berikutnya: hari ini (WIB) + interval_hari (JDW-04)
        const nextDateStr = addDaysFromTodayWIB(jadwal.interval_hari);

        const result = await db.query(
            'UPDATE jadwal_perawatan SET tanggal_berikutnya = $1 WHERE id = $2 RETURNING *',
            [nextDateStr, id]
        );

        return res.status(200).json({
            success: true,
            message: 'Jadwal ditandai selesai dan tanggal berikutnya diperbarui',
            data: result.rows[0]
        });
    } catch (err) {
        console.error('Tandai selesai error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error', data: null });
    }
}

module.exports = {
    getAll,
    create,
    update,
    remove,
    tandaiSelesai
};
