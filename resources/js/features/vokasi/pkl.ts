import type { LokasiPkl, StatusLokasi } from './api';

/** Fungsi bantu PKL & UKK, dipindahkan dari `vokasi/perpindahan-pkl/pkl.js` dan halaman nilai lama. */

export const PENYETUJU_PINDAH = [
    { value: 'koordinator_pkl', label: 'Koordinator PKL' },
    { value: 'waka_humas', label: 'Waka Humas' },
    { value: 'kepala_sekolah', label: 'Kepala Sekolah' },
];

export const labelPenyetuju = (v: string): string => PENYETUJU_PINDAH.find((p) => p.value === v)?.label ?? (v || '–');

export const LABEL_STATUS_LOKASI: Record<StatusLokasi, { label: string; warna: string; titik: string }> = {
    aktif: { label: 'Aktif', warna: 'bg-green-50 text-green-700 border-green-200', titik: 'bg-green-500' },
    dipindahkan: { label: 'Dipindahkan', warna: 'bg-amber-50 text-amber-700 border-amber-200', titik: 'bg-amber-500' },
    selesai: { label: 'Selesai', warna: 'bg-gray-100 text-gray-600 border-gray-200', titik: 'bg-gray-400' },
};

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

/** "2026-11-16" -> "16 Nov 2026"; kosong -> "–". */
export const tanggalPendek = (v: string | null | undefined): string => {
    if (!v) return '–';
    const [y, m, d] = v.slice(0, 10).split('-').map(Number);
    return `${String(d).padStart(2, '0')} ${BULAN[m! - 1]} ${y}`;
};

/** "10 Okt 2026 – 24 Okt 2026", tanpa akhir = "– sekarang". */
export const periodeLokasi = (l: Pick<LokasiPkl, 'tanggal' | 'tanggal_selesai'>, estimasi = false): string =>
    l.tanggal_selesai ? `${tanggalPendek(l.tanggal)} – ${tanggalPendek(l.tanggal_selesai)}${estimasi ? ' (estimasi)' : ''}` : `${tanggalPendek(l.tanggal)} – sekarang`;

export const inisial = (nama: string): string =>
    nama
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((k) => k[0]!.toUpperCase())
        .join('');

export const PREDIKAT_PKL = ['Sangat Baik', 'Baik', 'Cukup', 'Perlu Bimbingan'] as const;

/** Tingkat nilai: 0 ≥90, 1 ≥80, 2 ≥70, 3 di bawahnya. */
const tingkat = (n: number): number => (n >= 90 ? 0 : n >= 80 ? 1 : n >= 70 ? 2 : 3);

export const predikatPkl = (n: number): string => PREDIKAT_PKL[tingkat(n)]!;
export const warnaNilai = (n: number): string => ['text-green-600', 'text-blue-600', 'text-yellow-600', 'text-red-500'][tingkat(n)]!;
export const lencanaNilai = (n: number): string =>
    ['bg-green-100 text-green-700', 'bg-blue-100 text-blue-700', 'bg-yellow-100 text-yellow-700', 'bg-red-100 text-red-700'][tingkat(n)]!;

/** Angka dari input (kosong = 0). */
export const angka = (v: string | number | null | undefined): number => Number(v || 0);

/** Nilai tersimpan -> isi input ('' bila belum ada). */
export const isian = (v: number | null): string => (v === null ? '' : String(v));
