const rateLimit = require('express-rate-limit');

// Pembatas permintaan per alamat IP. Format respons sama dengan respons API lain.
// Catatan: hitungan disimpan di memori, sehingga berlaku per instance server.
function createLimiter(limit, message, windowMs = 15 * 60 * 1000) {
    return rateLimit({
        windowMs,
        limit,
        standardHeaders: 'draft-7',
        legacyHeaders: false,
        message: { success: false, message, data: null }
    });
}

const apiLimiter = createLimiter(
    Number(process.env.RATE_LIMIT_MAX) || 300,
    'Terlalu banyak permintaan. Coba lagi beberapa menit lagi.'
);

// Lebih ketat untuk login dan register guna menghambat brute force.
const authLimiter = createLimiter(
    Number(process.env.AUTH_RATE_LIMIT_MAX) || 10,
    'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.'
);

module.exports = { createLimiter, apiLimiter, authLimiter };
