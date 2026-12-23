const { where, fn, col } = require('sequelize');
const { User, RefreshToken } = require('../models');

// Lapisan akses data untuk tabel users dan refresh_tokens.
function findUserByEmail(email) {
    return User.findOne({ where: where(fn('LOWER', col('email')), email) });
}

function findUserById(id) {
    return User.findByPk(id, { attributes: ['id', 'nama', 'email', 'role'] });
}

function createUser(data) {
    return User.create(data);
}

function createRefreshToken(data) {
    return RefreshToken.create(data);
}

function findActiveRefreshToken(token) {
    return RefreshToken.findOne({ where: { token, revoked: false } });
}

function revokeRefreshToken(token) {
    return RefreshToken.update({ revoked: true }, { where: { token } });
}

module.exports = {
    findUserByEmail,
    findUserById,
    createUser,
    createRefreshToken,
    findActiveRefreshToken,
    revokeRefreshToken
};
