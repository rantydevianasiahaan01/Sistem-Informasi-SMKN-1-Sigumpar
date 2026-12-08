// Uji API BK Sprint 4 (PB-01..03, PB-08): hak akses per role (K-13, K-14,
// AC-09-07), alur status, orang tua, lampiran, surat dan arsip read-only
// (K-11), tanpa hapus (K-12), riwayat aktivitas, dan paging.
// Data uji: akun "uji.api.*", kelas "UJI-BK ...", siswa NISN "UJIBK..";
// semuanya dihapus di akhir.
const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { APP_DIR, nyalakanServer, pool, satu, token, pemanggil } = require("./helper");

const AWALAN = "/api/student/bk";
const kirim = pemanggil(AWALAN);
const d = { akun: {} };
const T = {};
let ta;
let alamat;

const unggah = async (tok, isi, nama, mime, induk) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(induk)) fd.append(k, String(v));
  if (isi) fd.append("file", new Blob([isi], { type: mime }), nama);
  const r = await fetch(`${alamat}${AWALAN}/lampiran`, { method: "POST", headers: { Authorization: `Bearer ${tok}` }, body: fd });
  return { status: r.status, body: await r.json() };
};

const pemanggilanBaru = (o = {}) => ({
  siswa_id: d.a, orang_tua_id: d.ayahA, tanggal_panggilan: "2026-12-01", jam: "09:00",
  tempat: "Ruang BK", kategori: "kehadiran", alasan: "Sering terlambat", ...o,
});

const PDF = Buffer.concat([Buffer.from("%PDF-1.4\n% uji\n"), Buffer.alloc(500, 0x20)]);

