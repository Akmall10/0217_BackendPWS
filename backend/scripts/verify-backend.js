const assert = require('assert');
const fs = require('fs');
const path = require('path');

const backendRoot = path.join(__dirname, '..');

// 1. Verifikasi skema SQL sesuai ERD SRS PlantCare v1.1
const schemaSql = fs.readFileSync(path.join(backendRoot, 'src', 'schema.sql'), 'utf8');
const expectedTables = [
    'users',
    'refresh_tokens',
    'kategori',
    'tanaman',
    'jenis_perawatan',
    'jadwal_perawatan',
    'jurnal_pertumbuhan'
];
for (const table of expectedTables) {
    assert(
        schemaSql.includes(`CREATE TABLE IF NOT EXISTS ${table}`),
        `Tabel ${table} tidak ditemukan di src/schema.sql`
    );
}
assert(schemaSql.includes('ON DELETE CASCADE'), 'Relasi ON DELETE CASCADE wajib ada pada skema');
assert(schemaSql.includes('ON DELETE RESTRICT'), 'Relasi ON DELETE RESTRICT wajib ada pada skema');

// 2. Verifikasi kelengkapan kunci di .env.example
const envExample = fs.readFileSync(path.join(backendRoot, '.env.example'), 'utf8');
for (const key of ['PORT', 'DATABASE_URL', 'JWT_SECRET', 'JWT_REFRESH_SECRET']) {
    assert(envExample.includes(`${key}=`), `Kunci ${key} tidak ditemukan di .env.example`);
}

// 3. Verifikasi helper WIB
const { todayWIB, addDaysFromTodayWIB, adminReadOnly } = require('../src/utils/helpers');
const today = todayWIB();
assert(/^\d{4}-\d{2}-\d{2}$/.test(today), 'Format todayWIB() harus YYYY-MM-DD');
const plusThree = addDaysFromTodayWIB(3);
assert(/^\d{4}-\d{2}-\d{2}$/.test(plusThree), 'Format addDaysFromTodayWIB() harus YYYY-MM-DD');
assert(plusThree > today, 'addDaysFromTodayWIB(3) harus lebih besar dari todayWIB()');
assert.strictEqual(typeof adminReadOnly, 'function');

// 4. Verifikasi model Sequelize dan asosiasinya
const models = require('../src/models');
const expectedModels = ['User', 'RefreshToken', 'Kategori', 'JenisPerawatan', 'Tanaman', 'JadwalPerawatan', 'JurnalPertumbuhan'];
for (const name of expectedModels) {
    assert(models[name], `Model ${name} belum terdaftar di src/models/index.js`);
}
assert(models.Tanaman.associations.kategori && models.Tanaman.associations.owner, 'Asosiasi Tanaman belongsTo Kategori/User wajib ada');
assert(models.Tanaman.associations.jadwal && models.Tanaman.associations.jurnal, 'Asosiasi Tanaman hasMany Jadwal/Jurnal wajib ada');
assert(models.JadwalPerawatan.associations.jenisPerawatan, 'Asosiasi JadwalPerawatan belongsTo JenisPerawatan wajib ada');

// 5. Verifikasi registrasi route Express
const app = require('../server');
const routerStack = app._router ? app._router.stack : [];
const mountedPaths = routerStack
    .filter((layer) => layer.name === 'router' && layer.regexp)
    .map((layer) => layer.regexp.toString());

const expectedPrefixes = ['auth', 'kategori', 'jenis-perawatan', 'tanaman', 'jadwal', 'jurnal'];
for (const prefix of expectedPrefixes) {
    assert(
        mountedPaths.some((p) => p.includes(prefix)),
        `Route /api/${prefix} belum terdaftar di server.js`
    );
}

// 6. Verifikasi dokumentasi OpenAPI
const spec = require('../docs/openapi.json');
const operations = Object.values(spec.paths).reduce((total, item) => total + Object.keys(item).length, 0);
assert.strictEqual(operations, 28, 'docs/openapi.json harus memuat 28 operasi');

// 7. Verifikasi layered architecture (Controller -> Service -> Repository)
const modules = ['auth', 'kategori', 'jenisPerawatan', 'tanaman', 'jadwal', 'jurnal'];
for (const name of modules) {
    const repo = require(`../src/repositories/${name}Repository`);
    const service = require(`../src/services/${name}Service`);
    const controller = require(`../src/controllers/${name}Controller`);
    assert.strictEqual(typeof repo, 'object', `Repository ${name}Repository wajib ada`);
    assert.strictEqual(typeof service, 'object', `Service ${name}Service wajib ada`);
    assert.strictEqual(typeof controller, 'object', `Controller ${name}Controller wajib ada`);
}

console.log('Verifikasi backend PlantCare BERHASIL:');
console.log(`- ${expectedTables.length} tabel PostgreSQL tervalidasi di src/schema.sql`);
console.log(`- ${expectedModels.length} model Sequelize beserta asosiasinya tervalidasi`);
console.log(`- ${modules.length} modul layered architecture (controller, service, repository) tervalidasi`);
console.log(`- ${expectedPrefixes.length} grup endpoint REST API tervalidasi di server.js`);
console.log(`- ${operations} operasi terdokumentasi di docs/openapi.json`);
console.log(`- Helper tanggal WIB (${today} -> +3 hari: ${plusThree}) dan .env.example valid`);

models.sequelize.close();
