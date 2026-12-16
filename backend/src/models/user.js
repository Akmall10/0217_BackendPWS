module.exports = (sequelize, DataTypes) => {
    const User = sequelize.define('User', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        nama: { type: DataTypes.STRING(100), allowNull: false },
        email: { type: DataTypes.STRING(100), allowNull: false, unique: true },
        password_hash: { type: DataTypes.STRING(255), allowNull: false },
        role: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'user', validate: { isIn: [['admin', 'user']] } },
        created_at: { type: DataTypes.DATE }
    }, { tableName: 'users' });

    User.associate = (models) => {
        User.hasMany(models.RefreshToken, { foreignKey: 'user_id', as: 'refreshTokens', onDelete: 'CASCADE', constraints: false });
        User.hasMany(models.Tanaman, { foreignKey: 'user_id', as: 'tanaman', onDelete: 'CASCADE', constraints: false });
    };
    return User;
};
