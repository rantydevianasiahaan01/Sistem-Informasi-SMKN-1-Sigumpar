// Uji K-16 di GET /api/academic/siswa: dengan `aktif=true`, siswa yang
// dikembalikan permanen (status "dikembalikan" di rombel tahun ajaran aktif)
// tidak ikut. Tanpa parameter itu perilaku lama tetap: siswa itu masih muncul.
// Data uji: kelas "UJI-K16 ...", siswa NISN "UJIK16.."; dihapus di akhir.
const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { nyalakanServer, pool, satu, token, pemanggil } = require("./helper");

const kirim = pemanggil("/api/academic");
const d = {};
let TU;

const nisnDi = (r) => r.body.data.map((s) => s.nisn).filter((n) => n.startsWith("UJIK16")).sort();

describe("GET /siswa?aktif=true (K-16)", () => {
  before(async () => {
    await nyalakanServer();
    const ta = await satu("SELECT id FROM tahun_ajaran WHERE is_active LIMIT 1");
    assert.ok(ta, "Perlu satu tahun ajaran aktif di database");
    d.ta = ta.id;
    TU = token(crypto.randomUUID(), "tata-usaha");

    d.kelas = (await satu("INSERT INTO kelas (nama_kelas, tingkat) VALUES ('UJI-K16 X', 'X') RETURNING id")).id;
    d.kta = (await satu("INSERT INTO kelas_tahun_ajaran (kelas_id, tahun_ajaran_id) VALUES ($1, $2) RETURNING id", [d.kelas, d.ta])).id;
    d.aktif = (await satu("INSERT INTO siswa (nisn, nama_lengkap, kelas_id) VALUES ('UJIK16A', 'K16 Aktif', $1) RETURNING id", [d.kelas])).id;
    d.kembali = (await satu("INSERT INTO siswa (nisn, nama_lengkap, kelas_id) VALUES ('UJIK16B', 'K16 Dikembalikan', $1) RETURNING id", [d.kelas])).id;
    await pool.query(
      "INSERT INTO siswa_kelas_tahun_ajaran (siswa_id, kelas_tahun_ajaran_id, status) VALUES ($1, $3, 'aktif'), ($2, $3, 'dikembalikan')",
      [d.aktif, d.kembali, d.kta],
    );
  });

  after(async () => {
    await pool.query("DELETE FROM siswa_kelas_tahun_ajaran WHERE siswa_id IN (SELECT id FROM siswa WHERE nisn LIKE 'UJIK16%')");
    await pool.query("DELETE FROM kelas_tahun_ajaran WHERE kelas_id IN (SELECT id FROM kelas WHERE nama_kelas LIKE 'UJI-K16%')");
    await pool.query("DELETE FROM siswa WHERE nisn LIKE 'UJIK16%'");
    await pool.query("DELETE FROM kelas WHERE nama_kelas LIKE 'UJI-K16%'");
    const sisa = await satu("SELECT (SELECT COUNT(*) FROM siswa WHERE nisn LIKE 'UJIK16%') + (SELECT COUNT(*) FROM kelas WHERE nama_kelas LIKE 'UJI-K16%') AS n");
    assert.equal(Number(sisa.n), 0, "Data uji harus bersih");
  });

  test("tanpa aktif: perilaku lama, siswa dikembalikan masih ada (data induk dan laporan)", async () => {
    const r = await kirim("GET", `/siswa?kelas_id=${d.kelas}`, TU);
    assert.equal(r.status, 200);
    assert.deepEqual(nisnDi(r), ["UJIK16A", "UJIK16B"]);
  });

  test("aktif=true per kelas: siswa dikembalikan disembunyikan", async () => {
    const r = await kirim("GET", `/siswa?kelas_id=${d.kelas}&aktif=true`, TU);
    assert.equal(r.status, 200);
    assert.deepEqual(nisnDi(r), ["UJIK16A"]);
  });

  test("aktif=true tanpa kelas dan dengan tahun ajaran juga menyaring", async () => {
    assert.deepEqual(nisnDi(await kirim("GET", "/siswa?aktif=true", TU)), ["UJIK16A"]);
    assert.deepEqual(nisnDi(await kirim("GET", `/siswa?tahun_ajaran_id=${d.ta}&kelas_id=${d.kelas}&aktif=true`, TU)), ["UJIK16A"]);
  });

  test("data siswa dikembalikan tetap tersimpan", async () => {
    const s = await satu("SELECT nama_lengkap, kelas_id FROM siswa WHERE id = $1", [d.kembali]);
    assert.equal(s.nama_lengkap, "K16 Dikembalikan");
    assert.equal(s.kelas_id, d.kelas);
  });
});
