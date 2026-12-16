module.exports = (sequelize, DataTypes) => {
    const Kategori = sequelize.define('Kategori', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        nama: { type: DataTypes.STRING(50), allowNull: false, unique: true },
        deskripsi: { type: DataTypes.TEXT },
        kebutuhan_cahaya: { type: DataTypes.STRING(10), allowNull: false, validate: { isIn: [['rendah', 'sedang', 'tinggi']] } }
    }, { tableName: 'kategori' });

    Kategori.associate = (models) => {
        Kategori.hasMany(models.Tanaman, { foreignKey: 'kategori_id', as: 'tanaman', onDelete: 'RESTRICT', constraints: false });
    };
    return Kategori;
};
