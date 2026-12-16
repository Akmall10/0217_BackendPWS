module.exports = (sequelize, DataTypes) => {
    const JenisPerawatan = sequelize.define('JenisPerawatan', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        nama: { type: DataTypes.STRING(50), allowNull: false, unique: true },
        satuan: { type: DataTypes.STRING(20) },
        deskripsi: { type: DataTypes.TEXT }
    }, { tableName: 'jenis_perawatan' });

    JenisPerawatan.associate = (models) => {
        JenisPerawatan.hasMany(models.JadwalPerawatan, { foreignKey: 'jenis_perawatan_id', as: 'jadwal', onDelete: 'RESTRICT', constraints: false });
    };
    return JenisPerawatan;
};
