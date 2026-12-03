// Uji API perpindahan lokasi PKL (Sprint 5, K-21, K-42): hak akses, validasi,
// urutan otomatis, permanen (tanpa ubah/hapus), dan kunci hapus lokasi.
// Data uji: lokasi "UJI-PKL ..." untuk siswa_id fiktif di ujung rentang
// INTEGER (bukan siswa asli); dihapus di akhir.
const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { nyalakanServer, pool, satu, token, pemanggil } = require("./helper");

const kirim = pemanggil("/api/vocational/pkl");
const SISWA = 2147483000 + crypto.randomInt(0, 600);
const SISWA_LAIN = SISWA + 1;
const PETUGAS = crypto.randomUUID();
const T = {};
const L = {};

const lokasiBaru = async (siswaId, nama, tanggal) =>
  (await satu(
    `INSERT INTO laporan_lokasi_pkl (siswa_id, kelas_id, nama_siswa, nama_perusahaan, tanggal)
     VALUES ($1, NULL, 'Siswa UJI-PKL', $2, $3) RETURNING id`,
    [String(siswaId), nama, tanggal],
  )).id;

const pindah = (o = {}) => ({
  siswa_id: SISWA,
  lokasi_asal_id: L.a,
  lokasi_tujuan_id: L.b,
  tanggal_pindah: "2026-11-27",
  alasan: "Divisi tempat PKL ditutup",
  disetujui_oleh: "koordinator_pkl",
  ...o,
});

