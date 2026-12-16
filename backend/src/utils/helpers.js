// Tanggal hari ini menurut WIB (UTC+7) dalam format YYYY-MM-DD.
function todayWIB() {
    return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

// Menghitung tanggal berikutnya dari hari ini (WIB) ditambah jumlah hari interval.
function addDaysFromTodayWIB(intervalHari) {
    const next = new Date(todayWIB() + 'T00:00:00Z');
    next.setUTCDate(next.getUTCDate() + Number(intervalHari));
    return next.toISOString().slice(0, 10);
}

// Admin hanya boleh melihat data (SRS TAN-02, ROL-03, ROL-04); operasi tambah, ubah, hapus ditolak.
function adminReadOnly(res) {
    return res.status(403).json({
        success: false,
        message: 'Admin hanya dapat melihat data ini',
        data: null
    });
}

module.exports = {
    todayWIB,
    addDaysFromTodayWIB,
    adminReadOnly
};
