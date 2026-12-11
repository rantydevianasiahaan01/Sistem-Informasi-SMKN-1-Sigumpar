// Uji WHITE BOX oleh SQA (QA-TP-001 Bab 4.2).
// Setiap test case dirancang dari struktur kode (control flow graph, basis path,
// condition coverage, loop testing). Nama tes = ID test case di Unit_Test_Log.
//
// Unit yang diuji:
//   WB-NIL  parseNilaiBolehKosong + parseAngka0sd100   inputNilaiController.js  V(G)=4
//   WB-AKS  ambilGuruId                                 inputNilaiController.js  V(G)=3
//   WB-LOOP perulangan body.nilai di simpanNilai        inputNilaiController.js  loop
//   WB-BKW  pastikanBolehMenulis (+ ambilKonteks)       bkController.js          V(G)=3
//   WB-TTD  ambilPenandatangan                          bkController.js          V(G)=5
//
// Data uji memakai awalan "UJI-WB" / "uji.wb." dan dihapus di akhir.
// Jalankan di laptop/database pengembangan, BUKAN di server sekolah.
const { describe, test, before, after, mock } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const jwt = require("jsonwebtoken");
const { nyalakanServer, pool, satu, token, pemanggil } = require("./helper");

const nilaiApi = pemanggil("/api/student/nilai");
const bkApi = pemanggil("/api/student/bk");
const G = "ganjil";
const d = {};
const T = {};
let M;

const simpan = (tok, nilai) => nilaiApi("PUT", M, tok, { semester: G, nilai });
const utsTersimpan = async () =>
  (await satu("SELECT uts FROM nilai_siswa WHERE siswa_id = $1 AND mapel_id = $2", [d.s1, d.mapel]))?.uts;

