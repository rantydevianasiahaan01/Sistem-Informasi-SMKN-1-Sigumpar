// Uji field `ringkasan` (jumlah per status) di endpoint daftar BK:
// pemanggilan, pendampingan, dan pengembalian. Ringkasan memakai semua filter
// daftar kecuali status, dan ikut batas wali kelas.
// Data uji: akun "uji.rks.*", kelas "UJI-RKS ...", siswa NISN "UJIRKS..";
// dihapus di akhir.
const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { nyalakanServer, pool, satu, token, pemanggil } = require("./helper");

const kirim = pemanggil("/api/student/bk");
const d = { akun: {} };
const T = {};

const panggil = (siswaId, o = {}) => ({
  siswa_id: siswaId, tanggal_panggilan: "2026-12-01", jam: "09:00",
  tempat: "Ruang BK", kategori: "kedisiplinan", alasan: "Uji ringkasan", ...o,
});

describe("Ringkasan daftar BK", () => {
  before(async () => {
    await nyalakanServer();
    const ta = await satu("SELECT id FROM tahun_ajaran WHERE is_active LIMIT 1");
    assert.ok(ta, "Perlu satu tahun ajaran aktif di database");

    for (const k of ["bk", "wali", "kepsek"]) {
      d.akun[k] = (await satu("INSERT INTO users (username, nama_lengkap, password_hash) VALUES ($1, $2, 'bukan-password') RETURNING id", [`uji.rks.${k}`, `Uji Ringkasan ${k}`])).id;
    }
    d.kelas = (await satu("INSERT INTO kelas (nama_kelas, tingkat, wali_kelas_id) VALUES ('UJI-RKS X', 'X', $1) RETURNING id", [d.akun.wali])).id;
    d.kelasLain = (await satu("INSERT INTO kelas (nama_kelas, tingkat) VALUES ('UJI-RKS Y', 'X') RETURNING id")).id;
    await pool.query("INSERT INTO kelas_tahun_ajaran (kelas_id, tahun_ajaran_id, wali_kelas_id) VALUES ($1, $2, $3)", [d.kelas, ta.id, d.akun.wali]);
    d.a = (await satu("INSERT INTO siswa (nisn, nama_lengkap, kelas_id) VALUES ('UJIRKS01', 'Ringkasan Satu', $1) RETURNING id", [d.kelas])).id;
    d.b = (await satu("INSERT INTO siswa (nisn, nama_lengkap, kelas_id) VALUES ('UJIRKS02', 'Ringkasan Dua', $1) RETURNING id", [d.kelasLain])).id;

    T.BK = token(d.akun.bk, "bk");
    T.WALI = token(d.akun.wali, "wali-kelas");
    T.KEPSEK = token(d.akun.kepsek, "kepala-sekolah");

    // Pemanggilan siswa A: 2 dijadwalkan, 1 hadir. Siswa B: 1 dijadwalkan.
    for (let i = 0; i < 2; i += 1) assert.equal((await kirim("POST", "/pemanggilan", T.BK, panggil(d.a))).status, 201);
    const hadir = await kirim("POST", "/pemanggilan", T.BK, panggil(d.a, { tanggal_panggilan: "2026-12-05" }));
    assert.equal((await kirim("PUT", `/pemanggilan/${hadir.body.data.id}`, T.BK, { status: "hadir" })).status, 200);
    assert.equal((await kirim("POST", "/pemanggilan", T.BK, panggil(d.b))).status, 201);

    // Pendampingan siswa A: 1 masih berjalan.
    assert.equal((await kirim("POST", "/pendampingan", T.BK, { siswa_id: d.a, jenis: "pendampingan", tanggal: "2026-12-02", topik: "Uji" })).status, 201);

    // Pengembalian: A diajukan, B disetujui.
    assert.equal((await kirim("POST", "/pengembalian", T.BK, { siswa_id: d.a, jenis: "sementara", tanggal_mulai: "2026-12-07", tanggal_sampai: "2026-12-08", alasan: "Uji" })).status, 201);
    const pgB = await kirim("POST", "/pengembalian", T.BK, { siswa_id: d.b, jenis: "sementara", tanggal_mulai: "2026-12-07", tanggal_sampai: "2026-12-08", alasan: "Uji" });
    assert.equal((await kirim("POST", `/pengembalian/${pgB.body.data.id}/keputusan`, T.KEPSEK, { keputusan: "disetujui", catatan_keputusan: "Uji" })).status, 200);
  });

  after(async () => {
    const siswa = (await pool.query("SELECT id FROM siswa WHERE nisn LIKE 'UJIRKS%'")).rows.map((r) => r.id);
    if (siswa.length) {
      for (const t of ["pemanggilan_ortu", "pendampingan_ortu", "pengembalian_siswa"]) {
        await pool.query(`DELETE FROM ${t} WHERE siswa_id = ANY($1::int[])`, [siswa]);
      }
      await pool.query("DELETE FROM siswa_kelas_tahun_ajaran WHERE siswa_id = ANY($1::int[])", [siswa]);
    }
    await pool.query("DELETE FROM audit_log WHERE actor_username LIKE 'uji.rks.%'");
    await pool.query("DELETE FROM siswa WHERE nisn LIKE 'UJIRKS%'");
    await pool.query("DELETE FROM kelas_tahun_ajaran WHERE kelas_id IN (SELECT id FROM kelas WHERE nama_kelas LIKE 'UJI-RKS%')");
    await pool.query("DELETE FROM kelas WHERE nama_kelas LIKE 'UJI-RKS%'");
    await pool.query("DELETE FROM users WHERE username LIKE 'uji.rks.%'");
    const sisa = await satu(
      "SELECT (SELECT COUNT(*) FROM siswa WHERE nisn LIKE 'UJIRKS%') + (SELECT COUNT(*) FROM users WHERE username LIKE 'uji.rks.%') AS n",
    );
    assert.equal(Number(sisa.n), 0, "Data uji harus bersih");
  });

  test("pemanggilan: jumlah per status, semua status selalu ada", async () => {
    const r = await kirim("GET", `/pemanggilan?siswa_id=${d.a}`, T.BK);
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.ringkasan, { dijadwalkan: 2, hadir: 1, tidak_hadir: 0, dijadwal_ulang: 0, selesai: 0, total: 3 });
  });

  test("filter status tidak mengubah ringkasan, filter lain mengubahnya", async () => {
    const st = await kirim("GET", `/pemanggilan?siswa_id=${d.a}&status=hadir`, T.BK);
    assert.equal(st.body.data.length, 1, "daftar tersaring status");
    assert.equal(st.body.paging.total, 1);
    assert.equal(st.body.ringkasan.total, 3, "ringkasan tetap semua status");
    assert.equal(st.body.ringkasan.dijadwalkan, 2);

    const periode = await kirim("GET", `/pemanggilan?siswa_id=${d.a}&dari=2026-12-03`, T.BK);
    assert.deepEqual(periode.body.ringkasan, { dijadwalkan: 0, hadir: 1, tidak_hadir: 0, dijadwal_ulang: 0, selesai: 0, total: 1 });
  });

  test("pendampingan: ringkasan per status", async () => {
    const r = await kirim("GET", `/pendampingan?siswa_id=${d.a}`, T.BK);
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.ringkasan, { masih_berjalan: 1, selesai: 0, total: 1 });
  });

  test("pengembalian: ringkasan.diajukan untuk kartu Menunggu Persetujuan", async () => {
    const a = await kirim("GET", `/pengembalian?siswa_id=${d.a}`, T.KEPSEK);
    assert.deepEqual(a.body.ringkasan, { diajukan: 1, disetujui: 0, ditolak: 0, selesai: 0, total: 1 });
    const b = await kirim("GET", `/pengembalian?siswa_id=${d.b}&status=diajukan`, T.KEPSEK);
    assert.equal(b.body.data.length, 0);
    assert.deepEqual(b.body.ringkasan, { diajukan: 0, disetujui: 1, ditolak: 0, selesai: 0, total: 1 });

    const semua = await kirim("GET", "/pengembalian?batas=1", T.KEPSEK);
    assert.ok(semua.body.ringkasan.diajukan >= 1, "tanpa filter menghitung semua pengajuan, tidak terbatas halaman");
    assert.equal(semua.body.ringkasan.total, semua.body.paging.total);
  });

  test("wali kelas: ringkasan hanya siswa kelasnya", async () => {
    const r = await kirim("GET", `/pemanggilan?siswa_id=${d.b}`, T.WALI);
    assert.equal(r.status, 200);
    assert.equal(r.body.ringkasan.total, 0, "siswa kelas lain tidak dihitung");
    const sendiri = await kirim("GET", `/pemanggilan?siswa_id=${d.a}`, T.WALI);
    assert.equal(sendiri.body.ringkasan.total, 3);
  });
});
