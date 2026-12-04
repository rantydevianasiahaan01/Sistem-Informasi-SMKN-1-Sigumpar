// Uji K-16 di pencarian siswa form BK (GET /api/student/bk/siswa): hanya
// pengembalian PERMANEN yang DISETUJUI Kepala Sekolah yang menyembunyikan
// siswa. Pengembalian sementara (disetujui atau ditolak) dan pengembalian
// permanen yang ditolak tidak menyembunyikan siswa. Datanya tetap tersimpan.
// Alurnya lewat API sungguhan: Guru BK mengajukan, Kepala Sekolah memutuskan.
// Data uji: akun "uji.k16bk.*", kelas "UJI-K16BK ...", siswa NISN "UJIK16BK..";
// semuanya dihapus di akhir.
const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { nyalakanServer, pool, satu, token, pemanggil } = require("./helper");

const kirim = pemanggil("/api/student/bk");
const d = { siswa: {} };
const T = {};

const SISWA = [
  ["permanenSetuju", "UJIK16BK1", "K16BK Permanen Disetujui"],
  ["permanenTolak", "UJIK16BK2", "K16BK Permanen Ditolak"],
  ["sementaraSetuju", "UJIK16BK3", "K16BK Sementara Disetujui"],
  ["sementaraTolak", "UJIK16BK4", "K16BK Sementara Ditolak"],
  ["tanpaPengembalian", "UJIK16BK5", "K16BK Tanpa Pengembalian"],
];

const nisnDiPencarian = async (tok = T.BK) => {
  const r = await kirim("GET", "/siswa?cari=UJIK16BK&batas=50", tok);
  assert.equal(r.status, 200);
  return r.body.data.map((s) => s.nisn).sort();
};

const ajukanLaluPutuskan = async (siswaId, jenis, keputusan) => {
  const periode = jenis === "sementara" ? { tanggal_mulai: "2026-12-07", tanggal_sampai: "2026-12-11" } : {};
  const aj = await kirim("POST", "/pengembalian", T.BK, { siswa_id: siswaId, jenis, alasan: "Uji K-16", ...periode });
  assert.equal(aj.status, 201, `ajukan ${jenis}`);
  const catatan = keputusan === "ditolak" ? { catatan_keputusan: "Belum cukup alasan" } : {};
  const pt = await kirim("POST", `/pengembalian/${aj.body.data.id}/keputusan`, T.KEPSEK, { keputusan, ...catatan });
  assert.equal(pt.status, 200, `putuskan ${jenis} ${keputusan}`);
};

describe("Pencarian siswa BK: siswa dikembalikan permanen disembunyikan (K-16)", () => {
  before(async () => {
    await nyalakanServer();
    const ta = await satu("SELECT id FROM tahun_ajaran WHERE is_active LIMIT 1");
    assert.ok(ta, "Perlu satu tahun ajaran aktif di database");

    for (const [k, nama] of [["bk", "Guru BK K16"], ["kepsek", "Kepsek K16"]]) {
      d[k] = (await satu("INSERT INTO users (username, nama_lengkap, password_hash) VALUES ($1, $2, 'bukan-password') RETURNING id", [`uji.k16bk.${k}`, nama])).id;
    }
    T.BK = token(d.bk, "bk");
    T.KEPSEK = token(d.kepsek, "kepala-sekolah");

    d.kelas = (await satu("INSERT INTO kelas (nama_kelas, tingkat) VALUES ('UJI-K16BK X', 'X') RETURNING id")).id;
    await pool.query("INSERT INTO kelas_tahun_ajaran (kelas_id, tahun_ajaran_id) VALUES ($1, $2)", [d.kelas, ta.id]);
    for (const [k, nisn, nama] of SISWA) {
      d.siswa[k] = (await satu("INSERT INTO siswa (nisn, nama_lengkap, kelas_id) VALUES ($1, $2, $3) RETURNING id", [nisn, nama, d.kelas])).id;
    }
  });

  after(async () => {
    const ids = Object.values(d.siswa);
    if (ids.length) {
      await pool.query("DELETE FROM pengembalian_siswa WHERE siswa_id = ANY($1::int[])", [ids]);
      await pool.query("DELETE FROM siswa_kelas_tahun_ajaran WHERE siswa_id = ANY($1::int[])", [ids]);
    }
    await pool.query("DELETE FROM audit_log WHERE actor_username LIKE 'uji.k16bk.%'");
    await pool.query("DELETE FROM siswa WHERE nisn LIKE 'UJIK16BK%'");
    await pool.query("DELETE FROM kelas_tahun_ajaran WHERE kelas_id IN (SELECT id FROM kelas WHERE nama_kelas LIKE 'UJI-K16BK%')");
    await pool.query("DELETE FROM kelas WHERE nama_kelas LIKE 'UJI-K16BK%'");
    await pool.query("DELETE FROM users WHERE username LIKE 'uji.k16bk.%'");
    const sisa = await satu(
      "SELECT (SELECT COUNT(*) FROM siswa WHERE nisn LIKE 'UJIK16BK%') + (SELECT COUNT(*) FROM users WHERE username LIKE 'uji.k16bk.%') + (SELECT COUNT(*) FROM kelas WHERE nama_kelas LIKE 'UJI-K16BK%') AS n",
    );
    assert.equal(Number(sisa.n), 0, "Data uji harus bersih");
  });

  test("sebelum ada keputusan: semua siswa muncul", async () => {
    assert.deepEqual(await nisnDiPencarian(), ["UJIK16BK1", "UJIK16BK2", "UJIK16BK3", "UJIK16BK4", "UJIK16BK5"]);
  });

  test("pengembalian sementara ditolak: siswa tetap muncul", async () => {
    await ajukanLaluPutuskan(d.siswa.sementaraTolak, "sementara", "ditolak");
    assert.ok((await nisnDiPencarian()).includes("UJIK16BK4"));
  });

  test("pengembalian permanen ditolak: siswa tetap muncul", async () => {
    await ajukanLaluPutuskan(d.siswa.permanenTolak, "permanen", "ditolak");
    assert.ok((await nisnDiPencarian()).includes("UJIK16BK2"));
  });

  test("pengembalian sementara disetujui: siswa tetap muncul", async () => {
    await ajukanLaluPutuskan(d.siswa.sementaraSetuju, "sementara", "disetujui");
    assert.ok((await nisnDiPencarian()).includes("UJIK16BK3"));
  });

  test("pengembalian permanen disetujui: siswa disembunyikan, yang lain tetap", async () => {
    await ajukanLaluPutuskan(d.siswa.permanenSetuju, "permanen", "disetujui");
    assert.deepEqual(await nisnDiPencarian(), ["UJIK16BK2", "UJIK16BK3", "UJIK16BK4", "UJIK16BK5"]);
    // Pimpinan juga mendapat hasil yang sama.
    assert.deepEqual(await nisnDiPencarian(T.KEPSEK), ["UJIK16BK2", "UJIK16BK3", "UJIK16BK4", "UJIK16BK5"]);
  });

  test("data dan riwayat siswa yang dikembalikan tetap tersimpan", async () => {
    const s = await satu("SELECT nama_lengkap, kelas_id FROM siswa WHERE id = $1", [d.siswa.permanenSetuju]);
    assert.equal(s.nama_lengkap, "K16BK Permanen Disetujui");
    assert.equal(s.kelas_id, d.kelas);
    const p = await kirim("GET", `/siswa/${d.siswa.permanenSetuju}`, T.BK);
    assert.equal(p.status, 200, "profil siswa masih bisa dibuka");
  });
});
