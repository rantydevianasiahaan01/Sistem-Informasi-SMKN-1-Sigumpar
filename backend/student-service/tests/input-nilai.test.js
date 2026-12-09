// Uji API Input Nilai Sprint 4 (PB-05): hak akses, simpan nilai, bobot (K-03),
// konversi perilaku (K-04), penilaian harian (K-01), nilai kosong tidak
// dihitung (K-02), dan riwayat (K-05). Data uji: kelas "UJI-API ...",
// siswa NISN "UJIAPI..", mapel "Mapel UJI-API"; dihapus di akhir.
const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { nyalakanServer, pool, satu, token, pemanggil } = require("./helper");

const kirim = pemanggil("/api/student/nilai");
const G = "ganjil";
const d = {};
let A, B, WALI, BK, M;

const tabel = async () => (await kirim("GET", `${M}?semester=${G}`, A)).body.data;
const siswaDi = (t, id) => t.siswa.find((s) => s.siswa_id === id);

describe("API Input Nilai", () => {
  before(async () => {
    await nyalakanServer();
    const ta = await satu("SELECT id FROM tahun_ajaran WHERE is_active LIMIT 1");
    assert.ok(ta, "Perlu satu tahun ajaran aktif di database");

    const guruA = crypto.randomUUID();
    const guruB = crypto.randomUUID();
    A = token(guruA, "guru-mapel");
    B = token(guruB, "guru-mapel");
    WALI = token(guruA, "wali-kelas");
    BK = token(guruA, "bk");

    d.kelas = (await satu("INSERT INTO kelas (nama_kelas, tingkat) VALUES ('UJI-API X', 'X') RETURNING id")).id;
    d.kelasLain = (await satu("INSERT INTO kelas (nama_kelas, tingkat) VALUES ('UJI-API Y', 'X') RETURNING id")).id;
    d.s1 = (await satu("INSERT INTO siswa (nisn, nama_lengkap, kelas_id) VALUES ('UJIAPI01', 'A Uji Satu', $1) RETURNING id", [d.kelas])).id;
    d.s2 = (await satu("INSERT INTO siswa (nisn, nama_lengkap, kelas_id) VALUES ('UJIAPI02', 'B Uji Dua', $1) RETURNING id", [d.kelas])).id;
    // s3 hanya tercatat lewat rombel tahun ajaran (kelas_id kosong)
    d.s3 = (await satu("INSERT INTO siswa (nisn, nama_lengkap) VALUES ('UJIAPI03', 'C Uji Tiga') RETURNING id")).id;
    d.kta = (await satu("INSERT INTO kelas_tahun_ajaran (kelas_id, tahun_ajaran_id) VALUES ($1, $2) RETURNING id", [d.kelas, ta.id])).id;
    await pool.query("INSERT INTO siswa_kelas_tahun_ajaran (siswa_id, kelas_tahun_ajaran_id) VALUES ($1, $2)", [d.s3, d.kta]);
    d.sLain = (await satu("INSERT INTO siswa (nisn, nama_lengkap, kelas_id) VALUES ('UJIAPI09', 'Z Kelas Lain', $1) RETURNING id", [d.kelasLain])).id;
    d.mapel = (await satu("INSERT INTO mata_pelajaran (nama_mapel, kelas_id, guru_mapel_id, guru_mapel_nama) VALUES ('Mapel UJI-API', $1, $2, 'Guru A') RETURNING id", [d.kelas, guruA])).id;
    d.mapelB = (await satu("INSERT INTO mata_pelajaran (nama_mapel, kelas_id, guru_mapel_id, guru_mapel_nama) VALUES ('Mapel UJI-API B', $1, $2, 'Guru B') RETURNING id", [d.kelas, guruB])).id;
    M = `/pengampu/${d.mapel}`;
  });

  after(async () => {
    const mapel = [d.mapel, d.mapelB].filter(Boolean);
    if (mapel.length) {
      for (const t of ["nilai_siswa", "penilaian_harian", "bobot_nilai", "konversi_perilaku"]) {
        await pool.query(`DELETE FROM ${t} WHERE mapel_id = ANY($1::int[])`, [mapel]);
      }
      await pool.query("DELETE FROM mata_pelajaran WHERE id = ANY($1::int[])", [mapel]);
    }
    if (d.kta) await pool.query("DELETE FROM kelas_tahun_ajaran WHERE id = $1", [d.kta]);
    await pool.query("DELETE FROM siswa WHERE nisn LIKE 'UJIAPI%'");
    await pool.query("DELETE FROM kelas WHERE nama_kelas LIKE 'UJI-API%'");
    const sisa = await satu(
      "SELECT (SELECT COUNT(*) FROM siswa WHERE nisn LIKE 'UJIAPI%') + (SELECT COUNT(*) FROM kelas WHERE nama_kelas LIKE 'UJI-API%') AS n",
    );
    assert.equal(Number(sisa.n), 0, "Data uji harus bersih");
  });

  test("hak akses: tanpa token 401, wali-kelas 403, guru lain 404", async () => {
    assert.equal((await kirim("GET", "/pengampu")).status, 401);
    assert.equal((await kirim("GET", "/pengampu", WALI)).status, 403);
    const r = await kirim("GET", "/pengampu", A);
    assert.equal(r.status, 200);
    assert.ok(r.body.data.some((x) => x.mapel_id === d.mapel), "mapel guru A ada di daftar pengampu");
    assert.equal((await kirim("GET", `${M}?semester=${G}`, B)).status, 404);
    assert.equal((await kirim("GET", `${M}?semester=tiga`, A)).status, 400);
  });

  test("tabel nilai memuat siswa dari kelas_id dan dari rombel tahun ajaran", async () => {
    const t = await tabel();
    const nama = t.siswa.map((s) => s.nama_lengkap).sort();
    assert.deepEqual(nama, ["A Uji Satu", "B Uji Dua", "C Uji Tiga"]);
  });

  test("simpan nilai dan validasinya", async () => {
    const simpan = (tok, nilai) => kirim("PUT", M, tok, { semester: G, nilai });
    assert.equal((await simpan(A, [{ siswa_id: d.s1, tugas: 80, kuis: 85, uts: 78, uas: 82, praktik: 88, predikat_perilaku: "B" }, { siswa_id: d.s2, uts: 55 }])).status, 200);
    assert.equal((await simpan(A, [{ siswa_id: d.s1, uts: 88 }])).status, 200, "ubah satu komponen saja");
    assert.equal((await simpan(A, [{ siswa_id: d.s3, tugas: 70 }, { siswa_id: d.sLain, tugas: 70 }])).status, 400, "siswa kelas lain ditolak");
    assert.equal((await simpan(A, [{ siswa_id: d.s1, uas: 105 }])).status, 400, "nilai di atas 100 ditolak");
    assert.equal((await simpan(A, [{ siswa_id: d.s1, predikat_perilaku: "F" }])).status, 400, "predikat F ditolak");
    assert.equal((await simpan(B, [{ siswa_id: d.s1, uts: 10 }])).status, 404, "guru lain tidak boleh menyimpan");
  });

  test("K-03 bobot: total wajib 100", async () => {
    const bobot = (semester, uas) => ({ semester, bobot_harian: 10, bobot_tugas: 10, bobot_kuis: 10, bobot_uts: 20, bobot_uas: uas, bobot_praktik: 15, bobot_perilaku: 10 });
    assert.equal((await kirim("PUT", `${M}/bobot`, A, bobot(G, 20))).status, 400, "total 95 ditolak");
    assert.equal((await kirim("PUT", `${M}/bobot`, A, { semester: "genap", bobot_harian: 15, bobot_tugas: 15, bobot_kuis: 10, bobot_uts: 20, bobot_uas: 25, bobot_praktik: 10, bobot_perilaku: 5 })).status, 200);
  });

  test("K-02/K-04 nilai akhir: komponen kosong tidak dihitung, perilaku setelah konversi lengkap", async () => {
    assert.equal(Number(siswaDi(await tabel(), d.s1).nilai_akhir), 84.75, "bobot default, konversi belum ada");
    assert.equal((await kirim("PUT", `${M}/konversi-perilaku`, A, { A: 80, B: 85, C: 75, D: 65, E: 55 })).status, 400, "konversi terbalik ditolak");
    assert.equal((await kirim("PUT", `${M}/konversi-perilaku`, A, { A: 95, B: 85, C: 75, D: 65, E: 55 })).status, 200);
    assert.equal(Number(siswaDi(await tabel(), d.s1).nilai_akhir), 84.78, "konversi lengkap (B = 85)");
  });

  test("K-01 penilaian harian: P1, P2 otomatis, hapus kolom", async () => {
    const p1 = await kirim("POST", `${M}/harian`, A, { semester: G, judul: "UH 1", jenis: "ulangan_harian", tanggal: "2026-11-20" });
    const p2 = await kirim("POST", `${M}/harian`, A, { semester: G, judul: "Kuis 1", jenis: "kuis", tanggal: "2026-11-21" });
    assert.equal(p1.status, 201);
    assert.equal(p2.status, 201);
    assert.equal((await kirim("POST", `${M}/harian`, A, { semester: G, judul: "x", jenis: "ujian", tanggal: "2026-11-21" })).status, 400, "jenis tidak dikenal");

    assert.equal((await kirim("PUT", `/harian/${p1.body.data.id}`, A, { nilai: [{ siswa_id: d.s1, nilai: 70 }, { siswa_id: d.s2, nilai: null }, { siswa_id: d.s3, nilai: 90 }] })).status, 200);
    assert.equal((await kirim("PUT", `/harian/${p2.body.data.id}`, A, { nilai: [{ siswa_id: d.s1, nilai: 90 }] })).status, 200);

    // AC-05-06: guru mengubah judul, jenis, dan tanggal; nomor P dan nilai tetap.
    const ubah = await kirim("PUT", `/harian/${p2.body.data.id}`, A, { judul: "Kuis Bab 2", jenis: "tugas_harian", tanggal: "2026-11-22" });
    assert.equal(ubah.status, 200);
    assert.equal(ubah.body.data.kode, "P2");
    assert.equal(ubah.body.data.judul, "Kuis Bab 2");
    assert.equal(ubah.body.data.jenis, "tugas_harian");
    assert.equal(ubah.body.data.tanggal, "2026-11-22");
    assert.equal((await kirim("PUT", `/harian/${p2.body.data.id}`, A, { judul: "  " })).status, 400, "judul kosong ditolak");
    assert.equal((await kirim("PUT", `/harian/${p2.body.data.id}`, A, { tanggal: "2026-02-30" })).status, 400, "tanggal tidak valid ditolak");
    assert.equal((await kirim("PUT", `/harian/${p2.body.data.id}`, B, { judul: "Bukan milik B" })).status, 404, "guru lain tidak boleh mengubah");

    const t3 = await tabel();
    assert.deepEqual(t3.penilaian_harian.map((h) => h.kode), ["P1", "P2"]);
    assert.equal(t3.penilaian_harian.find((h) => h.kode === "P2").judul, "Kuis Bab 2");
    assert.equal(Number(siswaDi(t3, d.s1).rata_harian), 80);
    assert.equal(Number(siswaDi(t3, d.s1).nilai_akhir), 84.3);
    assert.equal(Number(siswaDi(t3, d.s3).nilai_akhir), 90, "hanya nilai harian yang terisi");

    assert.equal((await kirim("GET", `/harian/${p1.body.data.id}`, B)).status, 404, "guru lain tidak boleh membuka");
    assert.equal((await kirim("GET", `${M}/harian?semester=${G}`, A)).status, 200);
    assert.equal((await kirim("DELETE", `/harian/${p2.body.data.id}`, A)).status, 200);

    const t4 = await tabel();
    assert.deepEqual(t4.penilaian_harian.map((h) => h.kode), ["P1"]);
    assert.equal(Number(siswaDi(t4, d.s1).rata_harian), 70);
    assert.equal(Number(siswaDi(t4, d.s1).nilai_akhir), 83.3);

    const kolom = await satu("SELECT nilai_akhir FROM nilai_siswa WHERE siswa_id = $1 AND mapel_id = $2", [d.s1, d.mapel]);
    assert.equal(Number(kolom.nilai_akhir), 83.3, "kolom lama nilai_siswa.nilai_akhir ikut diperbarui");
  });

  test("K-05 riwayat: perubahan tercatat dan endpoint riwayat", async () => {
    const { rows } = await pool.query(
      "SELECT komponen FROM riwayat_nilai r JOIN nilai_siswa n ON n.id = r.nilai_id WHERE n.mapel_id = $1",
      [d.mapel],
    );
    assert.ok(rows.some((r) => r.komponen === "uts"), "perubahan UTS tercatat");

    const r = await kirim("GET", `${M}/riwayat?semester=${G}`, A);
    assert.equal(r.status, 200);
    const s1 = r.body.data.siswa.find((s) => s.siswa_id === d.s1);
    assert.ok(s1.jumlah_perubahan > 0, "jumlah_perubahan terisi");
    assert.ok(s1.terakhir_diubah, "terakhir_diubah terisi");
    assert.equal((await kirim("GET", `${M}/riwayat`, A)).status, 400, "tanpa semester ditolak");
    assert.equal((await kirim("GET", `${M}/riwayat?semester=${G}`, BK)).status, 403, "role lain ditolak");
  });
});
