/**
 * Konstanta dan fungsi bantu halaman Input Nilai (Sprint 4).
 * Aturan nilai mengikuti docs/keputusan.md: K-02 (kosong = "–", tidak
 * dihitung), K-03 (bobot default), K-04 (perilaku A–E).
 */

// Komponen bobot, urut seperti di Figma
export const KOMPONEN_BOBOT = [
  { key: "bobot_harian", label: "Harian" },
  { key: "bobot_tugas", label: "Tugas" },
  { key: "bobot_kuis", label: "Kuis" },
  { key: "bobot_uts", label: "UTS" },
  { key: "bobot_uas", label: "UAS" },
  { key: "bobot_praktik", label: "Praktik" },
  { key: "bobot_perilaku", label: "Perilaku" },
];

// Bobot default K-03
export const BOBOT_DEFAULT = {
  bobot_harian: 10,
  bobot_tugas: 10,
  bobot_kuis: 10,
  bobot_uts: 20,
  bobot_uas: 25,
  bobot_praktik: 15,
  bobot_perilaku: 10,
};

// Komponen yang diisi angka langsung di tab Nilai Akademik
export const KOMPONEN_NILAI = [
  { key: "tugas", label: "Tugas", bobot: "bobot_tugas" },
  { key: "kuis", label: "Kuis", bobot: "bobot_kuis" },
  { key: "uts", label: "UTS", bobot: "bobot_uts" },
  { key: "uas", label: "UAS", bobot: "bobot_uas" },
  { key: "praktik", label: "Praktik", bobot: "bobot_praktik" },
];

export const PREDIKAT_PERILAKU = [
  { kode: "A", label: "Sangat Baik" },
  { kode: "B", label: "Baik" },
  { kode: "C", label: "Cukup" },
  { kode: "D", label: "Kurang" },
  { kode: "E", label: "Sangat Kurang" },
];

export const JENIS_HARIAN = [
  { value: "kuis", label: "Kuis" },
  { value: "tugas_harian", label: "Tugas Harian" },
  { value: "ulangan_harian", label: "Ulangan Harian" },
  { value: "lisan", label: "Lisan" },
  { value: "lainnya", label: "Lainnya" },
];

// KKM sesuai desain. Belum ada keputusan tim (pertanyaan terbuka di
// docs/api/daftar-endpoint.md), jadi disimpan di satu tempat ini.
export const KKM = 75;

export const SEMESTER = [
  { value: "ganjil", label: "Ganjil" },
  { value: "genap", label: "Genap" },
];

/** Semester berjalan menurut tanggal: Juli–Desember ganjil, selain itu genap. */
export const semesterBerjalan = () =>
  new Date().getMonth() >= 6 ? "ganjil" : "genap";

export const labelSemester = (s) =>
  SEMESTER.find((x) => x.value === s)?.label || s || "";

const formatAngka = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });

/** Angka untuk ditampilkan; null/kosong jadi "–" (K-02). */
export const tampil = (nilai) =>
  nilai === null || nilai === undefined || nilai === ""
    ? "–"
    : formatAngka.format(Number(nilai));

/** Predikat nilai akhir, sama dengan aturan halaman nilai yang sudah ada. */
export const predikatNilai = (nilai) => {
  if (nilai === null || nilai === undefined) return null;
  const n = Number(nilai);
  if (n >= 90) return "A";
  if (n >= 80) return "B";
  if (n >= 70) return "C";
  if (n >= 60) return "D";
  return "E";
};

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/** "2026-11-03" -> "03 Nov" */
export const tanggalPendek = (teks) => {
  if (!teks) return "";
  const [, b, h] = String(teks).slice(0, 10).split("-");
  return `${h} ${BULAN[Number(b) - 1] || ""}`;
};

/** Waktu ISO -> "17 Nov 2026, 13:46" (zona waktu peramban). */
export const waktuLengkap = (iso) => {
  if (!iso) return "–";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "–";
  const jam = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  return `${String(d.getDate()).padStart(2, "0")} ${BULAN[d.getMonth()]} ${d.getFullYear()}, ${jam}`;
};

/** Hari ini dalam format YYYY-MM-DD (zona waktu peramban). */
export const hariIni = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Inisial nama untuk lingkaran avatar. */
export const inisial = (nama) =>
  String(nama || "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((k) => k[0].toUpperCase())
    .join("");

/**
 * Nilai yang diketik di kotak input -> angka atau null.
 * Mengembalikan undefined bila tidak valid (bukan angka 0–100).
 */
export const bacaInputNilai = (teks) => {
  if (teks === "" || teks === null || teks === undefined) return null;
  const n = Number(String(teks).replace(",", "."));
  if (!Number.isFinite(n) || n < 0 || n > 100) return undefined;
  return Math.round(n * 100) / 100;
};

/** Ringkasan statistik dari daftar siswa (nilai_akhir dari server). */
export const hitungStatistik = (siswa) => {
  const list = Array.isArray(siswa) ? siswa : [];
  const dinilai = list.filter((s) => s.nilai_akhir !== null && s.nilai_akhir !== undefined);
  const angka = dinilai.map((s) => Number(s.nilai_akhir));
  const jumlahTuntas = angka.filter((n) => n >= KKM).length;
  const distribusi = { A: 0, B: 0, C: 0, D: 0, E: 0 };
  angka.forEach((n) => {
    distribusi[predikatNilai(n)] += 1;
  });
  return {
    jumlahSiswa: list.length,
    jumlahDinilai: dinilai.length,
    rataRata: angka.length ? angka.reduce((a, b) => a + b, 0) / angka.length : null,
    tertinggi: angka.length ? Math.max(...angka) : null,
    terendah: angka.length ? Math.min(...angka) : null,
    jumlahTuntas,
    jumlahRemedial: angka.length - jumlahTuntas,
    persenTuntas: angka.length ? Math.round((jumlahTuntas / angka.length) * 100) : null,
    distribusi,
  };
};

/** Nama file aman untuk unduhan. */
export const namaFileAman = (teks) => String(teks || "").replace(/[^a-z0-9]+/gi, "_");
