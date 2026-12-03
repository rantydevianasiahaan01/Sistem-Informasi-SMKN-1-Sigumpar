// Uji API akun: 1 akun = 1 role (K-30) di POST /api/auth/users dan
// PATCH /api/auth/users/:id.
//
// Seperti seed.test.js, uji ini memakai SCHEMA SEMENTARA berisi salinan kosong
// tabel akun (role disalin dari public) dan menyalakan auth-service dengan
// search_path ke schema itu, jadi akun di database pengembangan tidak
// tersentuh. Schema dihapus di akhir. Password di sini hanya nilai contoh.
const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const net = require("node:net");
const { Pool } = require("pg");

if (process.env.NODE_ENV === "production") {
  throw new Error("Uji tidak boleh dijalankan dengan NODE_ENV=production (server sekolah).");
}

const { getDbConfig } = require("../src/config/dbEnv");

const SCHEMA = `uji_akun_${crypto.randomBytes(4).toString("hex")}`;
const TABEL = ["users", "roles", "user_roles", "audit_log", "refresh_tokens", "jwt_keys"];

let admin;
let pool;
let alamat;
let tokenTU;
let tokenGuru;

const portKosong = () =>
  new Promise((resolve, reject) => {
    const s = net.createServer();
    s.on("error", reject);
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });

