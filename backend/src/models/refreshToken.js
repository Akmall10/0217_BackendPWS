module.exports = (sequelize, DataTypes) => {
    const RefreshToken = sequelize.define('RefreshToken', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        user_id: { type: DataTypes.INTEGER },
        token: { type: DataTypes.STRING(500), allowNull: false, unique: true },
        expires_at: { type: DataTypes.DATE, allowNull: false },
        revoked: { type: DataTypes.BOOLEAN, defaultValue: false }
    }, { tableName: 'refresh_tokens' });

    RefreshToken.associate = (models) => {
        RefreshToken.belongsTo(models.User, { foreignKey: 'user_id', as: 'user', onDelete: 'CASCADE', constraints: false });
    };
    return RefreshToken;
};
