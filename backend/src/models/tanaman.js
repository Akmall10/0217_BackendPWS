const dateOnly = require('../utils/dateAttr');

module.exports = (sequelize, DataTypes) => {
    const Tanaman = sequelize.define('Tanaman', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        user_id: { type: DataTypes.INTEGER },
        kategori_id: { type: DataTypes.INTEGER },
        nama: { type: DataTypes.STRING(100), allowNull: false },
        nama_latin: { type: DataTypes.STRING(100) },
        tanggal_tanam: dateOnly(DataTypes, 'tanggal_tanam', { allowNull: false }),
        lokasi: { type: DataTypes.STRING(100) },
        jumlah: { type: DataTypes.INTEGER, allowNull: false, validate: { min: 1 } },
        catatan: { type: DataTypes.TEXT },
        created_at: { type: DataTypes.DATE }
    }, { tableName: 'tanaman' });

    Tanaman.associate = (models) => {
        Tanaman.belongsTo(models.User, { foreignKey: 'user_id', as: 'owner', onDelete: 'CASCADE', constraints: false });
        Tanaman.belongsTo(models.Kategori, { foreignKey: 'kategori_id', as: 'kategori', onDelete: 'RESTRICT', constraints: false });
        Tanaman.hasMany(models.JadwalPerawatan, { foreignKey: 'tanaman_id', as: 'jadwal', onDelete: 'CASCADE', constraints: false });
        Tanaman.hasMany(models.JurnalPertumbuhan, { foreignKey: 'tanaman_id', as: 'jurnal', onDelete: 'CASCADE', constraints: false });
    };
    return Tanaman;
};
