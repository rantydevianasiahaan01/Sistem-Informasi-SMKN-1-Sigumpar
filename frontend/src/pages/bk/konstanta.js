/**
 * Konstanta dan fungsi bantu modul BK (Sprint 4).
 * Nilai pilihan mengikuti API (docs/api/openapi.yaml), label mengikuti Figma.
 */

export const KATEGORI_BK = [
  { value: "akademik", label: "Akademik / nilai", pendek: "Akademik" },
  { value: "kedisiplinan", label: "Kedisiplinan", pendek: "Kedisiplinan" },
  { value: "kehadiran", label: "Kehadiran / bolos", pendek: "Kehadiran" },
  { value: "perilaku", label: "Perilaku / sikap", pendek: "Perilaku" },
  { value: "lainnya", label: "Lainnya", pendek: "Lainnya" },
];

export const HUBUNGAN = [
  { value: "ayah", label: "Ayah" },
  { value: "ibu", label: "Ibu" },
  { value: "wali", label: "Wali" },
];

export const STATUS_PANGGILAN = [
  { value: "dijadwalkan", label: "Dijadwalkan" },
  { value: "hadir", label: "Hadir" },
  { value: "tidak_hadir", label: "Tidak Hadir" },
  { value: "dijadwal_ulang", label: "Dijadwal Ulang" },
  { value: "selesai", label: "Selesai" },
];

export const JENIS_PENDAMPINGAN = [
  { value: "pendampingan", label: "Pendampingan orang tua", pendek: "Pendampingan" },
  { value: "pembinaan", label: "Pembinaan orang tua", pendek: "Pembinaan" },
];

export const STATUS_PENDAMPINGAN = [
  { value: "masih_berjalan", label: "Masih Berjalan" },
  { value: "selesai", label: "Selesai" },
];

export const JENIS_PENGEMBALIAN = [
  { value: "sementara", label: "Sementara (dibina orang tua)", pendek: "Sementara" },
  { value: "permanen", label: "Permanen", pendek: "Permanen" },
];

export const STATUS_PENGEMBALIAN = [
  { value: "diajukan", label: "Diajukan" },
  { value: "disetujui", label: "Disetujui" },
  { value: "ditolak", label: "Ditolak" },
  { value: "selesai", label: "Selesai" },
];

// Warna lencana status pengembalian (Figma)
export const WARNA_STATUS_PENGEMBALIAN = {
  diajukan: "bg-amber-50 border-amber-200 text-amber-700",
  disetujui: "bg-green-50 border-green-200 text-green-700",
  ditolak: "bg-red-50 border-red-200 text-red-700",
  selesai: "bg-blue-50 border-blue-200 text-blue-700",
};

/** Jumlah hari dari mulai sampai akhir (termasuk keduanya). */
export const lamaHari = (mulai, sampai) => {
  if (!mulai || !sampai) return null;
  const a = new Date(`${mulai}T00:00:00`);
  const b = new Date(`${sampai}T00:00:00`);
  return Math.round((b - a) / 86400000) + 1;
};

// Perpindahan status yang diizinkan API (sama dengan ALUR_STATUS_PANGGILAN di server)
export const ALUR_STATUS_PANGGILAN = {
  dijadwalkan: ["hadir", "tidak_hadir", "dijadwal_ulang"],
  dijadwal_ulang: ["hadir", "tidak_hadir", "dijadwal_ulang"],
  tidak_hadir: ["dijadwal_ulang", "selesai"],
  hadir: ["selesai"],
  selesai: [],
};

export const labelDari = (daftar, value) => daftar.find((x) => x.value === value)?.label || value || "–";

export const labelKategori = (value) => KATEGORI_BK.find((x) => x.value === value)?.pendek || value || "–";

export const labelHubungan = (value) => labelDari(HUBUNGAN, value);

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const BULAN_PENDEK = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

const bacaTanggal = (teks) => {
  if (!teks) return null;
  const [t, b, h] = String(teks).slice(0, 10).split("-").map(Number);
  if (!t || !b || !h) return null;
  return new Date(t, b - 1, h);
};

