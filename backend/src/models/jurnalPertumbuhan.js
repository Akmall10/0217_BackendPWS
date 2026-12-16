const dateOnly = require('../utils/dateAttr');

module.exports = (sequelize, DataTypes) => {
    const JurnalPertumbuhan = sequelize.define('JurnalPertumbuhan', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        tanaman_id: { type: DataTypes.INTEGER },
        tanggal: dateOnly(DataTypes, 'tanggal', { allowNull: false }),
        tinggi_cm: { type: DataTypes.DECIMAL(6, 1), validate: { min: 0 } },
        jumlah_daun: { type: DataTypes.INTEGER, validate: { min: 0 } },
        kondisi: { type: DataTypes.STRING(20), allowNull: false, validate: { isIn: [['sehat', 'perlu perhatian', 'sakit']] } },
        catatan: { type: DataTypes.TEXT },
        foto_path: { type: DataTypes.STRING(255) },
        created_at: { type: DataTypes.DATE }
    }, { tableName: 'jurnal_pertumbuhan' });

    JurnalPertumbuhan.associate = (models) => {
        JurnalPertumbuhan.belongsTo(models.Tanaman, { foreignKey: 'tanaman_id', as: 'tanaman', onDelete: 'CASCADE', constraints: false });
    };
    return JurnalPertumbuhan;
};
