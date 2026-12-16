const jwt = require('jsonwebtoken');

function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({
            success: false,
            message: 'Access token tidak ditemukan',
            data: null
        });
    }

    jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
        if (err) {
            return res.status(401).json({
                success: false,
                message: 'Access token kedaluwarsa atau tidak valid',
                data: null
            });
        }
        req.user = user; // { userId, email, role }
        next();
    });
}

function requireAdmin(req, res, next) {
    authenticateToken(req, res, () => {
        if (req.user && req.user.role === 'admin') {
            next();
        } else {
            return res.status(403).json({
                success: false,
                message: 'Akses ditolak. Memerlukan hak akses admin.',
                data: null
            });
        }
    });
}

module.exports = {
    authenticateToken,
    requireAdmin
};
