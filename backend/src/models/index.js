const { Sequelize, DataTypes } = require('sequelize');
const { sequelize, syncSchema } = require('../db');

const db = {
    User: require('./user')(sequelize, DataTypes),
    RefreshToken: require('./refreshToken')(sequelize, DataTypes),
    Kategori: require('./kategori')(sequelize, DataTypes),
    JenisPerawatan: require('./jenisPerawatan')(sequelize, DataTypes),
    Tanaman: require('./tanaman')(sequelize, DataTypes),
    JadwalPerawatan: require('./jadwalPerawatan')(sequelize, DataTypes),
    JurnalPertumbuhan: require('./jurnalPertumbuhan')(sequelize, DataTypes)
};

// Menghubungkan asosiasi antarmodel (lihat ERD pada SRS Bagian 6).
Object.values(db).forEach((model) => {
    if (model.associate) model.associate(db);
});

db.sequelize = sequelize;
db.Sequelize = Sequelize;
db.syncSchema = syncSchema;

module.exports = db;
