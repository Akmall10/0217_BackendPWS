-- PlantCare v1.1 Database Schema (PostgreSQL)

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    nama VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(10) NOT NULL CHECK (role IN ('admin', 'user')) DEFAULT 'user',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS refresh_tokens (
    id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(id) ON DELETE CASCADE,
    token VARCHAR(500) UNIQUE NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    revoked BOOLEAN DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS kategori (
    id SERIAL PRIMARY KEY,
    nama VARCHAR(50) UNIQUE NOT NULL,
    deskripsi TEXT,
    kebutuhan_cahaya VARCHAR(10) CHECK (kebutuhan_cahaya IN ('rendah', 'sedang', 'tinggi')) NOT NULL
);

CREATE TABLE IF NOT EXISTS jenis_perawatan (
    id SERIAL PRIMARY KEY,
    nama VARCHAR(50) UNIQUE NOT NULL,
    satuan VARCHAR(20),
    deskripsi TEXT
);

CREATE TABLE IF NOT EXISTS tanaman (
    id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(id) ON DELETE CASCADE,
    kategori_id INT REFERENCES kategori(id) ON DELETE RESTRICT,
    nama VARCHAR(100) NOT NULL,
    nama_latin VARCHAR(100),
    tanggal_tanam DATE NOT NULL,
    lokasi VARCHAR(100),
    jumlah INT NOT NULL CHECK (jumlah >= 1),
    catatan TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS jadwal_perawatan (
    id SERIAL PRIMARY KEY,
    tanaman_id INT REFERENCES tanaman(id) ON DELETE CASCADE,
    jenis_perawatan_id INT REFERENCES jenis_perawatan(id) ON DELETE RESTRICT,
    interval_hari INT NOT NULL CHECK (interval_hari >= 1),
    tanggal_berikutnya DATE NOT NULL,
    jam_perawatan VARCHAR(10),
    status VARCHAR(10) CHECK (status IN ('aktif', 'nonaktif')) DEFAULT 'aktif',
    catatan TEXT
);

CREATE TABLE IF NOT EXISTS jurnal_pertumbuhan (
    id SERIAL PRIMARY KEY,
    tanaman_id INT REFERENCES tanaman(id) ON DELETE CASCADE,
    tanggal DATE NOT NULL,
    tinggi_cm NUMERIC(6,1) CHECK (tinggi_cm >= 0),
    jumlah_daun INT CHECK (jumlah_daun >= 0),
    kondisi VARCHAR(20) CHECK (kondisi IN ('sehat', 'perlu perhatian', 'sakit')) NOT NULL,
    catatan TEXT,
    foto_path VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
