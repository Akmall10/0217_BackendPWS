const dateOnly = require('../utils/dateAttr');

module.exports = (sequelize, DataTypes) => {
    const JadwalPerawatan = sequelize.define('JadwalPerawatan', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        tanaman_id: { type: DataTypes.INTEGER },
        jenis_perawatan_id: { type: DataTypes.INTEGER },
        interval_hari: { type: DataTypes.INTEGER, allowNull: false, validate: { min: 1 } },
        tanggal_berikutnya: dateOnly(DataTypes, 'tanggal_berikutnya', { allowNull: false }),
        jam_perawatan: { type: DataTypes.STRING(10) },
        status: { type: DataTypes.STRING(10), defaultValue: 'aktif', validate: { isIn: [['aktif', 'nonaktif']] } },
        catatan: { type: DataTypes.TEXT }
    }, { tableName: 'jadwal_perawatan' });

    JadwalPerawatan.associate = (models) => {
        JadwalPerawatan.belongsTo(models.Tanaman, { foreignKey: 'tanaman_id', as: 'tanaman', onDelete: 'CASCADE', constraints: false });
        JadwalPerawatan.belongsTo(models.JenisPerawatan, { foreignKey: 'jenis_perawatan_id', as: 'jenisPerawatan', onDelete: 'RESTRICT', constraints: false });
    };
    return JadwalPerawatan;
};
