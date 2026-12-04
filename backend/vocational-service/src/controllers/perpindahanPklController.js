const { QueryTypes } = require("sequelize");
const db = require("../config/db");

// Transaksi memakai sequelize.transaction() terkelola: commit otomatis bila
// fungsinya selesai, rollback otomatis bila melempar error (termasuk Tolak).
const { sequelize } = db;
const pilih = (sql, bind, transaction) => sequelize.query(sql, { bind, transaction, type: QueryTypes.SELECT });

class Tolak extends Error {
  constructor(status, pesan) {
    super(pesan);
    this.status = status;
  }
}

/**
 * Perpindahan lokasi PKL (Sprint 5, K-42).
 *
 * - Data perpindahan permanen: tidak ada ubah/hapus (K-21). Database juga
 *   menolaknya lewat trigger trg_perpindahan_pkl_permanen.
 * - Lokasi tujuan dibuat lebih dulu lewat POST /pkl/lokasi (endpoint lama),
 *   lalu dicatat di sini sebagai perpindahan dari lokasi asal.
 * - `urutan` diberikan otomatis per siswa (1, 2, 3, ...).
 * - Akses (docs/api/openapi.yaml): lihat = vokasi, kepala-sekolah,
 *   waka-sekolah; catat = vokasi.
 */

