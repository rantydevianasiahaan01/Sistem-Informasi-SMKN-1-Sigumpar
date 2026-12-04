// Uji GET /api/student/rekap-nilai (Rekap Nilai Final Kepsek dan Rekap Nilai
// Wali Kelas): Harian dan Perilaku ikut dikirim, nilai akhir sama dengan
// halaman Input Nilai (v_nilai_akhir, K-02), dan komponen yang belum diisi
// tetap null (bukan 0).
// academic-service diganti server tiruan kecil (nama siswa dan mapel saja).
// Data uji: kelas "UJI-REKAP ...", siswa NISN "UJIREKAP..", mapel
// "Mapel UJI-REKAP"; dihapus di akhir.
const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const http = require("node:http");

const d = {};
let academicTiruan;

// Server tiruan academic-service: /api/academic/siswa dan /api/academic/mapel.
const nyalakanAcademicTiruan = () =>
  new Promise((resolve) => {
    academicTiruan = http.createServer((req, res) => {
      res.setHeader("Content-Type", "application/json");
      if (req.url.startsWith("/api/academic/siswa")) {
        return res.end(JSON.stringify({ data: [
          { id: d.s1, nama_lengkap: "Rekap Satu", nisn: "UJIREKAP1" },
          { id: d.s2, nama_lengkap: "Rekap Dua", nisn: "UJIREKAP2" },
        ] }));
      }
      if (req.url.startsWith("/api/academic/mapel")) {
        return res.end(JSON.stringify({ data: [{ id: d.mapel, nama_mapel: "Mapel UJI-REKAP" }] }));
      }
      res.statusCode = 404;
      return res.end("{}");
    });
    academicTiruan.listen(0, "127.0.0.1", () => resolve(`http://127.0.0.1:${academicTiruan.address().port}`));
  });