describe("API perpindahan PKL", () => {
  before(async () => {
    await nyalakanServer();
    T.VOKASI = token(PETUGAS, "vokasi");
    T.KEPSEK = token(crypto.randomUUID(), "kepala-sekolah");
    T.WAKA = token(crypto.randomUUID(), "waka-sekolah");
    T.BK = token(crypto.randomUUID(), "bk");
    T.GURU = token(crypto.randomUUID(), "guru-mapel");

    L.a = await lokasiBaru(SISWA, "UJI-PKL Bengkel A", "2026-11-01");
    L.b = await lokasiBaru(SISWA, "UJI-PKL Bengkel B", "2026-11-27");
    L.c = await lokasiBaru(SISWA, "UJI-PKL Bengkel C", "2026-12-10");
    L.d = await lokasiBaru(SISWA, "UJI-PKL Bengkel D", "2026-12-15");
    L.e = await lokasiBaru(SISWA, "UJI-PKL Bengkel E", "2026-12-15");
    L.bebas = await lokasiBaru(SISWA, "UJI-PKL Tanpa Pindah", "2026-11-01");
    L.lain = await lokasiBaru(SISWA_LAIN, "UJI-PKL Siswa Lain", "2026-11-01");
  });

  after(async () => {
    // Trigger permanen dimatikan SEMENTARA hanya untuk menghapus data uji,
    // lalu langsung dinyalakan lagi dalam transaksi yang sama.
    const ids = await pool.query("SELECT id FROM laporan_lokasi_pkl WHERE nama_perusahaan LIKE 'UJI-PKL%'");
    const lokasi = ids.rows.map((r) => r.id);
    // (pool.connect() di config/db.js tidak menjalankan BEGIN/COMMIT, jadi
    // transaksi memakai sequelize.transaction langsung.)
    await pool.sequelize.transaction(async (transaction) => {
      const jalankan = (sql, bind) => pool.sequelize.query(sql, { bind, transaction });
      await jalankan("ALTER TABLE perpindahan_pkl DISABLE TRIGGER trg_perpindahan_pkl_permanen");
      await jalankan("DELETE FROM perpindahan_pkl WHERE siswa_id IN ($1, $2)", [SISWA, SISWA_LAIN]);
      await jalankan("ALTER TABLE perpindahan_pkl ENABLE TRIGGER trg_perpindahan_pkl_permanen");
    });
    if (lokasi.length) await pool.query(`DELETE FROM laporan_lokasi_pkl WHERE id IN (${lokasi.map(Number).join(",")})`);

    const trigger = await satu("SELECT tgenabled FROM pg_trigger WHERE tgname = 'trg_perpindahan_pkl_permanen'");
    assert.equal(trigger.tgenabled, "O", "trigger permanen harus aktif lagi");
    const sisa = await satu(
      `SELECT (SELECT COUNT(*) FROM laporan_lokasi_pkl WHERE nama_perusahaan LIKE 'UJI-PKL%')
            + (SELECT COUNT(*) FROM perpindahan_pkl WHERE siswa_id IN (${SISWA}, ${SISWA_LAIN})) AS n`,
    );
    assert.equal(Number(sisa.n), 0, "Data uji harus bersih");
  });

  test("hak akses: lihat vokasi/kepsek/waka, catat hanya vokasi", async () => {
    assert.equal((await kirim("GET", "/perpindahan")).status, 401);
    assert.equal((await kirim("GET", "/perpindahan", T.GURU)).status, 403);
    assert.equal((await kirim("GET", "/perpindahan", T.BK)).status, 403);
    for (const tok of [T.VOKASI, T.KEPSEK, T.WAKA]) {
      assert.equal((await kirim("GET", "/perpindahan", tok)).status, 200);
    }
    assert.equal((await kirim("POST", "/perpindahan", T.KEPSEK, pindah())).status, 403);
    assert.equal((await kirim("POST", "/perpindahan", T.WAKA, pindah())).status, 403);
    assert.equal((await kirim("POST", "/perpindahan", T.GURU, pindah())).status, 403);
  });

  test("validasi isian", async () => {
    const coba = async (o, pesan) => {
      const r = await kirim("POST", "/perpindahan", T.VOKASI, pindah(o));
      assert.equal(r.status, 400, pesan);
      assert.equal(r.body.success, false);
      assert.ok(r.body.message && r.body.error, "pesan ada di message dan error");
      return r;
    };
    const sama = await coba({ lokasi_tujuan_id: L.a }, "asal = tujuan");
    assert.equal(sama.body.message, "Lokasi asal dan tujuan tidak boleh sama");
    await coba({ siswa_id: "abc" }, "siswa_id bukan angka");
    await coba({ lokasi_asal_id: null }, "tanpa lokasi asal");
    await coba({ tanggal_pindah: "2026-02-30" }, "tanggal tidak ada");
    await coba({ tanggal_pindah: "27/11/2026" }, "format tanggal salah");
    await coba({ alasan: "   " }, "alasan kosong");
    await coba({ disetujui_oleh: "guru_bk" }, "penyetuju tidak dikenal");
    await coba({ lokasi_tujuan_id: L.lain }, "lokasi milik siswa lain");
    await coba({ tanggal_pindah: "2026-10-31" }, "sebelum tanggal mulai lokasi asal");
    assert.equal((await kirim("GET", "/perpindahan?siswa_id=abc", T.VOKASI)).status, 400);
  });

  test("lokasi tidak ditemukan: 404", async () => {
    assert.equal((await kirim("POST", "/perpindahan", T.VOKASI, pindah({ lokasi_tujuan_id: 2147483600 }))).status, 404);
    assert.equal((await kirim("POST", "/perpindahan", T.VOKASI, pindah({ lokasi_asal_id: 2147483600 }))).status, 404);
  });

  test("perpindahan pertama: urutan 1, nama perusahaan, pencatat, waktu WIB", async () => {
    const r = await kirim("POST", "/perpindahan", T.VOKASI, pindah());
    assert.equal(r.status, 201);
    const p = r.body.data;
    assert.equal(p.urutan, 1);
    assert.equal(p.siswa_id, SISWA);
    assert.equal(p.nama_perusahaan_asal, "UJI-PKL Bengkel A");
    assert.equal(p.nama_perusahaan_tujuan, "UJI-PKL Bengkel B");
    assert.equal(p.tanggal_pindah, "2026-11-27");
    assert.equal(p.disetujui_oleh, "koordinator_pkl");
    assert.equal(p.dicatat_oleh, PETUGAS);
    assert.match(p.dicatat_pada, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
  });

  test("lokasi yang sudah dipakai ditolak: 409", async () => {
    const asalLagi = await kirim("POST", "/perpindahan", T.VOKASI, pindah({ lokasi_tujuan_id: L.c }));
    assert.equal(asalLagi.status, 409, "lokasi asal sudah pernah dipindahkan");
    const tujuanLagi = await kirim("POST", "/perpindahan", T.VOKASI, pindah({ lokasi_asal_id: L.bebas, lokasi_tujuan_id: L.b, tanggal_pindah: "2026-12-01" }));
    assert.equal(tujuanLagi.status, 409, "lokasi tujuan sudah tercatat");
  });

  test("perpindahan kedua: urutan 2 dan riwayat berurutan", async () => {
    const r = await kirim("POST", "/perpindahan", T.VOKASI, pindah({ lokasi_asal_id: L.b, lokasi_tujuan_id: L.c, tanggal_pindah: "2026-12-10", disetujui_oleh: "kepala_sekolah" }));
    assert.equal(r.status, 201);
    assert.equal(r.body.data.urutan, 2);

    const rw = await kirim("GET", `/perpindahan?siswa_id=${SISWA}`, T.KEPSEK);
    assert.equal(rw.status, 200);
    assert.deepEqual(rw.body.data.map((x) => x.urutan), [1, 2]);
    assert.deepEqual(rw.body.data.map((x) => x.nama_perusahaan_tujuan), ["UJI-PKL Bengkel B", "UJI-PKL Bengkel C"]);

    const semua = await kirim("GET", "/perpindahan", T.VOKASI);
    assert.ok(semua.body.data.filter((x) => x.siswa_id === SISWA).length === 2, "muncul juga tanpa filter");
  });

  test("dua permintaan bersamaan dari lokasi yang sama: hanya satu yang dicatat", async () => {
    const isi = (tujuan) => pindah({ lokasi_asal_id: L.c, lokasi_tujuan_id: tujuan, tanggal_pindah: "2026-12-15" });
    const hasil = await Promise.all([kirim("POST", "/perpindahan", T.VOKASI, isi(L.d)), kirim("POST", "/perpindahan", T.VOKASI, isi(L.e))]);
    assert.deepEqual(hasil.map((r) => r.status).sort(), [201, 409]);
    assert.equal(hasil.find((r) => r.status === 201).body.data.urutan, 3);
  });

  test("K-21 permanen: tidak ada ubah/hapus lewat API maupun database", async () => {
    const id = (await satu("SELECT id FROM perpindahan_pkl WHERE siswa_id = $1 AND urutan = 1", [SISWA])).id;
    assert.equal((await kirim("PUT", `/perpindahan/${id}`, T.VOKASI, { alasan: "x" })).status, 404);
    assert.equal((await kirim("DELETE", `/perpindahan/${id}`, T.VOKASI)).status, 404);
    await assert.rejects(pool.query("UPDATE perpindahan_pkl SET alasan = 'x' WHERE id = $1", [id]));
    await assert.rejects(pool.query("DELETE FROM perpindahan_pkl WHERE id = $1", [id]));
  });

  test("hapus lokasi: ditolak bila tercatat di perpindahan, boleh bila tidak", async () => {
    const terpakai = await kirim("DELETE", `/lokasi/${L.a}`, T.VOKASI);
    assert.equal(terpakai.status, 409);
    assert.match(terpakai.body.error, /riwayat perpindahan/);
    assert.equal((await kirim("DELETE", `/lokasi/${L.bebas}`, T.VOKASI)).status, 200);
  });
});
