// Uji K-16 di Input Nilai: siswa yang dikembalikan permanen (status
// "dikembalikan" di rombel tahun ajaran aktif) tidak tampil di tabel nilai dan
// tidak bisa diberi nilai baru, tetapi nilai lamanya tetap tersimpan.
// Data uji: kelas "UJI-K16 ...", siswa NISN "UJIK16..", mapel "Mapel UJI-K16".
const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { nyalakanServer, pool, satu, token, pemanggil } = require("./helper");

const kirim = pemanggil("/api/student/nilai");
const G = "ganjil";
const d = {};
let GURU;

describe("Input Nilai: siswa dikembalikan disembunyikan (K-16)", () => {
  before(async () => {
    await nyalakanServer();
    const ta = await satu("SELECT id FROM tahun_ajaran WHERE is_active LIMIT 1");
    assert.ok(ta, "Perlu satu tahun ajaran aktif di database");
    d.ta = ta.id;
    const guru = crypto.randomUUID();
    GURU = token(guru, "guru-mapel");

    d.kelas = (await satu("INSERT INTO kelas (nama_kelas, tingkat) VALUES ('UJI-K16 X', 'X') RETURNING id")).id;
    d.kta = (await satu("INSERT INTO kelas_tahun_ajaran (kelas_id, tahun_ajaran_id) VALUES ($1, $2) RETURNING id", [d.kelas, d.ta])).id;
    d.aktif = (await satu("INSERT INTO siswa (nisn, nama_lengkap, kelas_id) VALUES ('UJIK16A', 'K16 Aktif', $1) RETURNING id", [d.kelas])).id;
    d.kembali = (await satu("INSERT INTO siswa (nisn, nama_lengkap, kelas_id) VALUES ('UJIK16B', 'K16 Dikembalikan', $1) RETURNING id", [d.kelas])).id;
    d.mapel = (await satu("INSERT INTO mata_pelajaran (nama_mapel, kelas_id, guru_mapel_id, guru_mapel_nama) VALUES ('Mapel UJI-K16', $1, $2, 'Guru K16') RETURNING id", [d.kelas, guru])).id;

    // Nilai diisi saat siswa B masih aktif.
    const simpan = await kirim("PUT", `/pengampu/${d.mapel}`, GURU, { semester: G, nilai: [{ siswa_id: d.aktif, uts: 80 }, { siswa_id: d.kembali, uts: 70 }] });
    assert.equal(simpan.status, 200);

    // Lalu siswa B dikembalikan permanen (seperti yang dilakukan keputusan Kepsek).
    await pool.query("INSERT INTO siswa_kelas_tahun_ajaran (siswa_id, kelas_tahun_ajaran_id, status) VALUES ($1, $2, 'dikembalikan')", [d.kembali, d.kta]);
  });

  after(async () => {
    if (d.mapel) {
      await pool.query("DELETE FROM nilai_siswa WHERE mapel_id = $1", [d.mapel]);
      await pool.query("DELETE FROM mata_pelajaran WHERE id = $1", [d.mapel]);
    }
    await pool.query("DELETE FROM siswa_kelas_tahun_ajaran WHERE siswa_id IN (SELECT id FROM siswa WHERE nisn LIKE 'UJIK16%')");
    await pool.query("DELETE FROM kelas_tahun_ajaran WHERE kelas_id IN (SELECT id FROM kelas WHERE nama_kelas LIKE 'UJI-K16%')");
    await pool.query("DELETE FROM siswa WHERE nisn LIKE 'UJIK16%'");
    await pool.query("DELETE FROM kelas WHERE nama_kelas LIKE 'UJI-K16%'");
    const sisa = await satu("SELECT (SELECT COUNT(*) FROM siswa WHERE nisn LIKE 'UJIK16%') + (SELECT COUNT(*) FROM kelas WHERE nama_kelas LIKE 'UJI-K16%') AS n");
    assert.equal(Number(sisa.n), 0, "Data uji harus bersih");
  });

  test("tabel nilai hanya memuat siswa aktif", async () => {
    const r = await kirim("GET", `/pengampu/${d.mapel}?semester=${G}`, GURU);
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.data.siswa.map((s) => s.nama_lengkap), ["K16 Aktif"]);
  });

  test("jumlah siswa di daftar pengampu tidak menghitung siswa dikembalikan", async () => {
    const r = await kirim("GET", "/pengampu", GURU);
    const baris = r.body.data.find((x) => x.mapel_id === d.mapel);
    assert.equal(baris.jumlah_siswa, 1);
  });

  test("siswa dikembalikan tidak bisa diberi nilai baru", async () => {
    const r = await kirim("PUT", `/pengampu/${d.mapel}`, GURU, { semester: G, nilai: [{ siswa_id: d.kembali, uts: 90 }] });
    assert.equal(r.status, 400);
  });

  test("nilai lama siswa dikembalikan tetap tersimpan", async () => {
    const n = await satu("SELECT uts FROM nilai_siswa WHERE siswa_id = $1 AND mapel_id = $2", [d.kembali, d.mapel]);
    assert.equal(Number(n.uts), 70);
  });

  test("riwayat nilai juga hanya memuat siswa aktif", async () => {
    const r = await kirim("GET", `/pengampu/${d.mapel}/riwayat?semester=${G}`, GURU);
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.data.siswa.map((s) => s.nama_lengkap), ["K16 Aktif"]);
  });
});
