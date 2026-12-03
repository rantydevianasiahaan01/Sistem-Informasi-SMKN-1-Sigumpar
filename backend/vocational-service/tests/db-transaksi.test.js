// Uji pembungkus database vocational-service (src/config/db.js):
// db.connect() harus benar-benar menjalankan transaksi (COMMIT menyimpan,
// ROLLBACK membatalkan, release tanpa COMMIT membatalkan dan melepas koneksi).
// Data uji: tabel sementara "uji_transaksi_<acak>" yang dihapus di akhir.
const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");

if (process.env.NODE_ENV === "production") {
  throw new Error("Uji tidak boleh dijalankan dengan NODE_ENV=production (server sekolah).");
}
if (process.env.UJI_LOG !== "1") console.log = () => {};

const db = require("../src/config/db");

const TABEL = `uji_transaksi_${crypto.randomBytes(4).toString("hex")}`;
const isi = async () => (await db.query(`SELECT nama FROM ${TABEL} ORDER BY nama`)).rows.map((r) => r.nama);

describe("db.connect(): transaksi", () => {
  before(async () => {
    await db.query(`CREATE TABLE ${TABEL} (id SERIAL PRIMARY KEY, nama TEXT NOT NULL UNIQUE)`);
  });

  after(async () => {
    await db.query(`DROP TABLE IF EXISTS ${TABEL}`);
    await db.sequelize.close();
  });

  test("COMMIT menyimpan perubahan", async () => {
    const klien = await db.connect();
    await klien.query("BEGIN");
    await klien.query(`INSERT INTO ${TABEL} (nama) VALUES ($1)`, ["disimpan"]);
    assert.deepEqual(await isi(), [], "belum terlihat dari luar sebelum COMMIT");
    await klien.query("COMMIT");
    klien.release();
    assert.deepEqual(await isi(), ["disimpan"]);
  });

  test("ROLLBACK membatalkan perubahan", async () => {
    const klien = await db.connect();
    await klien.query("BEGIN");
    await klien.query(`INSERT INTO ${TABEL} (nama) VALUES ($1)`, ["dibatalkan"]);
    await klien.query("ROLLBACK");
    klien.release();
    assert.deepEqual(await isi(), ["disimpan"]);
  });

  test("error di tengah transaksi lalu ROLLBACK: semua langkah batal", async () => {
    const klien = await db.connect();
    try {
      await klien.query("BEGIN");
      await klien.query(`INSERT INTO ${TABEL} (nama) VALUES ($1)`, ["langkah-1"]);
      await klien.query(`INSERT INTO ${TABEL} (nama) VALUES ($1)`, ["disimpan"]); // melanggar UNIQUE
      await klien.query("COMMIT");
      assert.fail("seharusnya error");
    } catch (err) {
      assert.notEqual(err.code, "ERR_ASSERTION");
      await klien.query("ROLLBACK");
    } finally {
      klien.release();
    }
    assert.deepEqual(await isi(), ["disimpan"], "langkah-1 ikut batal");
  });

  test("release tanpa COMMIT membatalkan transaksi dan melepas koneksi", async () => {
    // Lebih banyak dari ukuran pool (10): kalau koneksi tertahan, ini menggantung.
    for (let i = 0; i < 15; i += 1) {
      const klien = await db.connect();
      await klien.query(`INSERT INTO ${TABEL} (nama) VALUES ($1)`, [`lupa-commit-${i}`]);
      klien.release();
    }
    await new Promise((r) => setTimeout(r, 100));
    assert.deepEqual(await isi(), ["disimpan"]);
  });

  test("kunci baris dilepas setelah ROLLBACK", async () => {
    const a = await db.connect();
    await a.query(`SELECT id FROM ${TABEL} WHERE nama = 'disimpan' FOR UPDATE`);
    await a.query("ROLLBACK");
    a.release();

    const b = await db.connect();
    await b.query("SET LOCAL lock_timeout = '1s'");
    const r = await b.query(`SELECT id FROM ${TABEL} WHERE nama = 'disimpan' FOR UPDATE`);
    assert.equal(r.rowCount, 1, "baris bisa dikunci lagi tanpa menunggu");
    await b.query("COMMIT");
    b.release();
  });

  test("COMMIT/ROLLBACK kedua kali aman, query setelah selesai ditolak", async () => {
    const klien = await db.connect();
    await klien.query(`INSERT INTO ${TABEL} (nama) VALUES ($1)`, ["dua-kali"]);
    await klien.query("COMMIT");
    await klien.query("COMMIT");
    await klien.query("ROLLBACK");
    await assert.rejects(klien.query(`SELECT 1`), /Transaksi sudah selesai/);
    klien.release();
    assert.deepEqual(await isi(), ["disimpan", "dua-kali"]);
  });

  test("pool.query di luar transaksi tetap berjalan seperti biasa", async () => {
    assert.deepEqual(await db.query("BEGIN"), { rows: [], rowCount: 0 });
    const r = await db.query(`UPDATE ${TABEL} SET nama = nama WHERE nama = $1`, ["disimpan"]);
    assert.equal(r.rowCount, 1);
  });
});
