// Uji src/config/seed.js: admin awal memegang SEMUA role (dipasang ulang setiap
// start, K-30) dan akun demo per role hanya bila SEED_DEMO=true.
//
// seed.js bekerja pada tabel users, roles, user_roles, dan audit_log. Supaya
// akun di database pengembangan tidak tersentuh, uji ini membuat SCHEMA
// SEMENTARA berisi salinan kosong tabel-tabel itu (role disalin dari public),
// mengarahkan koneksi seed.js ke sana lewat search_path, lalu menghapus schema
// itu di akhir. Password di sini hanya untuk uji, bukan password asli.
const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { Pool } = require("pg");

if (process.env.NODE_ENV === "production") {
  throw new Error("Uji tidak boleh dijalankan dengan NODE_ENV=production (server sekolah).");
}

const { getDbConfig } = require("../src/config/dbEnv");

const SCHEMA = `uji_seed_${crypto.randomBytes(4).toString("hex")}`;
const PASSWORD_ADMIN_UJI = "admin-uji-123";
const PASSWORD_DEMO_UJI = "demo-uji-123";

let admin; // koneksi biasa (schema public) untuk menyiapkan dan membersihkan
let seed;
let pool;
let sandi;

const q = async (sql, params) => (await pool.query(sql, params)).rows;
const peran = async (username) =>
  (await q(
    `SELECT r.nama FROM users u JOIN user_roles ur ON ur.user_id = u.id JOIN roles r ON r.id = ur.role_id
     WHERE u.username = $1 ORDER BY r.nama`,
    [username],
  )).map((r) => r.nama);