describe("White box SQA", () => {
  before(async () => {
    await nyalakanServer();
    const ta = await satu("SELECT id FROM tahun_ajaran WHERE is_active LIMIT 1");
    assert.ok(ta, "Perlu satu tahun ajaran aktif di database");

    // Input Nilai
    const guru = crypto.randomUUID();
    T.GURU = token(guru, "guru-mapel");
    T.WALI = token(guru, "wali-kelas");
    d.kelas = (await satu("INSERT INTO kelas (nama_kelas, tingkat) VALUES ('UJI-WB X', 'X') RETURNING id")).id;
    d.s1 = (await satu("INSERT INTO siswa (nisn, nama_lengkap, kelas_id) VALUES ('UJIWB001', 'WB Siswa Satu', $1) RETURNING id", [d.kelas])).id;
    d.s2 = (await satu("INSERT INTO siswa (nisn, nama_lengkap, kelas_id) VALUES ('UJIWB002', 'WB Siswa Dua', $1) RETURNING id", [d.kelas])).id;
    d.mapel = (await satu(
      "INSERT INTO mata_pelajaran (nama_mapel, kelas_id, guru_mapel_id, guru_mapel_nama) VALUES ('Mapel UJI-WB', $1, $2, 'Guru WB') RETURNING id",
      [d.kelas, guru],
    )).id;
    M = `/pengampu/${d.mapel}`;

    // BK
    d.bk = (await satu("INSERT INTO users (username, nama_lengkap, password_hash) VALUES ('uji.wb.bk', 'Guru BK WB', 'bukan-password') RETURNING id")).id;
    d.ks = (await satu("INSERT INTO users (username, nama_lengkap, password_hash) VALUES ('uji.wb.kepsek', 'Kepsek WB', 'bukan-password') RETURNING id")).id;
    T.BK = token(d.bk, "bk");
    T.KEPSEK = token(d.ks, "kepala-sekolah");
    T.BK_WALI = token(d.bk, "wali-kelas");
    d.ortu = (await satu("INSERT INTO orang_tua (siswa_id, nama, hubungan) VALUES ($1, 'Bapak WB', 'ayah') RETURNING id", [d.s1])).id;
    const pm = await bkApi("POST", "/pemanggilan", T.BK, {
      siswa_id: d.s1, orang_tua_id: d.ortu, tanggal_panggilan: "2026-12-01", jam: "09:00",
      tempat: "Ruang BK", kategori: "kehadiran", alasan: "Uji white box",
    });
    assert.equal(pm.status, 201, `persiapan pemanggilan: ${pm.body.message}`);
    d.pm = pm.body.data.id;
  });

  after(async () => {
    mock.restoreAll();
    await pool.query("DELETE FROM nilai_siswa WHERE mapel_id = $1", [d.mapel]);
    await pool.query("DELETE FROM mata_pelajaran WHERE id = $1", [d.mapel]);
    await pool.query("DELETE FROM pemanggilan_ortu WHERE siswa_id IN ($1, $2)", [d.s1, d.s2]);
    await pool.query("DELETE FROM orang_tua WHERE siswa_id IN ($1, $2)", [d.s1, d.s2]);
    await pool.query("DELETE FROM siswa WHERE nisn LIKE 'UJIWB%'");
    await pool.query("DELETE FROM kelas WHERE id = $1", [d.kelas]);
    await pool.query("DELETE FROM users WHERE username LIKE 'uji.wb.%'");
  });

  // ─── WB-NIL: validasi nilai komponen, V(G) = 3 keputusan + 1 = 4 jalur ───
  // K1: nilai === null || nilai === ""                         (parseNilaiBolehKosong)
  // K2: nilai === null || nilai === undefined || nilai === ""  (parseAngka0sd100)
  // K3: !Number.isFinite(angka) || angka < 0 || angka > 100    (parseAngka0sd100)
  describe("WB-NIL validasi nilai (basis path + condition coverage)", () => {
    test("WB-NIL-01 J1 K1 benar: uts null → 200, tersimpan kosong", async () => {
      assert.equal((await simpan(T.GURU, [{ siswa_id: d.s1, uts: null }])).status, 200);
      assert.equal(await utsTersimpan(), null);
    });
    test("WB-NIL-02 J1 K1 benar: uts \"\" → 200, tersimpan kosong", async () => {
      assert.equal((await simpan(T.GURU, [{ siswa_id: d.s1, uts: "" }])).status, 200);
      assert.equal(await utsTersimpan(), null);
    });
    test("WB-NIL-03 J2 K2 benar: bobot_harian tidak dikirim → 400 wajib diisi", async () => {
      const r = await nilaiApi("PUT", `${M}/bobot`, T.GURU, { semester: G, bobot_tugas: 20, bobot_kuis: 10, bobot_uts: 20, bobot_uas: 30, bobot_praktik: 10 });
      assert.equal(r.status, 400);
      assert.equal(r.body.message, "bobot_harian wajib diisi");
    });
    for (const [id, v, kondisi] of [
      ["WB-NIL-04", "abc", "!isFinite"],
      ["WB-NIL-05", "Infinity", "!isFinite"],
      ["WB-NIL-06", -0.01, "angka < 0"],
      ["WB-NIL-07", 100.01, "angka > 100"],
    ]) {
      test(`${id} J3 ${kondisi} benar: uts ${JSON.stringify(v)} → 400`, async () => {
        const r = await simpan(T.GURU, [{ siswa_id: d.s1, uts: v }]);
        assert.equal(r.status, 400);
        assert.equal(r.body.message, "Baris 1: uts harus angka 0 sampai 100");
      });
    }
    for (const [id, v, hasil, ket] of [
      ["WB-NIL-08", 0, "0.00", "batas bawah"],
      ["WB-NIL-09", 100, "100.00", "batas atas"],
      ["WB-NIL-10", 85.456, "85.46", "pembulatan"],
    ]) {
      test(`${id} J4 semua salah (${ket}): uts ${v} → 200, tersimpan ${hasil}`, async () => {
        assert.equal((await simpan(T.GURU, [{ siswa_id: d.s1, uts: v }])).status, 200);
        assert.equal(await utsTersimpan(), hasil);
      });
    }
  });

  // ─── WB-AKS: ambilGuruId, V(G) = 2 + 1 = 3 ───
  describe("WB-AKS hak akses nilai (basis path)", () => {
    test("WB-AKS-01 J1 token tanpa sub → 401", async () => {
      const tanpaSub = jwt.sign({ realm_access: { roles: ["guru-mapel"] } }, "kunci-uji-bukan-rahasia");
      const r = await nilaiApi("GET", "/pengampu", tanpaSub);
      assert.equal(r.status, 401);
      assert.equal(r.body.message, "Akun tidak terbaca dari token");
    });
    test("WB-AKS-02 J2 role bukan guru-mapel → 403", async () => {
      const r = await nilaiApi("GET", "/pengampu", T.WALI);
      assert.equal(r.status, 403);
      assert.equal(r.body.message, "Hanya guru mapel yang boleh mengakses nilai");
    });
    test("WB-AKS-03 J3 role guru-mapel → 200", async () => {
      assert.equal((await nilaiApi("GET", "/pengampu", T.GURU)).status, 200);
    });
  });

  // ─── WB-LOOP: perulangan body.nilai (0, 1, 2, maksimum 200, maksimum + 1) ───
  describe("WB-LOOP perulangan daftar nilai (loop testing)", () => {
    const banyak = (n) => Array.from({ length: n }, (_, i) => ({ siswa_id: 900000 + i, uts: 80 }));
    test("WB-LOOP-01 0 kali → 400 daftar kosong", async () => {
      const r = await simpan(T.GURU, []);
      assert.equal(r.status, 400);
      assert.equal(r.body.message, "nilai wajib berupa daftar dan tidak boleh kosong");
    });
    test("WB-LOOP-02 1 kali → 200", async () => {
      assert.equal((await simpan(T.GURU, [{ siswa_id: d.s1, uts: 75 }])).status, 200);
    });
    test("WB-LOOP-03 2 kali → 200", async () => {
      assert.equal((await simpan(T.GURU, [{ siswa_id: d.s1, uts: 76 }, { siswa_id: d.s2, uts: 77 }])).status, 200);
    });
    test("WB-LOOP-04 2 kali, siswa sama → 400 dikirim lebih dari sekali", async () => {
      const r = await simpan(T.GURU, [{ siswa_id: d.s1, uts: 70 }, { siswa_id: d.s1, uts: 71 }]);
      assert.equal(r.status, 400);
      assert.match(r.body.message, /dikirim lebih dari sekali/);
    });
    test("WB-LOOP-05 maksimum 200 → lolos batas jumlah (ditolak karena siswa fiktif)", async () => {
      const r = await simpan(T.GURU, banyak(200));
      assert.equal(r.status, 400);
      assert.match(r.body.message, /tidak terdaftar aktif/);
    });
    test("WB-LOOP-06 maksimum + 1 = 201 → 400 batas jumlah", async () => {
      const r = await simpan(T.GURU, banyak(201));
      assert.equal(r.status, 400);
      assert.equal(r.body.message, "Paling banyak 200 siswa per penyimpanan");
    });
  });

  // ─── WB-BKW: ambilKonteks + pastikanBolehMenulis ───
  describe("WB-BKW hak menulis BK (basis path)", () => {
    const tulis = (tok) => bkApi("POST", `/siswa/${d.s2}/orang-tua`, tok, { nama: "Ibu WB", hubungan: "ibu" });
    test("WB-BKW-01 peran kepsek → 403 hanya memutuskan", async () => {
      const r = await tulis(T.KEPSEK);
      assert.equal(r.status, 403);
      assert.equal(r.body.message, "Kepala Sekolah hanya dapat memutuskan pengajuan pengembalian");
    });
    test("WB-BKW-02 peran bk → 201 tersimpan", async () => {
      assert.equal((await tulis(T.BK)).status, 201);
    });
    test("WB-BKW-03 role lain (wali-kelas) → 403 dari ambilKonteks; cabang ke-2 pastikanBolehMenulis tidak terjangkau", async () => {
      const r = await tulis(T.BK_WALI);
      assert.equal(r.status, 403);
      assert.equal(r.body.message, "Data BK hanya dapat diakses oleh Guru BK");
    });
  });

  // ─── WB-TTD: ambilPenandatangan, V(G) = 4 + 1 = 5 ───
  // D1: !nipGuruBk   D2: kepsek.rows.length === 1   D3: !kepalaSekolah.nip   D4: kepsek.rows.length === 0
  // Hasil query NIP dikendalikan dengan mock supaya setiap jalur bisa dipaksa,
  // tanpa mengubah data guru/kepala sekolah asli di database.
  describe("WB-TTD penandatangan surat BK (basis path, mock query)", () => {
    const asli = pool.query.bind(pool);
    const pratinjau = async (nipBk, daftarKepsek) => {
      const m = mock.method(pool, "query", (sql, params) => {
        const teks = typeof sql === "string" ? sql : sql?.text || "";
        if (teks.includes("r.nama = 'kepala-sekolah'")) return Promise.resolve({ rows: daftarKepsek });
        if (teks.includes("LEFT JOIN guru g ON g.id = u.guru_id WHERE u.id")) return Promise.resolve({ rows: [{ nip: nipBk }] });
        return asli(sql, params);
      });
      try {
        const r = await bkApi("GET", `/surat/pratinjau?pemanggilan_id=${d.pm}`, T.BK);
        assert.equal(r.status, 200, r.body.message);
        return r.body.data;
      } finally {
        m.mock.restore();
      }
    };
    const KS = (nip) => ({ nama_lengkap: "Kepsek WB", nip });

    test("WB-TTD-01 J1 NIP BK ada, 1 kepsek ber-NIP → tanpa peringatan", async () => {
      const s = await pratinjau("1980BK", [KS("1970KS")]);
      assert.equal(s.penandatangan.nip, "1980BK");
      assert.deepEqual(s.kepala_sekolah, { nama: "Kepsek WB", nip: "1970KS", jabatan: "Kepala Sekolah" });
      assert.deepEqual(s.peringatan_penandatangan, []);
    });
    test("WB-TTD-02 J2 D1 benar: NIP BK kosong → peringatan NIP Guru BK", async () => {
      const s = await pratinjau(null, [KS("1970KS")]);
      assert.equal(s.penandatangan.nip, null);
      assert.ok(s.peringatan_penandatangan.some((p) => p.startsWith("NIP Guru BK belum ada")));
    });
    test("WB-TTD-03 J2 kondisi nipAtauNull: NIP BK berisi spasi → dianggap kosong", async () => {
      const s = await pratinjau("   ", [KS("1970KS")]);
      assert.equal(s.penandatangan.nip, null);
    });
    test("WB-TTD-04 J3 D3 benar: 1 kepsek tanpa NIP → peringatan NIP Kepala Sekolah", async () => {
      const s = await pratinjau("1980BK", [KS(null)]);
      assert.equal(s.kepala_sekolah.nip, null);
      assert.ok(s.peringatan_penandatangan.includes("NIP Kepala Sekolah belum diisi di Data Guru."));
    });
    test("WB-TTD-05 J4 D4 benar: 0 kepsek → kepala_sekolah null", async () => {
      const s = await pratinjau("1980BK", []);
      assert.equal(s.kepala_sekolah, null);
      assert.ok(s.peringatan_penandatangan.some((p) => p.startsWith("Belum ada guru dengan hak akses Kepala Sekolah")));
    });
    test("WB-TTD-06 J5 D2 dan D4 salah: 2 kepsek → kepala_sekolah null", async () => {
      const s = await pratinjau("1980BK", [KS("1"), KS("2")]);
      assert.equal(s.kepala_sekolah, null);
      assert.ok(s.peringatan_penandatangan.some((p) => p.startsWith("Lebih dari satu guru")));
    });
  });
});
