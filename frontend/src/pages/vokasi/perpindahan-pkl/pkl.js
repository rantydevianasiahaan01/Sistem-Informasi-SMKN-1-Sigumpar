import { vocationalApi } from "../../../api/vocationalApi";

/**
 * Fungsi bantu PKL: status penempatan dan data perpindahan (K-21).
 *
 * API perpindahan (GET/POST /api/vocational/pkl/perpindahan) dijadwalkan di
 * Sprint 5. Selama belum ada, server menjawab 404 dan halaman menampilkan
 * keadaan kosong; begitu API tersedia, data langsung terbaca tanpa ubah kode.
 */

export const PENYETUJU_PINDAH = [
  { value: "koordinator_pkl", label: "Koordinator PKL" },
  { value: "waka_humas", label: "Waka Humas" },
  { value: "kepala_sekolah", label: "Kepala Sekolah" },
];

export const labelPenyetuju = (v) => PENYETUJU_PINDAH.find((p) => p.value === v)?.label || v || "–";

/** Pesan error dari vocational-service (memakai field "error") atau student-style "message". */
export const pesanError = (err, cadangan) =>
  err?.response?.data?.error || err?.response?.data?.message || cadangan;

/** Ambil semua perpindahan. tersedia=false bila API belum ada (404/501). */
export const ambilPerpindahan = async (params = {}) => {
  try {
    const res = await vocationalApi.getPerpindahanPKL(params);
    return { tersedia: true, data: Array.isArray(res.data?.data) ? res.data.data : [] };
  } catch (err) {
    const kode = err?.response?.status;
    if (kode === 404 || kode === 501) return { tersedia: false, data: [] };
    throw err;
  }
};

const tglSaja = (v) => (v ? String(v).slice(0, 10) : "");

/** Tanggal hari ini (YYYY-MM-DD) menurut peramban. */
export const hariIni = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/**
 * Status PKL satu baris penempatan:
 * - dipindahkan: menjadi lokasi asal sebuah perpindahan
 * - selesai: estimasi tanggal selesai sudah lewat
 * - aktif: selain itu
 */
export const statusLokasi = (lokasi, perpindahan = []) => {
  if (perpindahan.some((p) => String(p.lokasi_asal_id) === String(lokasi.id))) return "dipindahkan";
  const selesai = tglSaja(lokasi.tanggal_selesai);
  if (selesai && selesai < hariIni()) return "selesai";
  return "aktif";
};

export const LABEL_STATUS_LOKASI = {
  aktif: { label: "Aktif", warna: "bg-green-50 text-green-700 border-green-200", titik: "bg-green-500" },
  dipindahkan: { label: "Dipindahkan", warna: "bg-amber-50 text-amber-700 border-amber-200", titik: "bg-amber-500" },
  selesai: { label: "Selesai", warna: "bg-gray-100 text-gray-600 border-gray-200", titik: "bg-gray-400" },
};

/** Jumlah perpindahan per siswa: { [siswa_id]: n } */
export const hitungPindahPerSiswa = (perpindahan = []) => {
  const h = {};
  perpindahan.forEach((p) => {
    const k = String(p.siswa_id);
    h[k] = (h[k] || 0) + 1;
  });
  return h;
};

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/** "2026-11-16" -> "16 Nov 2026" */
export const tanggalPendek = (v) => {
  const t = tglSaja(v);
  if (!t) return "–";
  const [y, m, d] = t.split("-").map(Number);
  return `${String(d).padStart(2, "0")} ${BULAN[m - 1]} ${y}`;
};

/** "10 Okt 2026 – 24 Okt 2026", tanpa akhir = "(berjalan)" */
export const periodeLokasi = (lokasi, { estimasi = false } = {}) => {
  const mulai = tanggalPendek(lokasi.tanggal);
  if (!lokasi.tanggal_selesai) return `${mulai} – sekarang`;
  return `${mulai} – ${tanggalPendek(lokasi.tanggal_selesai)}${estimasi ? " (estimasi)" : ""}`;
};

/** Inisial nama untuk avatar. */
export const inisial = (nama) =>
  String(nama || "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((k) => k[0].toUpperCase())
    .join("");

export const tanggalDari = tglSaja;