const tunggu = async (cek, pesan) => {
  for (let i = 0; i < 100; i += 1) {
    try {
      if (await cek()) return;
    } catch {
      // belum siap
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(pesan);
};

const kirim = async (method, path, tok, body) => {
  const r = await fetch(`${alamat}/api/auth${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(tok ? { Authorization: `Bearer ${tok}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: r.status, body: await r.json().catch(() => ({})) };
};

const peran = async (id) =>
  (await pool.query(
    "SELECT r.nama FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = $1 ORDER BY r.nama",
    [id],
  )).rows.map((r) => r.nama);

const akunBaru = (o = {}) => ({
  username: `uji.akun.${crypto.randomBytes(3).toString("hex")}`,
  nama_lengkap: "Akun Uji",
  password: "password-uji-123",
  roles: ["guru-mapel"],
  ...o,
});

describe("API akun: 1 akun = 1 role", () => {
  before(async () => {
    admin = new Pool(getDbConfig("AUTH"));
    await admin.query(`CREATE SCHEMA ${SCHEMA}`);
    for (const t of TABEL) {
      await admin.query(`CREATE TABLE ${SCHEMA}.${t} (LIKE public.${t} INCLUDING ALL)`);
    }
    await admin.query(`INSERT INTO ${SCHEMA}.roles SELECT * FROM public.roles`);

    process.env.PGOPTIONS = `-c search_path=${SCHEMA}`;
    process.env.ADMIN_AWAL_USERNAME = "admin";
    process.env.ADMIN_AWAL_PASSWORD = "admin-uji-123";
    delete process.env.SEED_DEMO;
    if (process.env.UJI_LOG !== "1") {
      require("morgan");
      require.cache[require.resolve("morgan")].exports = () => (req, res, next) => next();
      console.log = () => {};
      console.warn = () => {};
      console.error = () => {};
    }

    const port = await portKosong();
    process.env.PORT = String(port);
    require("../src/index.js");
    alamat = `http://127.0.0.1:${port}`;
    pool = require("../src/config/db");

    // Server siap, kunci tanda tangan dan akun admin sudah dibuat di schema sementara.
    await tunggu(async () => (await fetch(`${alamat}/health`)).ok, "auth-service tidak menyala");
    await tunggu(
      async () => (await pool.query("SELECT 1 FROM jwt_keys")).rowCount > 0 && (await pool.query("SELECT 1 FROM users WHERE username = 'admin'")).rowCount > 0,
      "kunci atau akun admin tidak disiapkan",
    );

    const token = require("../src/services/token");
    const [tu] = (await pool.query("SELECT id, username, nama_lengkap FROM users WHERE username = 'admin'")).rows;
    tokenTU = await token.buatAksesToken(tu, ["tata-usaha"]);
    tokenGuru = await token.buatAksesToken({ ...tu, id: crypto.randomUUID() }, ["guru-mapel"]);
  });

  after(async () => {
    await pool.end().catch(() => {});
    await admin.query(`DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE`);
    await admin.end();
  });

  test("schema sementara dipakai, bukan tabel users asli", async () => {
    assert.equal((await pool.query("SELECT current_schema() AS s")).rows[0].s, SCHEMA);
  });

  test("buat akun dengan dua role ditolak 400, tidak ada akun yang dibuat", async () => {
    const isi = akunBaru({ roles: ["wali-kelas", "pramuka"] });
    const r = await kirim("POST", "/users", tokenTU, isi);
    assert.equal(r.status, 400);
    assert.match(r.body.message, /satu hak akses/);
    assert.equal((await pool.query("SELECT 1 FROM users WHERE username = $1", [isi.username])).rowCount, 0);
  });

  test("buat akun dengan satu role berhasil (format roles[] maupun role)", async () => {
    const a = await kirim("POST", "/users", tokenTU, akunBaru({ roles: ["bk"] }));
    assert.equal(a.status, 201);
    assert.deepEqual(await peran(a.body.data.id), ["bk"]);

    const b = await kirim("POST", "/users", tokenTU, akunBaru({ roles: undefined, role: "vokasi" }));
    assert.equal(b.status, 201);
    assert.deepEqual(await peran(b.body.data.id), ["vokasi"]);

    const kembar = await kirim("POST", "/users", tokenTU, akunBaru({ roles: ["bk", "bk"] }));
    assert.equal(kembar.status, 201, "role sama dua kali dihitung satu");
  });

  test("buat akun tanpa role atau role tidak dikenal tetap ditolak", async () => {
    assert.equal((await kirim("POST", "/users", tokenTU, akunBaru({ roles: [] }))).status, 400);
    assert.equal((await kirim("POST", "/users", tokenTU, akunBaru({ roles: ["kepala-dinas"] }))).status, 400);
  });

  test("ubah akun ke dua role ditolak 400, role lama tetap", async () => {
    const a = await kirim("POST", "/users", tokenTU, akunBaru({ roles: ["guru-mapel"] }));
    const r = await kirim("PATCH", `/users/${a.body.data.id}`, tokenTU, { roles: ["guru-mapel", "wali-kelas"] });
    assert.equal(r.status, 400);
    assert.match(r.body.message, /satu hak akses/);
    assert.deepEqual(await peran(a.body.data.id), ["guru-mapel"]);
  });

  test("ubah akun ke satu role mengganti role; tanpa roles tidak mengubah role", async () => {
    const a = await kirim("POST", "/users", tokenTU, akunBaru({ roles: ["guru-mapel"] }));
    assert.equal((await kirim("PATCH", `/users/${a.body.data.id}`, tokenTU, { roles: ["wali-kelas"] })).status, 200);
    assert.deepEqual(await peran(a.body.data.id), ["wali-kelas"]);
    assert.equal((await kirim("PATCH", `/users/${a.body.data.id}`, tokenTU, { nama_lengkap: "Nama Baru" })).status, 200);
    assert.deepEqual(await peran(a.body.data.id), ["wali-kelas"]);
  });

  test("akun lama dengan beberapa role bisa dirapikan menjadi satu role", async () => {
    const a = await kirim("POST", "/users", tokenTU, akunBaru({ roles: ["guru-mapel"] }));
    await pool.query(
      "INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE nama = 'pramuka'",
      [a.body.data.id],
    );
    assert.equal((await peran(a.body.data.id)).length, 2);
    assert.equal((await kirim("PATCH", `/users/${a.body.data.id}`, tokenTU, { roles: ["pramuka"] })).status, 200);
    assert.deepEqual(await peran(a.body.data.id), ["pramuka"]);
  });

  test("hanya Tata Usaha yang boleh membuat dan mengubah akun", async () => {
    assert.equal((await kirim("POST", "/users", tokenGuru, akunBaru())).status, 403);
    assert.equal((await kirim("POST", "/users", null, akunBaru())).status, 401);
  });

  test("tidak ada akun dengan lebih dari 1 role yang dibuat lewat API", async () => {
    const lebih = await pool.query(
      `SELECT u.username FROM users u JOIN user_roles ur ON ur.user_id = u.id
       WHERE u.username LIKE 'uji.akun.%' GROUP BY u.username HAVING COUNT(*) > 1`,
    );
    assert.equal(lebih.rowCount, 0);
  });
});
