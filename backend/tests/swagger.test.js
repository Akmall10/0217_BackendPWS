// Smoke test dokumentasi Swagger dan routing tanpa basis data sungguhan.
const assert = require('node:assert/strict');
const test = require('node:test');

process.env.NODE_ENV = 'development';
process.env.JWT_SECRET = 'test-only-secret';
process.env.JWT_REFRESH_SECRET = 'test-only-refresh-secret';

// Inisialisasi basis data diganti fungsi kosong; hanya jalur tanpa query yang diuji.
const seedPath = require.resolve('../src/seed');
let seedCalls = 0;
require.cache[seedPath] = { id: seedPath, filename: seedPath, loaded: true, exports: async () => { seedCalls++; } };

const app = require('../server');
const spec = require('../docs/openapi.json');

const prefixes = {
    authRoutes: '/api/auth',
    kategoriRoutes: '/api/kategori',
    jenisPerawatanRoutes: '/api/jenis-perawatan',
    tanamanRoutes: '/api/tanaman',
    jadwalRoutes: '/api/jadwal',
    jurnalRoutes: '/api/jurnal'
};

function routerOperations() {
    const ops = ['get /', 'get /api/health'];
    for (const [file, prefix] of Object.entries(prefixes)) {
        const router = require(`../src/routes/${file}`);
        for (const layer of router.stack.filter((l) => l.route)) {
            for (const method of Object.keys(layer.route.methods)) {
                const sub = layer.route.path === '/' ? '' : layer.route.path.replace(/:(\w+)/g, '{$1}');
                ops.push(`${method} ${prefix}${sub}`);
            }
        }
    }
    return ops;
}

function documentedOperations() {
    return Object.entries(spec.paths).flatMap(([p, item]) => Object.keys(item).map((m) => `${m} ${p}`));
}

test('OpenAPI memuat tepat operasi yang ada di router (28 endpoint)', () => {
    const documented = documentedOperations().sort();
    assert.equal(spec.openapi, '3.0.3');
    assert.equal(documented.length, 28);
    assert.deepEqual(documented, routerOperations().sort());
});

test('Semua $ref skema dapat diselesaikan dan bearerAuth terdefinisi', () => {
    const text = JSON.stringify(spec);
    for (const [, name] of text.matchAll(/#\/components\/schemas\/(\w+)/g)) {
        assert.ok(spec.components.schemas[name], `Skema ${name} tidak ditemukan`);
    }
    assert.equal(spec.components.securitySchemes.bearerAuth.scheme, 'bearer');
});

test('Swagger UI, openapi.json, proteksi JWT, dan validasi tanpa basis data', async () => {
    const server = app.listen(0, '127.0.0.1');
    await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
    const base = `http://127.0.0.1:${server.address().port}`;
    try {
        const docs = await fetch(`${base}/api-docs`);
        assert.equal(docs.status, 200);
        assert.match(await docs.text(), /SwaggerUIBundle/);

        const json = await fetch(`${base}/openapi.json`);
        assert.equal(json.status, 200);
        assert.equal((await json.json()).openapi, '3.0.3');

        const publicOps = new Set(['get /', 'get /api/health', 'post /api/auth/register', 'post /api/auth/login', 'post /api/auth/refresh', 'post /api/auth/logout']);
        for (const [path, item] of Object.entries(spec.paths)) {
            for (const [method, operation] of Object.entries(item)) {
                const key = `${method} ${path}`;
                const res = await fetch(base + path.replace('{id}', '1'), {
                    method: method.toUpperCase(),
                    headers: { 'Content-Type': 'application/json' },
                    body: method === 'get' || method === 'delete' ? undefined : '{}'
                });
                const body = await res.json();
                assert.ok(!String(body.message).startsWith('Endpoint '), `${key} tidak terdaftar di router`);
                if (publicOps.has(key)) {
                    assert.deepEqual(operation.security, [], `${key} harus publik`);
                } else {
                    assert.equal(res.status, 401, `${key} harus 401 tanpa token`);
                    assert.deepEqual(operation.security, [{ bearerAuth: [] }], `${key} harus memakai bearerAuth`);
                }
            }
        }
        assert.ok(seedCalls >= 1);
    } finally {
        await new Promise((resolve) => server.close(resolve));
    }
});