const jumlahDemo = async () => Number((await q("SELECT COUNT(*) AS n FROM users WHERE username LIKE '%.demo'"))[0].n);
const aturEnv = (nilai) => {
  for (const [k, v] of Object.entries(nilai)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
};

describe("seed.js akun awal", () => {
  before(async () => {
    const db = getDbConfig("AUTH");
    admin = new Pool(db);
    await admin.query(`CREATE SCHEMA ${SCHEMA}`);
    for (const t of ["users", "roles", "user_roles", "audit_log"]) {
      await admin.query(`CREATE TABLE ${SCHEMA}.${t} (LIKE public.${t} INCLUDING ALL)`);
    }
    await admin.query(`INSERT INTO ${SCHEMA}.roles SELECT * FROM public.roles`);

    // Semua koneksi seed.js memakai schema sementara.
    process.env.PGOPTIONS = `-c search_path=${SCHEMA}`;
    aturEnv({ ADMIN_AWAL_USERNAME: "admin", ADMIN_AWAL_PASSWORD: PASSWORD_ADMIN_UJI, SEED_DEMO: undefined, SEED_DEMO_PASSWORD: undefined });
    console.log = () => {};
    console.warn = () => {};
    console.error = () => {};
    pool = require("../src/config/db");
    seed = require("../src/config/seed");
    sandi = require("../src/services/sandi");
  });

  after(async () => {
    await pool.end().catch(() => {});
    await admin.query(`DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE`);
    await admin.end();
  });

  test("schema sementara dipakai, bukan tabel users asli", async () => {
    assert.equal((await q("SELECT current_schema() AS s"))[0].s, SCHEMA);
    assert.equal(Number((await q("SELECT COUNT(*) AS n FROM users"))[0].n), 0);
  });

  test("database kosong: admin dibuat dengan semua role", async () => {
    await seed.siapkanAkunAwal();
    const semua = (await q("SELECT nama FROM roles ORDER BY nama")).map((r) => r.nama);
    assert.deepEqual(await peran("admin"), semua);
    const [u] = await q("SELECT harus_ganti_password, password_hash FROM users WHERE username = 'admin'");
    assert.equal(u.harus_ganti_password, true, "admin wajib ganti password saat login pertama");
    assert.ok(await sandi.cocok(PASSWORD_ADMIN_UJI, u.password_hash), "password tersimpan sebagai hash");
    assert.equal(await jumlahDemo(), 0, "tanpa SEED_DEMO tidak ada akun demo");
  });

  test("admin yang sempat tinggal satu role: role lain dipasang kembali saat start", async () => {
    await q("DELETE FROM user_roles ur USING users u, roles r WHERE ur.user_id = u.id AND ur.role_id = r.id AND u.username = 'admin' AND r.nama <> 'tata-usaha'");
    assert.deepEqual(await peran("admin"), ["tata-usaha"]);

    await seed.siapkanAkunAwal();
    const semua = (await q("SELECT nama FROM roles ORDER BY nama")).map((r) => r.nama);
    assert.deepEqual(await peran("admin"), semua);
  });

  test("role baru otomatis ikut terpasang ke admin", async () => {
    await q("INSERT INTO roles (nama, label) VALUES ('uji-peran-baru', 'Peran Uji')");
    await seed.siapkanAkunAwal();
    assert.ok((await peran("admin")).includes("uji-peran-baru"));
    await q("DELETE FROM user_roles WHERE role_id = (SELECT id FROM roles WHERE nama = 'uji-peran-baru')");
    await q("DELETE FROM roles WHERE nama = 'uji-peran-baru'");
  });

  test("SEED_DEMO selain persis 'true' tidak membuat akun demo", async () => {
    for (const nilai of ["TRUE", "1", "yes", "false", ""]) {
      aturEnv({ SEED_DEMO: nilai, SEED_DEMO_PASSWORD: PASSWORD_DEMO_UJI });
      await seed.siapkanAkunAwal();
    }
    assert.equal(await jumlahDemo(), 0);
  });

  test("SEED_DEMO=true dengan password kurang dari 8 karakter tidak membuat akun demo", async () => {
    aturEnv({ SEED_DEMO: "true", SEED_DEMO_PASSWORD: "pendek" });
    await seed.siapkanAkunAwal();
    assert.equal(await jumlahDemo(), 0);
  });

  test("SEED_DEMO=true: satu akun demo untuk setiap role, masing-masing tepat 1 role", async () => {
    aturEnv({ SEED_DEMO: "true", SEED_DEMO_PASSWORD: PASSWORD_DEMO_UJI });
    await seed.siapkanAkunAwal();

    const roles = (await q("SELECT nama FROM roles ORDER BY nama")).map((r) => r.nama);
    const demo = await q(
      `SELECT u.username, u.harus_ganti_password, u.password_hash, COUNT(*)::int AS n, MIN(r.nama) AS role
       FROM users u JOIN user_roles ur ON ur.user_id = u.id JOIN roles r ON r.id = ur.role_id
       WHERE u.username LIKE '%.demo' GROUP BY u.id ORDER BY role`,
    );
    assert.deepEqual(demo.map((x) => x.role), roles, "setiap role punya satu akun demo");
    assert.ok(demo.every((x) => x.n === 1), "setiap akun demo tepat 1 role");
    for (const x of demo) {
      const harapan = seed.USERNAME_DEMO[x.role] || `${x.role}.demo`;
      assert.equal(x.username, harapan);
    }
    assert.ok(demo.every((x) => x.harus_ganti_password === false));
    assert.ok(await sandi.cocok(PASSWORD_DEMO_UJI, demo[0].password_hash));
    assert.equal((await q("SELECT 1 FROM audit_log WHERE aksi = 'buat_akun_demo'")).length, roles.length);
  });

  test("start ulang: akun demo tidak dobel dan yang sudah ada tidak diubah", async () => {
    await q("UPDATE users SET password_hash = 'diganti-tester' WHERE username = 'bk.demo'");
    const sebelum = await jumlahDemo();
    await seed.siapkanAkunAwal();
    assert.equal(await jumlahDemo(), sebelum);
    assert.equal((await q("SELECT password_hash FROM users WHERE username = 'bk.demo'"))[0].password_hash, "diganti-tester");
    const semua = (await q("SELECT nama FROM roles ORDER BY nama")).map((r) => r.nama);
    assert.deepEqual(await peran("admin"), semua, "admin tetap memegang semua role");
  });
});