describe("Rekap nilai: Harian, Perilaku, dan nilai akhir sesuai Input Nilai", () => {
  let helper;
  let A;
  let rekap;

  before(async () => {
    // Harus diset sebelum service dinyalakan (dibaca saat modul dimuat).
    process.env.ACADEMIC_SERVICE_URL = await nyalakanAcademicTiruan();
    helper = require("./helper");
    const { nyalakanServer, pool, satu, token } = helper;
    await nyalakanServer();

    const ta = await satu("SELECT id FROM tahun_ajaran WHERE is_active LIMIT 1");
    assert.ok(ta, "Perlu satu tahun ajaran aktif di database");
    d.ta = ta.id;
    const guru = crypto.randomUUID();
    A = token(guru, "guru-mapel");
    const KEPSEK = token(crypto.randomUUID(), "kepala-sekolah");

    d.kelas = (await satu("INSERT INTO kelas (nama_kelas, tingkat) VALUES ('UJI-REKAP X', 'X') RETURNING id")).id;
    d.kta = (await satu("INSERT INTO kelas_tahun_ajaran (kelas_id, tahun_ajaran_id) VALUES ($1, $2) RETURNING id", [d.kelas, ta.id])).id;
    d.s1 = (await satu("INSERT INTO siswa (nisn, nama_lengkap, kelas_id) VALUES ('UJIREKAP1', 'Rekap Satu', $1) RETURNING id", [d.kelas])).id;
    d.s2 = (await satu("INSERT INTO siswa (nisn, nama_lengkap, kelas_id) VALUES ('UJIREKAP2', 'Rekap Dua', $1) RETURNING id", [d.kelas])).id;
    d.mapel = (await satu("INSERT INTO mata_pelajaran (nama_mapel, kelas_id, guru_mapel_id, guru_mapel_nama) VALUES ('Mapel UJI-REKAP', $1, $2, 'Guru Rekap') RETURNING id", [d.kelas, guru])).id;

    // Lewat API Input Nilai, sama seperti guru mengisi nilai.
    const nilai = helper.pemanggil("/api/student/nilai");
    const M = `/pengampu/${d.mapel}`;
    assert.equal((await nilai("PUT", `${M}/konversi-perilaku`, A, { A: 95, B: 85, C: 75, D: 65, E: 55 })).status, 200);
    const ph = await nilai("POST", `${M}/harian`, A, { semester: "ganjil", judul: "UH 1", jenis: "ulangan_harian", tanggal: "2026-11-20" });
    assert.equal(ph.status, 201);
    assert.equal((await nilai("PUT", `/harian/${ph.body.data.id}`, A, { nilai: [{ siswa_id: d.s1, nilai: 70 }] })).status, 200);
    assert.equal((await nilai("PUT", M, A, { semester: "ganjil", nilai: [
      { siswa_id: d.s1, tugas: 80, kuis: 90, uts: 70, uas: 80, praktik: 80, predikat_perilaku: "B" },
      { siswa_id: d.s2, tugas: 85 },
    ] })).status, 200);

    d.tabel = (await nilai("GET", `${M}?semester=ganjil`, A)).body.data;
    const r = await helper.pemanggil("/api/student")("GET", `/rekap-nilai?kelas_id=${d.kelas}&mapel_id=${d.mapel}&tahun_ajaran_id=${ta.id}`, KEPSEK);
    assert.equal(r.status, 200);
    rekap = r.body.data;
  });

  after(async () => {
    const { pool, satu } = helper;
    if (d.mapel) {
      for (const t of ["nilai_siswa", "penilaian_harian", "bobot_nilai", "konversi_perilaku"]) {
        await pool.query(`DELETE FROM ${t} WHERE mapel_id = $1`, [d.mapel]);
      }
      await pool.query("DELETE FROM mata_pelajaran WHERE id = $1", [d.mapel]);
    }
    if (d.kta) await pool.query("DELETE FROM kelas_tahun_ajaran WHERE id = $1", [d.kta]);
    await pool.query("DELETE FROM siswa WHERE nisn LIKE 'UJIREKAP%'");
    await pool.query("DELETE FROM kelas WHERE nama_kelas LIKE 'UJI-REKAP%'");
    academicTiruan?.close();
    const sisa = await satu(
      "SELECT (SELECT COUNT(*) FROM siswa WHERE nisn LIKE 'UJIREKAP%') + (SELECT COUNT(*) FROM kelas WHERE nama_kelas LIKE 'UJI-REKAP%') AS n",
    );
    assert.equal(Number(sisa.n), 0, "Data uji harus bersih");
  });

  const baris = (id) => rekap.find((x) => x.siswa_id === id);

  test("Harian dan Perilaku ikut dikirim", () => {
    const s1 = baris(d.s1);
    assert.equal(Number(s1.rata_harian), 70);
    assert.equal(Number(s1.jumlah_harian_diikuti), 1);
    assert.equal(s1.predikat_perilaku, "B");
    assert.equal(Number(s1.nilai_perilaku), 85);
    assert.equal(s1.nama_lengkap, "Rekap Satu");
    assert.equal(s1.nama_mapel, "Mapel UJI-REKAP");
  });

  test("bobot aktif dikirim, termasuk Harian dan Perilaku", () => {
    const s1 = baris(d.s1);
    assert.equal(Number(s1.bobot_harian), 10);
    assert.equal(Number(s1.bobot_perilaku), 10);
    assert.equal(s1.bobot_default, true);
  });

  test("nilai akhir sama dengan halaman Input Nilai", () => {
    for (const id of [d.s1, d.s2]) {
      const diInput = d.tabel.siswa.find((s) => s.siswa_id === id);
      assert.equal(Number(baris(id).nilai_akhir), Number(diInput.nilai_akhir), `siswa ${id}`);
    }
    // (10*70 + 10*80 + 10*90 + 20*70 + 25*80 + 15*80 + 10*85) / 100 = 78.5
    assert.equal(Number(baris(d.s1).nilai_akhir), 78.5);
  });

  test("komponen yang belum diisi tetap null, bukan 0", () => {
    const s2 = baris(d.s2);
    assert.equal(Number(s2.tugas), 85);
    for (const k of ["rata_harian", "kuis", "uts", "uas", "praktik", "predikat_perilaku", "nilai_perilaku"]) {
      assert.equal(s2[k], null, k);
    }
    assert.equal(Number(s2.nilai_akhir), 85, "hanya Tugas yang dihitung (K-02)");
  });
});