/** "2026-11-20" -> "20 Nov 2026" */
export const tanggalPendek = (teks) => {
  const d = bacaTanggal(teks);
  return d ? `${String(d.getDate()).padStart(2, "0")} ${BULAN_PENDEK[d.getMonth()]} ${d.getFullYear()}` : "–";
};

/** "2026-11-20" -> "20 November 2026" */
export const tanggalPanjang = (teks) => {
  const d = bacaTanggal(teks);
  return d ? `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}` : "–";
};

/** "2026-11-20" -> "Jumat, 20 November 2026" */
export const hariTanggal = (teks) => {
  const d = bacaTanggal(teks);
  return d ? `${HARI[d.getDay()]}, ${tanggalPanjang(teks)}` : "–";
};

/** Hari ini dalam format YYYY-MM-DD (zona waktu peramban). */
export const hariIni = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/**
 * Periode bawaan filter riwayat: mulai awal bulan berjalan, tanpa batas
 * akhir, supaya jadwal yang akan datang (mis. panggilan minggu depan) tetap
 * terlihat.
 */
export const periodeBulanIni = () => {
  const d = new Date();
  return { dari: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`, sampai: "" };
};

/**
 * Angka kartu status di atas tabel riwayat BK (Sprint 5).
 *
 * - ringkasan: field `ringkasan` dari API. Jumlahnya dihitung server dari
 *   semua data, tidak terbatas 200 baris yang dimuat halaman.
 * - baris: data yang lolos saringan halaman, dipakai sebagai cadangan.
 * - dariServer(status): true bila saringan halaman untuk status itu sama
 *   dengan saringan yang dipakai server, jadi angka ringkasan boleh dipakai.
 *   Saringan yang hanya ada di peramban (kelas, pencarian) membuat angka
 *   dihitung dari baris supaya tetap cocok dengan isi tabel.
 *
 * Hasil: { "": total, <status>: n, ... }
 */
export const hitungKartuStatus = (daftarStatus, baris, ringkasan, dariServer = () => true) => {
  const hasil = {};
  let total = 0;
  daftarStatus.forEach(({ value }) => {
    const n =
      ringkasan && dariServer(value)
        ? Number(ringkasan[value] || 0)
        : baris.filter((p) => p.status === value).length;
    hasil[value] = n;
    total += n;
  });
  hasil[""] = total;
  return hasil;
};

/** Inisial nama untuk lingkaran avatar. */
export const inisial = (nama) =>
  String(nama || "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((k) => k[0].toUpperCase())
    .join("");

/** Teks kosong -> null, selain itu dipangkas. */
export const teksAtauNull = (teks) => {
  const t = String(teks ?? "").trim();
  return t || null;
};

export const MAKS_LAMPIRAN = 5 * 1024 * 1024;
export const JENIS_LAMPIRAN = ["application/pdf", "image/png", "image/jpeg"];

/** "Rosmaida Simbolon (Ibu)" untuk panel data surat. */
export const tujuanSurat = (ortu) => (ortu ? `${ortu.nama} (${labelHubungan(ortu.hubungan)})` : "–");

/** "24 Nov – 08 Des 2026" */
export const periodePendek = (p) => {
  if (!p.tanggal_mulai) return "—";
  if (!p.tanggal_sampai) return `Mulai ${tanggalPendek(p.tanggal_mulai)}`;
  const [a, b] = [tanggalPendek(p.tanggal_mulai), tanggalPendek(p.tanggal_sampai)];
  return a.slice(-4) === b.slice(-4) ? `${a.slice(0, -5)} – ${b}` : `${a} – ${b}`;
};

/**
 * Waktu dari server berbentuk "YYYY-MM-DD HH:MM" dalam UTC (database berjalan
 * di UTC). Diubah ke zona waktu peramban: "30 Nov 2026, 11:54".
 */
export const waktuLokal = (teks) => {
  if (!teks) return "–";
  const d = new Date(`${String(teks).replace(" ", "T")}:00Z`);
  if (Number.isNaN(d.getTime())) return teks;
  const jam = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  return `${String(d.getDate()).padStart(2, "0")} ${BULAN_PENDEK[d.getMonth()]} ${d.getFullYear()}, ${jam}`;
};
