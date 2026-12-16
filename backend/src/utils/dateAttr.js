// Kolom DATE disimpan sebagai 'YYYY-MM-DD' (DATEONLY) agar bebas dari pergeseran zona waktu,
// lalu ditampilkan di JSON sebagai tengah malam UTC ('YYYY-MM-DDT00:00:00.000Z').
// Format ini sama dengan keluaran API sebelum migrasi ke Sequelize.
function dateOnly(DataTypes, field, options = {}) {
    return {
        type: DataTypes.DATEONLY,
        ...options,
        get() {
            const value = this.getDataValue(field);
            if (!value) return value;
            return `${String(value).slice(0, 10)}T00:00:00.000Z`;
        }
    };
}

module.exports = dateOnly;