describe("API BK", () => {
  before(async () => {
    alamat = await nyalakanServer();
    ta = await satu("SELECT id FROM tahun_ajaran WHERE is_active LIMIT 1");
    assert.ok(ta, "Perlu satu tahun ajaran aktif di database");

    for (const [k, nama] of [["bk", "Guru BK Uji"], ["wali", "Wali Kelas Uji"], ["kepsek", "Kepsek Uji"], ["waka", "Waka Uji"], ["guru", "Guru Mapel Uji"], ["ganda", "Guru BK dan Kepsek Uji"]]) {
      d.akun[k] = (await satu("INSERT INTO users (username, nama_lengkap, password_hash) VALUES ($1, $2, 'bukan-password') RETURNING id", [`uji.api.${k}`, nama])).id;
    }
    d.kelas = (await satu("INSERT INTO kelas (nama_kelas, tingkat, wali_kelas_id) VALUES ('UJI-BK X', 'X', $1) RETURNING id", [d.akun.wali])).id;
    d.kelasLain = (await satu("INSERT INTO kelas (nama_kelas, tingkat) VALUES ('UJI-BK Y', 'X') RETURNING id")).id;
    d.kta = (await satu("INSERT INTO kelas_tahun_ajaran (kelas_id, tahun_ajaran_id, wali_kelas_id) VALUES ($1, $2, $3) RETURNING id", [d.kelas, ta.id, d.akun.wali])).id;
    d.a = (await satu("INSERT INTO siswa (nisn, nama_lengkap, kelas_id) VALUES ('UJIBK001', 'Andreas Uji', $1) RETURNING id", [d.kelas])).id;
    d.l = (await satu("INSERT INTO siswa (nisn, nama_lengkap, kelas_id) VALUES ('UJIBK009', 'Siswa Kelas Lain', $1) RETURNING id", [d.kelasLain])).id;
    d.g = (await satu("INSERT INTO siswa (nisn, nama_lengkap, kelas_id) VALUES ('UJIBK003', 'Siswa Uji Pengaju', $1) RETURNING id", [d.kelas])).id;
    d.ayahA = (await satu("INSERT INTO orang_tua (siswa_id, nama, hubungan, no_hp) VALUES ($1, 'Bapak Andreas', 'ayah', '0812') RETURNING id", [d.a])).id;
    d.ibuL = (await satu("INSERT INTO orang_tua (siswa_id, nama, hubungan) VALUES ($1, 'Ibu Lain', 'ibu') RETURNING id", [d.l])).id;

    T.BK = token(d.akun.bk, "bk");
    T.WALI = token(d.akun.wali, "wali-kelas");
    T.KEPSEK = token(d.akun.kepsek, "kepala-sekolah");
    T.WAKA = token(d.akun.waka, "waka-sekolah");
    T.GURU = token(d.akun.guru, "guru-mapel");
    T.GANDA = token(d.akun.ganda, "bk", "kepala-sekolah");
  });

  after(async () => {
    // Trigger read-only arsip dimatikan SEMENTARA hanya untuk menghapus arsip
    // milik data uji, lalu langsung dinyalakan lagi dalam transaksi yang sama.
    const siswaUji = (await pool.query("SELECT id FROM siswa WHERE nisn LIKE 'UJIBK%'")).rows.map((r) => r.id);
    if (siswaUji.length) {
      const induk = "(SELECT id FROM pemanggilan_ortu WHERE siswa_id = ANY($1::int[]))";
      const indukPd = "(SELECT id FROM pendampingan_ortu WHERE siswa_id = ANY($1::int[]))";
      const indukPg = "(SELECT id FROM pengembalian_siswa WHERE siswa_id = ANY($1::int[]))";
      const milikUji = `pemanggilan_id IN ${induk} OR pendampingan_id IN ${indukPd} OR pengembalian_id IN ${indukPg}`;
      const klien = await pool.connect();
      try {
        await klien.query("BEGIN");
        await klien.query("ALTER TABLE arsip_surat_bk DISABLE TRIGGER trg_arsip_surat_bk_read_only");
        await klien.query(`DELETE FROM arsip_surat_bk WHERE ${milikUji}`, [siswaUji]);
        await klien.query("ALTER TABLE arsip_surat_bk ENABLE TRIGGER trg_arsip_surat_bk_read_only");
        await klien.query("COMMIT");
      } catch (e) {
        await klien.query("ROLLBACK");
        throw e;
      } finally {
        klien.release();
      }
      const lp = await pool.query(`SELECT file_path FROM lampiran_bk WHERE ${milikUji}`, [siswaUji]);
      for (const r of lp.rows) fs.rmSync(path.join(APP_DIR, "uploads", r.file_path), { force: true });
      await pool.query(`DELETE FROM lampiran_bk WHERE ${milikUji}`, [siswaUji]);
      for (const t of ["pemanggilan_ortu", "pendampingan_ortu", "pengembalian_siswa"]) {
        await pool.query(`DELETE FROM ${t} WHERE siswa_id = ANY($1::int[])`, [siswaUji]);
      }
      await pool.query("DELETE FROM siswa_kelas_tahun_ajaran WHERE siswa_id = ANY($1::int[])", [siswaUji]);
      await pool.query("DELETE FROM orang_tua WHERE siswa_id = ANY($1::int[])", [siswaUji]);
    }
    await pool.query("DELETE FROM audit_log WHERE actor_username LIKE 'uji.api.%'");
    await pool.query("DELETE FROM siswa WHERE nisn LIKE 'UJIBK%'");
    if (d.kta) await pool.query("DELETE FROM kelas_tahun_ajaran WHERE kelas_id IN (SELECT id FROM kelas WHERE nama_kelas LIKE 'UJI-BK%')");
    await pool.query("DELETE FROM kelas WHERE nama_kelas LIKE 'UJI-BK%'");
    await pool.query("DELETE FROM users WHERE username LIKE 'uji.api.%'");
    await pool.query("DELETE FROM guru WHERE nip LIKE 'UJI-NIP-%'");

    const trigger = await satu("SELECT tgenabled FROM pg_trigger WHERE tgname = 'trg_arsip_surat_bk_read_only'");
    assert.equal(trigger.tgenabled, "O", "trigger read-only arsip harus aktif lagi");
    const sisa = await satu(
      "SELECT (SELECT COUNT(*) FROM siswa WHERE nisn LIKE 'UJIBK%') + (SELECT COUNT(*) FROM users WHERE username LIKE 'uji.api.%') + (SELECT COUNT(*) FROM kelas WHERE nama_kelas LIKE 'UJI-BK%') + (SELECT COUNT(*) FROM guru WHERE nip LIKE 'UJI-NIP-%') AS n",
    );
    assert.equal(Number(sisa.n), 0, "Data uji harus bersih");
  });

  test("akses dan pencarian siswa: 401 Indonesia, role lain 403, paging, wali kelas ditolak (K-18)", async () => {
    const tanpa = await kirim("GET", "/siswa");
    assert.equal(tanpa.status, 401);
    assert.equal(tanpa.body.message, "Belum login: token tidak ditemukan");
    assert.equal((await kirim("GET", "/siswa", T.GURU)).status, 403);

    const bk = await kirim("GET", "/siswa?cari=Uji&batas=200", T.BK);
    assert.equal(bk.status, 200);
    for (const k of ["halaman", "batas", "total"]) assert.ok(k in bk.body.paging, `paging.${k} ada`);

    // K-18: wali kelas tidak punya akses ke data BK, termasuk siswa kelasnya sendiri.
    assert.equal((await kirim("GET", "/siswa?batas=200", T.WALI)).status, 403);
    assert.equal((await kirim("GET", `/siswa/${d.a}`, T.WALI)).status, 403);
    assert.equal((await kirim("GET", "/pemanggilan", T.WALI)).status, 403);
    assert.equal((await kirim("GET", "/pendampingan", T.WALI)).status, 403);
    assert.equal((await kirim("GET", "/pengembalian", T.WALI)).status, 403);
    assert.equal((await kirim("GET", "/surat", T.WALI)).status, 403);
    // K-18: Waka tidak punya akses BK sama sekali.
    for (const jalur of ["/siswa", `/siswa/${d.a}`, "/pemanggilan", "/pendampingan", "/pengembalian", "/surat"]) {
      assert.equal((await kirim("GET", jalur, T.WAKA)).status, 403, `Waka ${jalur}`);
    }
    // Kepala Sekolah: data BK selain pengajuan pengembalian ditolak.
    for (const jalur of ["/siswa", "/pemanggilan", "/pendampingan", "/surat"]) {
      assert.equal((await kirim("GET", jalur, T.KEPSEK)).status, 403, `Kepsek ${jalur}`);
    }
    assert.equal((await kirim("GET", "/pengembalian", T.KEPSEK)).status, 200, "Kepsek: daftar pengajuan pengembalian");
  });

  test("orang tua: hanya Guru BK, dipakai ulang bila nama sama, validasi", async () => {
    const simpan = (tok, body, id = d.a) => kirim("POST", `/siswa/${id}/orang-tua`, tok, body);
    assert.equal((await simpan(T.WALI, { nama: "Ibu Uji", hubungan: "ibu" })).status, 403, "K-13 wali");
    assert.equal((await simpan(T.KEPSEK, { nama: "Ibu Uji", hubungan: "ibu" })).status, 403);

    const baru = await simpan(T.BK, { nama: "Ibu Andreas", hubungan: "ibu", no_hp: "0813" });
    assert.equal(baru.status, 201);
    const ulang = await simpan(T.BK, { nama: "ibu andreas ", hubungan: "ibu", no_hp: "0899" });
    assert.equal(ulang.status, 200, "nama sama (beda huruf besar) dipakai ulang");
    assert.equal(ulang.body.data.id, baru.body.data.id);
    assert.equal(ulang.body.data.no_hp, "0899");
    assert.equal((await simpan(T.BK, { nama: "Ibu Andreas", hubungan: "wali" })).status, 201, "hubungan lain = orang tua baru");

    assert.equal((await simpan(T.BK, { nama: "X", hubungan: "kakak" })).status, 400);
    assert.equal((await simpan(T.BK, { nama: " ", hubungan: "ayah" })).status, 400);
    assert.equal((await simpan(T.BK, { nama: "Z", hubungan: "ayah" }, 999999999)).status, 404);
  });

  test("pemanggilan: hanya Guru BK membuat (K-13), alur status, terkunci setelah selesai", async () => {
    const pm = await kirim("POST", "/pemanggilan", T.BK, pemanggilanBaru());
    assert.equal(pm.status, 201);
    d.pm = pm.body.data.id;

    assert.equal((await kirim("POST", "/pemanggilan", T.BK, pemanggilanBaru({ orang_tua_id: d.ibuL }))).status, 400, "orang tua milik siswa lain");
    assert.equal((await kirim("POST", "/pemanggilan", T.BK, pemanggilanBaru({ nomor_surat: "N".repeat(61) }))).status, 400, "nomor surat lebih dari 60 karakter");
    assert.equal((await kirim("POST", "/pemanggilan", T.KEPSEK, pemanggilanBaru())).status, 403);
    assert.equal((await kirim("POST", "/pemanggilan", T.WALI, pemanggilanBaru({ kategori: "akademik" }))).status, 403, "K-13 wali untuk kelasnya");
    assert.equal((await kirim("POST", "/pemanggilan", T.WALI, pemanggilanBaru({ siswa_id: d.l, orang_tua_id: null }))).status, 403, "K-13 wali untuk kelas lain");
    assert.equal((await kirim("POST", "/pemanggilan", T.BK, pemanggilanBaru({ siswa_id: d.l, orang_tua_id: null }))).status, 201, "Guru BK untuk kelas mana pun");

    assert.equal((await kirim("PUT", `/pemanggilan/${d.pm}`, T.WALI, { tempat: "Kelas" })).status, 403);
    assert.equal((await kirim("PUT", `/pemanggilan/${d.pm}`, T.BK, { status: "selesai", hasil_pertemuan: "x" })).status, 409, "tidak boleh melompat ke selesai");
    assert.equal((await kirim("PUT", `/pemanggilan/${d.pm}`, T.BK, { status: "hadir" })).status, 200);
    assert.equal((await kirim("PUT", `/pemanggilan/${d.pm}`, T.BK, { status: "selesai", hasil_pertemuan: "Orang tua hadir" })).status, 200);
    assert.equal((await kirim("PUT", `/pemanggilan/${d.pm}`, T.BK, { tempat: "Aula" })).status, 409, "terkunci setelah selesai");
  });

  test("pendampingan: hanya Guru BK membuat, wali kelas tidak bisa melihat (K-18)", async () => {
    const pd = await kirim("POST", "/pendampingan", T.BK, { siswa_id: d.a, jenis: "pembinaan", tanggal: "2026-12-02", topik: "Kedisiplinan" });
    assert.equal(pd.status, 201);
    d.pd = pd.body.data.id;
    assert.equal((await kirim("POST", "/pendampingan", T.WALI, { siswa_id: d.a, jenis: "pembinaan", tanggal: "2026-12-02", topik: "x" })).status, 403);
    assert.equal((await kirim("GET", `/pendampingan/${d.pd}`, T.WALI)).status, 403);
  });

  test("pengembalian: keputusan hanya Kepala Sekolah (K-14, AC-09-07)", async () => {
    const pg = await kirim("POST", "/pengembalian", T.BK, { siswa_id: d.a, jenis: "sementara", tanggal_mulai: "2026-12-07", tanggal_sampai: "2026-12-11", alasan: "Pelanggaran berat" });
    assert.equal(pg.status, 201);
    d.pg = pg.body.data.id;
    assert.equal((await kirim("POST", "/pengembalian", T.BK, { siswa_id: d.a, jenis: "permanen", alasan: "x" })).status, 409, "masih ada yang diajukan");

    const putuskan = (tok, body) => kirim("POST", `/pengembalian/${d.pg}/keputusan`, tok, body);
    assert.equal((await putuskan(T.WAKA, { keputusan: "disetujui" })).status, 403);
    assert.equal((await putuskan(T.BK, { keputusan: "disetujui" })).status, 403);
    assert.equal((await putuskan(T.WALI, { keputusan: "disetujui" })).status, 403);
    assert.equal((await kirim("POST", "/surat", T.BK, { pengembalian_id: d.pg, tanggal_surat: "2026-12-01" })).status, 409, "surat sebelum disetujui");
    assert.equal((await putuskan(T.KEPSEK, { keputusan: "disetujui", catatan_keputusan: "Setuju" })).status, 200);

    const pgL = await kirim("POST", "/pengembalian", T.BK, { siswa_id: d.l, jenis: "permanen", tanggal_mulai: "2026-12-14", alasan: "Pelanggaran berulang" });
    assert.equal(pgL.status, 201);
    d.pgL = pgL.body.data.id;
    assert.equal((await kirim("POST", `/pengembalian/${d.pgL}/keputusan`, T.KEPSEK, { keputusan: "disetujui", catatan_keputusan: "Disetujui" })).status, 200);

    const status = await satu(
      "SELECT skta.status FROM siswa_kelas_tahun_ajaran skta JOIN kelas_tahun_ajaran kta ON kta.id = skta.kelas_tahun_ajaran_id WHERE skta.siswa_id = $1 AND kta.tahun_ajaran_id = $2",
      [d.l, ta.id],
    );
    assert.equal(status?.status, "dikembalikan", "pengembalian permanen mengubah status siswa");
    assert.equal((await kirim("GET", "/siswa?cari=Kelas Lain", T.BK)).body.data.length, 0, "siswa dikembalikan tidak muncul di pencarian");
  });

  test("pengembalian: akun pengaju tidak bisa memutuskan pengajuannya sendiri", async () => {
    const pg = await kirim("POST", "/pengembalian", T.GANDA, { siswa_id: d.g, jenis: "sementara", tanggal_mulai: "2026-12-07", tanggal_sampai: "2026-12-11", alasan: "Uji pengaju" });
    assert.equal(pg.status, 201, "akun ganda boleh mengajukan sebagai Guru BK");
    const putuskan = (tok, body) => kirim("POST", `/pengembalian/${pg.body.data.id}/keputusan`, tok, body);

    for (const body of [{ keputusan: "disetujui" }, { keputusan: "ditolak", catatan_keputusan: "Tolak sendiri" }]) {
      const r = await putuskan(T.GANDA, body);
      assert.equal(r.status, 403, `${body.keputusan} oleh pengaju`);
      assert.equal(r.body.message, "Pengajuan tidak dapat diputuskan oleh akun yang mengajukannya");
    }
    const masih = await satu("SELECT status, diputuskan_oleh FROM pengembalian_siswa WHERE id = $1", [pg.body.data.id]);
    assert.equal(masih.status, "diajukan", "status tidak berubah");
    assert.equal(masih.diputuskan_oleh, null);

    assert.equal((await putuskan(T.KEPSEK, { keputusan: "ditolak", catatan_keputusan: "Diputuskan kepsek lain" })).status, 200, "kepsek lain tetap bisa memutuskan");
  });

  test("lampiran: jenis dicek dari isi, maks 5 MB, hanya Guru BK, tanpa hapus (K-12)", async () => {
    const induk = { pemanggilan_id: d.pm };
    assert.equal((await unggah(T.BK, Buffer.from("<script>x</script>"), "x.pdf", "application/pdf", induk)).status, 400, "HTML menyamar sebagai PDF");
    assert.equal((await unggah(T.BK, Buffer.concat([Buffer.from("%PDF-1.4\n"), Buffer.alloc(6 * 1024 * 1024, 0x20)]), "b.pdf", "application/pdf", induk)).status, 400, "6 MB");
    assert.equal((await unggah(T.WALI, PDF, "s.pdf", "application/pdf", induk)).status, 403);

    const lp = await unggah(T.BK, PDF, "surat.pdf", "application/pdf", induk);
    assert.equal(lp.status, 201);
    const unduh = await fetch(`${alamat}${AWALAN}/lampiran/${lp.body.data.id}`, { headers: { Authorization: `Bearer ${T.WALI}` } });
    assert.equal(unduh.status, 403, "K-18: wali kelas tidak boleh mengunduh lampiran BK");
    const unduhBk = await fetch(`${alamat}${AWALAN}/lampiran/${lp.body.data.id}`, { headers: { Authorization: `Bearer ${T.BK}` } });
    assert.equal(unduhBk.status, 200);
    assert.ok(Buffer.from(await unduhBk.arrayBuffer()).equals(PDF), "isi unduhan sama persis");
    assert.equal((await kirim("DELETE", `/lampiran/${lp.body.data.id}`, T.BK)).status, 404, "tidak ada hapus");
  });

  test("surat: hanya Guru BK (K-13), nomor unik, arsip read-only (K-11)", async () => {
    const pr = await kirim("GET", `/surat/pratinjau?pemanggilan_id=${d.pm}`, T.BK);
    assert.equal(pr.status, 200);
    assert.equal(pr.body.data.penandatangan.jabatan, "Guru BK");
    assert.equal(pr.body.data.nomor_surat_usulan, null, "T-01: nomor surat masih manual");
    assert.equal((await kirim("GET", `/surat/pratinjau?pemanggilan_id=${d.pm}`, T.WALI)).status, 403);
    assert.equal((await kirim("GET", `/surat/pratinjau?pendampingan_id=${d.pd}`, T.WALI)).status, 403);
    assert.equal((await kirim("POST", "/surat", T.KEPSEK, { pemanggilan_id: d.pm, tanggal_surat: "2026-12-01" })).status, 403);
    assert.equal((await kirim("POST", "/surat", T.WALI, { pemanggilan_id: d.pm, tanggal_surat: "2026-11-27" })).status, 403);

    assert.equal((await kirim("POST", "/surat", T.BK, { pemanggilan_id: d.pm, tanggal_surat: "2026-11-27", nomor_surat: "N".repeat(61) })).status, 400, "nomor surat arsip juga maks 60");
    const kolom = await satu("SELECT character_maximum_length AS n FROM information_schema.columns WHERE table_name = 'arsip_surat_bk' AND column_name = 'nomor_surat'");
    assert.equal(kolom.n, 60, "kolom arsip_surat_bk.nomor_surat VARCHAR(60)");

    const nomor = `UJI-BK/${Date.now()}`;
    const ar = await kirim("POST", "/surat", T.BK, { pemanggilan_id: d.pm, tanggal_surat: "2026-11-27", nomor_surat: nomor });
    assert.equal(ar.status, 201);
    d.ar = ar.body.data.id;
    assert.equal((await kirim("POST", "/surat", T.BK, { pemanggilan_id: d.pm, tanggal_surat: "2026-11-27", nomor_surat: nomor })).status, 409, "nomor surat kembar");
    assert.equal((await kirim("POST", "/surat", T.BK, { pengembalian_id: d.pg, tanggal_surat: "2026-12-01" })).status, 201, "surat pengembalian setelah disetujui");
    assert.equal((await kirim("GET", `/surat?siswa_id=${d.a}`, T.KEPSEK)).status, 403, "K-18: arsip surat hanya Guru BK");
    assert.equal((await kirim("GET", `/surat/${d.ar}`, T.WAKA)).status, 403, "K-18: Waka ditolak");
    assert.equal((await kirim("GET", `/surat/${d.ar}`, T.WALI)).status, 403);

    await assert.rejects(pool.query("UPDATE arsip_surat_bk SET nomor_surat = 'x' WHERE id = $1", [d.ar]), "arsip tidak bisa diubah");
    await assert.rejects(pool.query("DELETE FROM arsip_surat_bk WHERE id = $1", [d.ar]), "arsip tidak bisa dihapus");
  });

  test("surat: nama dan NIP penandatangan otomatis dari hak akses (K-17)", async () => {
    const pratinjau = async () => (await kirim("GET", `/surat/pratinjau?pemanggilan_id=${d.pm}`, T.BK)).body.data;

    // Guru BK: akun yang membuat surat; NIP dari Data Guru yang terhubung
    const awal = await pratinjau();
    assert.equal(awal.penandatangan.nama, "Guru BK Uji");
    assert.equal(awal.penandatangan.nip, null, "akun belum terhubung ke Data Guru");
    assert.ok(awal.peringatan_penandatangan.some((p) => p.includes("NIP Guru BK")));
    const guruBk = await satu("INSERT INTO guru (nip, nama_lengkap) VALUES ('UJI-NIP-BK', 'Guru BK Uji') RETURNING id");
    await pool.query("UPDATE users SET guru_id = $1 WHERE id = $2", [guruBk.id, d.akun.bk]);
    const bk = await pratinjau();
    assert.equal(bk.penandatangan.nip, "UJI-NIP-BK");
    assert.ok(!bk.peringatan_penandatangan.some((p) => p.includes("NIP Guru BK")));

    // Kepala Sekolah: hanya akun aktif ber-role kepala-sekolah yang terhubung ke Data Guru.
    // Uji tidak menyentuh akun asli; hasil yang diharapkan bergantung pada jumlah kepala
    // sekolah asli yang sudah ada di database pengembangan.
    const asli = Number((await satu(
      `SELECT COUNT(*) AS n FROM users u
       JOIN user_roles ur ON ur.user_id = u.id
       JOIN roles r ON r.id = ur.role_id AND r.nama = 'kepala-sekolah'
       JOIN guru g ON g.id = u.guru_id
       WHERE u.is_aktif = TRUE AND u.username NOT LIKE 'uji.api.%'`,
    )).n);
    const guruKs = await satu("INSERT INTO guru (nip, nama_lengkap) VALUES ('UJI-NIP-KS', 'Kepsek Uji') RETURNING id");
    await pool.query("UPDATE users SET guru_id = $1 WHERE id = $2", [guruKs.id, d.akun.kepsek]);
    await pool.query("INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE nama = 'kepala-sekolah'", [d.akun.kepsek]);
    const ks = await pratinjau();
    if (asli === 0) {
      assert.deepEqual(ks.kepala_sekolah, { nama: "Kepsek Uji", nip: "UJI-NIP-KS", jabatan: "Kepala Sekolah" });
    } else {
      assert.equal(ks.kepala_sekolah, null, "lebih dari satu kepala sekolah: sistem tidak menebak");
      assert.ok(ks.peringatan_penandatangan.some((p) => p.includes("Lebih dari satu")));
    }

    // Kepala sekolah yang dinonaktifkan tidak dihitung lagi (pergantian pejabat)
    await pool.query("UPDATE users SET is_aktif = FALSE WHERE id = $1", [d.akun.kepsek]);
    const ganti = await pratinjau();
    assert.notEqual(ganti.kepala_sekolah?.nama, "Kepsek Uji");
    await pool.query("UPDATE users SET is_aktif = TRUE WHERE id = $1", [d.akun.kepsek]);

    // Arsip menyimpan nama dan NIP saat diterbitkan, tanpa peringatan pratinjau
    const ar = await kirim("POST", "/surat", T.BK, { pemanggilan_id: d.pm, tanggal_surat: "2026-11-28", nomor_surat: `UJI/K17/${Date.now()}` });
    assert.equal(ar.status, 201);
    assert.equal(ar.body.data.data_surat.penandatangan.nip, "UJI-NIP-BK");
    assert.ok("kepala_sekolah" in ar.body.data.data_surat);
    assert.equal(ar.body.data.data_surat.peringatan_penandatangan, undefined);
  });

  test("selesai dan riwayat aktivitas pengembalian", async () => {
    assert.equal((await kirim("POST", `/pengembalian/${d.pg}/selesai`, T.BK)).status, 200);

    const rw = await kirim("GET", `/pengembalian/${d.pg}/riwayat`, T.BK);
    assert.equal(rw.status, 200);
    assert.deepEqual(
      rw.body.data.map((x) => x.aksi),
      ["ajukan_pengembalian", "pengembalian_disetujui", "terbitkan_surat_bk", "pengembalian_selesai"],
    );
    assert.equal((await kirim("GET", `/pengembalian/${d.pg}/riwayat`, T.KEPSEK)).status, 200);
    assert.equal((await kirim("GET", `/pengembalian/${d.pg}/riwayat`, T.WALI)).status, 403, "K-18: wali kelas ditolak");
    assert.equal((await kirim("GET", `/pengembalian/${d.pgL}/riwayat`, T.WALI)).status, 403, "K-18: wali kelas ditolak");
    assert.equal((await kirim("GET", `/pengembalian/${d.pg}/riwayat`, T.GURU)).status, 403);
    assert.equal((await kirim("GET", "/pengembalian/999999999/riwayat", T.BK)).status, 404);
  });

  test("audit log mencatat tindakan", async () => {
    const { rows } = await pool.query("SELECT DISTINCT aksi FROM audit_log WHERE actor_username LIKE 'uji.api.%'");
    const aksi = rows.map((r) => r.aksi);
    for (const a of ["ajukan_pengembalian", "pengembalian_disetujui", "terbitkan_surat_bk"]) {
      assert.ok(aksi.includes(a), `audit log berisi ${a}`);
    }
  });
});