const ROLE_LIHAT = ["vokasi", "kepala-sekolah", "waka-sekolah"];
const ROLE_CATAT = ["vokasi"];
const PENYETUJU = ["koordinator_pkl", "waka_humas", "kepala_sekolah"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TANGGAL = /^\d{4}-\d{2}-\d{2}$/;

// Waktu dicatat dikembalikan dalam WIB, misalnya "2026-11-27 15:20".
const KOLOM = `
  p.id,
  p.siswa_id,
  p.urutan,
  p.lokasi_asal_id,
  la.nama_perusahaan AS nama_perusahaan_asal,
  p.lokasi_tujuan_id,
  lt.nama_perusahaan AS nama_perusahaan_tujuan,
  TO_CHAR(p.tanggal_pindah, 'YYYY-MM-DD') AS tanggal_pindah,
  p.alasan,
  p.disetujui_oleh,
  p.dokumen_pendukung,
  p.dicatat_oleh,
  TO_CHAR((p.dicatat_pada AT TIME ZONE current_setting('TimeZone')) AT TIME ZONE 'Asia/Jakarta',
          'YYYY-MM-DD HH24:MI') AS dicatat_pada
`;

const DARI = `
  FROM perpindahan_pkl p
  JOIN laporan_lokasi_pkl la ON la.id = p.lokasi_asal_id
  JOIN laporan_lokasi_pkl lt ON lt.id = p.lokasi_tujuan_id
`;

const gagal = (res, status, pesan) =>
  // "error" untuk halaman lama vocational, "message" sesuai openapi
  res.status(status).json({ success: false, message: pesan, error: pesan });

const peranDari = (req) => {
  const roles = req.user?.realm_access?.roles;
  return Array.isArray(roles) ? roles : [];
};

const boleh = (req, daftar) => peranDari(req).some((r) => daftar.includes(r));

const bilanganPositif = (v) => {
  if (v === undefined || v === null || v === "") return null;
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : NaN;
};

const tanggalValid = (v) => {
  if (typeof v !== "string" || !TANGGAL.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
};

const kodeDb = (err) => err?.code || err?.parent?.code || err?.original?.code;

// ── GET /pkl/perpindahan?siswa_id= ────────────────────────────────────────
exports.getPerpindahanPKL = async (req, res) => {
  if (!boleh(req, ROLE_LIHAT)) {
    return gagal(res, 403, "Anda tidak berhak melihat data perpindahan PKL");
  }

  const siswaId = bilanganPositif(req.query.siswa_id);
  if (Number.isNaN(siswaId)) {
    return gagal(res, 400, "siswa_id harus bilangan bulat positif");
  }

  try {
    const params = [];
    let where = "";
    if (siswaId) {
      params.push(siswaId);
      where = "WHERE p.siswa_id = $1";
    }

    const result = await db.query(
      `SELECT ${KOLOM} ${DARI} ${where} ORDER BY p.siswa_id, p.urutan`,
      params,
    );

    return res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error("[getPerpindahanPKL]", err);
    return gagal(res, 500, "Gagal mengambil data perpindahan PKL");
  }
};

// ── POST /pkl/perpindahan ─────────────────────────────────────────────────
exports.createPerpindahanPKL = async (req, res) => {
  if (!boleh(req, ROLE_CATAT)) {
    return gagal(res, 403, "Hanya petugas vokasi yang boleh mencatat perpindahan PKL");
  }

  const body = req.body || {};
  const siswaId = bilanganPositif(body.siswa_id);
  const asalId = bilanganPositif(body.lokasi_asal_id);
  const tujuanId = bilanganPositif(body.lokasi_tujuan_id);
  const alasan = typeof body.alasan === "string" ? body.alasan.trim() : "";
  const dokumen =
    typeof body.dokumen_pendukung === "string" && body.dokumen_pendukung.trim()
      ? body.dokumen_pendukung.trim()
      : null;

  if (!siswaId) return gagal(res, 400, "siswa_id wajib diisi dan harus bilangan bulat positif");
  if (!asalId) return gagal(res, 400, "Lokasi asal wajib dipilih");
  if (!tujuanId) return gagal(res, 400, "Lokasi tujuan wajib dipilih");
  if (asalId === tujuanId) return gagal(res, 400, "Lokasi asal dan tujuan tidak boleh sama");
  if (!tanggalValid(body.tanggal_pindah)) {
    return gagal(res, 400, "Tanggal pindah wajib diisi dengan format YYYY-MM-DD");
  }
  if (!alasan) return gagal(res, 400, "Alasan perpindahan wajib diisi");
  if (!PENYETUJU.includes(body.disetujui_oleh)) {
    return gagal(res, 400, `Pihak penyetuju harus salah satu dari: ${PENYETUJU.join(", ")}`);
  }
  if (dokumen && dokumen.length > 255) {
    return gagal(res, 400, "Path dokumen pendukung terlalu panjang (maksimal 255 karakter)");
  }

  const pencatat = UUID.test(String(req.user?.sub || "")) ? req.user.sub : null;

  try {
    const id = await sequelize.transaction(async (t) => {
      // Satu perpindahan per siswa dalam satu waktu, supaya urutan tidak bentrok.
      await pilih("SELECT pg_advisory_xact_lock(hashtext('perpindahan_pkl'), $1::int)", [siswaId], t);

      const lokasi = await pilih(
        `SELECT id, siswa_id, nama_perusahaan, TO_CHAR(tanggal, 'YYYY-MM-DD') AS tanggal
         FROM laporan_lokasi_pkl WHERE id IN ($1, $2) FOR UPDATE`,
        [asalId, tujuanId],
        t,
      );
      const asal = lokasi.find((l) => Number(l.id) === asalId);
      const tujuan = lokasi.find((l) => Number(l.id) === tujuanId);

      if (!asal) throw new Tolak(404, "Lokasi asal tidak ditemukan");
      if (!tujuan) throw new Tolak(404, "Lokasi tujuan tidak ditemukan");
      if (String(asal.siswa_id) !== String(siswaId) || String(tujuan.siswa_id) !== String(siswaId)) {
        throw new Tolak(400, "Lokasi asal dan tujuan harus milik siswa yang sama");
      }
      if (asal.tanggal && body.tanggal_pindah < asal.tanggal) {
        throw new Tolak(400, `Tanggal pindah tidak boleh sebelum tanggal mulai lokasi asal (${asal.tanggal})`);
      }

      const [dipakai] = await pilih(
        `SELECT
           EXISTS (SELECT 1 FROM perpindahan_pkl WHERE lokasi_asal_id = $1) AS asal_sudah_pindah,
           EXISTS (SELECT 1 FROM perpindahan_pkl WHERE lokasi_asal_id = $2 OR lokasi_tujuan_id = $2) AS tujuan_terpakai`,
        [asalId, tujuanId],
        t,
      );
      if (dipakai.asal_sudah_pindah) {
        throw new Tolak(409, "Lokasi asal sudah pernah dipindahkan. Pilih lokasi PKL siswa yang sedang aktif");
      }
      if (dipakai.tujuan_terpakai) {
        throw new Tolak(409, "Lokasi tujuan sudah tercatat di perpindahan lain");
      }

      const [urutan] = await pilih(
        "SELECT COALESCE(MAX(urutan), 0) + 1 AS berikut FROM perpindahan_pkl WHERE siswa_id = $1",
        [siswaId],
        t,
      );

      const [baru] = await pilih(
        `INSERT INTO perpindahan_pkl
           (siswa_id, lokasi_asal_id, lokasi_tujuan_id, urutan, tanggal_pindah,
            alasan, disetujui_oleh, dokumen_pendukung, dicatat_oleh)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id`,
        [siswaId, asalId, tujuanId, Number(urutan.berikut), body.tanggal_pindah,
          alasan, body.disetujui_oleh, dokumen, pencatat],
        t,
      );
      return baru.id;
    });

    const [hasil] = await pilih(`SELECT ${KOLOM} ${DARI} WHERE p.id = $1`, [id]);

    return res.status(201).json({
      success: true,
      message: "Perpindahan lokasi PKL dicatat",
      data: hasil,
    });
  } catch (err) {
    if (err instanceof Tolak) return gagal(res, err.status, err.message);
    if (kodeDb(err) === "23505") {
      return gagal(res, 409, "Perpindahan ini bentrok dengan data yang baru saja dicatat. Muat ulang lalu coba lagi");
    }
    console.error("[createPerpindahanPKL]", err);
    return gagal(res, 500, "Gagal mencatat perpindahan PKL");
  }
};
