/**
 * Konstanta, fungsi bantu, dan kelas Tailwind modul BK (dipindahkan dari
 * `pages/bk/konstanta.js` dan `gaya.js` sistem lama). Label mengikuti Figma.
 */

export interface Pilihan {
    value: string;
    label: string;
    pendek?: string;
}

export const KATEGORI_BK: Pilihan[] = [
    { value: 'akademik', label: 'Akademik / nilai', pendek: 'Akademik' },
    { value: 'kedisiplinan', label: 'Kedisiplinan', pendek: 'Kedisiplinan' },
    { value: 'kehadiran', label: 'Kehadiran / bolos', pendek: 'Kehadiran' },
    { value: 'perilaku', label: 'Perilaku / sikap', pendek: 'Perilaku' },
    { value: 'lainnya', label: 'Lainnya', pendek: 'Lainnya' },
];

export const HUBUNGAN: Pilihan[] = [
    { value: 'ayah', label: 'Ayah' },
    { value: 'ibu', label: 'Ibu' },
    { value: 'wali', label: 'Wali' },
];

export const STATUS_PANGGILAN: Pilihan[] = [
    { value: 'dijadwalkan', label: 'Dijadwalkan' },
    { value: 'hadir', label: 'Hadir' },
    { value: 'tidak_hadir', label: 'Tidak Hadir' },
    { value: 'dijadwal_ulang', label: 'Dijadwal Ulang' },
    { value: 'selesai', label: 'Selesai' },
];

export const JENIS_PENDAMPINGAN: Pilihan[] = [
    { value: 'pendampingan', label: 'Pendampingan orang tua', pendek: 'Pendampingan' },
    { value: 'pembinaan', label: 'Pembinaan orang tua', pendek: 'Pembinaan' },
];

export const STATUS_PENDAMPINGAN: Pilihan[] = [
    { value: 'masih_berjalan', label: 'Masih Berjalan' },
    { value: 'selesai', label: 'Selesai' },
];

export const JENIS_PENGEMBALIAN: Pilihan[] = [
    { value: 'sementara', label: 'Sementara (dibina orang tua)', pendek: 'Sementara' },
    { value: 'permanen', label: 'Permanen', pendek: 'Permanen' },
];

export const STATUS_PENGEMBALIAN: Pilihan[] = [
    { value: 'diajukan', label: 'Diajukan' },
    { value: 'disetujui', label: 'Disetujui' },
    { value: 'ditolak', label: 'Ditolak' },
    { value: 'selesai', label: 'Selesai' },
];

/** Warna lencana status pengembalian (Figma). */
export const WARNA_STATUS_PENGEMBALIAN: Record<string, string> = {
    diajukan: 'bg-amber-50 border-amber-200 text-amber-700',
    disetujui: 'bg-green-50 border-green-200 text-green-700',
    ditolak: 'bg-red-50 border-red-200 text-red-700',
    selesai: 'bg-blue-50 border-blue-200 text-blue-700',
};

/** Perpindahan status pemanggilan yang diizinkan (sama dengan server). */
export const ALUR_STATUS_PANGGILAN: Record<string, string[]> = {
    dijadwalkan: ['hadir', 'tidak_hadir', 'dijadwal_ulang'],
    dijadwal_ulang: ['hadir', 'tidak_hadir', 'dijadwal_ulang'],
    tidak_hadir: ['dijadwal_ulang', 'selesai'],
    hadir: ['selesai'],
    selesai: [],
};

export const MAKS_LAMPIRAN = 5 * 1024 * 1024;
export const JENIS_LAMPIRAN = ['application/pdf', 'image/png', 'image/jpeg'];

/** Label dari daftar pilihan, nilai mentah bila tidak dikenal, "–" bila kosong. */
export const labelDari = (daftar: Pilihan[], value: string | null | undefined): string =>
    daftar.find((x) => x.value === value)?.label ?? (value || '–');

/** Label pendek (kategori/jenis), atau nilai mentah. */
export const labelPendek = (daftar: Pilihan[], value: string | null | undefined): string =>
    daftar.find((x) => x.value === value)?.pendek ?? (value || '–');

export const labelKategori = (value: string | null | undefined): string => labelPendek(KATEGORI_BK, value);

export const labelHubungan = (value: string | null | undefined): string => labelDari(HUBUNGAN, value);

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const dua = (n: number): string => String(n).padStart(2, '0');

const bacaTanggal = (teks: string | null | undefined): Date | null => {
    const [t, b, h] = String(teks ?? '').slice(0, 10).split('-').map(Number);
    return t && b && h ? new Date(t, b - 1, h) : null;
};

/** "2026-11-20" -> "20 Nov 2026" */
export const tanggalPendek = (teks: string | null | undefined): string => {
    const d = bacaTanggal(teks);
    return d ? `${dua(d.getDate())} ${BULAN_PENDEK[d.getMonth()]} ${d.getFullYear()}` : '–';
};

/** "2026-11-20" -> "20 November 2026" */
export const tanggalPanjang = (teks: string | null | undefined): string => {
    const d = bacaTanggal(teks);
    return d ? `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}` : '–';
};

/** "2026-11-20" -> "Jumat, 20 November 2026" */
export const hariTanggal = (teks: string | null | undefined): string => {
    const d = bacaTanggal(teks);
    return d ? `${HARI[d.getDay()]}, ${tanggalPanjang(teks)}` : '–';
};

/** Hari ini YYYY-MM-DD (zona waktu peramban). */
export const hariIni = (): string => {
    const d = new Date();
    return `${d.getFullYear()}-${dua(d.getMonth() + 1)}-${dua(d.getDate())}`;
};

/** Periode bawaan riwayat: mulai awal bulan berjalan, tanpa batas akhir. */
export const periodeBulanIni = (): { dari: string; sampai: string } => ({ dari: `${hariIni().slice(0, 8)}01`, sampai: '' });

/** Jumlah hari dari mulai sampai akhir (termasuk keduanya). */
export const lamaHari = (mulai: string | null | undefined, sampai: string | null | undefined): number | null => {
    const a = bacaTanggal(mulai);
    const b = bacaTanggal(sampai);
    return a && b ? Math.round((b.getTime() - a.getTime()) / 86400000) + 1 : null;
};

/**
 * Angka kartu status di atas tabel riwayat. Ringkasan server dipakai bila
 * saringan halaman untuk status itu sama dengan saringan server; selain itu
 * dihitung dari baris supaya cocok dengan isi tabel. Hasil: { "": total, <status>: n }.
 */
export const hitungKartuStatus = (
    daftarStatus: Pilihan[],
    baris: { status: string }[],
    ringkasan: Record<string, number> | null,
    dariServer: (status: string) => boolean = () => true,
): Record<string, number> => {
    const hasil: Record<string, number> = {};
    let total = 0;
    daftarStatus.forEach(({ value }) => {
        const n = ringkasan && dariServer(value) ? (ringkasan[value] ?? 0) : baris.filter((p) => p.status === value).length;
        hasil[value] = n;
        total += n;
    });
    hasil[''] = total;
    return hasil;
};

/** Inisial nama untuk lingkaran avatar. */
export const inisial = (nama: string | null | undefined): string =>
    String(nama ?? '')
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((k) => k[0]!.toUpperCase())
        .join('');

/** Teks kosong -> null, selain itu dipangkas. */
export const teksAtauNull = (teks: string | null | undefined): string | null => String(teks ?? '').trim() || null;

/** "Rosmaida Simbolon (Ibu)" */
export const tujuanSurat = (ortu: { nama: string; hubungan: string } | null): string =>
    ortu ? `${ortu.nama} (${labelHubungan(ortu.hubungan)})` : '–';

/** "24 Nov – 08 Des 2026" */
export const periodePendek = (p: { tanggal_mulai?: unknown; tanggal_sampai?: unknown }): string => {
    const mulai = typeof p.tanggal_mulai === 'string' ? p.tanggal_mulai : '';
    const sampai = typeof p.tanggal_sampai === 'string' ? p.tanggal_sampai : '';
    if (!mulai) return '—';
    if (!sampai) return `Mulai ${tanggalPendek(mulai)}`;
    const [a, b] = [tanggalPendek(mulai), tanggalPendek(sampai)];
    return a.slice(-4) === b.slice(-4) ? `${a.slice(0, -5)} – ${b}` : `${a} – ${b}`;
};

/** Waktu server "YYYY-MM-DD HH:MM" (UTC) -> "30 Nov 2026, 11:54" di zona waktu peramban. */
export const waktuLokal = (teks: string | null | undefined): string => {
    if (!teks) return '–';
    const d = new Date(`${teks.replace(' ', 'T')}:00Z`);
    if (Number.isNaN(d.getTime())) return teks;
    return `${dua(d.getDate())} ${BULAN_PENDEK[d.getMonth()]} ${d.getFullYear()}, ${dua(d.getHours())}:${dua(d.getMinutes())}`;
};

/** Waktu ISO -> "30 Nov 2026, 11.54" (zona waktu peramban). */
export const waktuIso = (iso: string): string => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '–';
    return `${d.getDate()} ${BULAN_PENDEK[d.getMonth()]} ${d.getFullYear()}, ${dua(d.getHours())}.${dua(d.getMinutes())}`;
};

/** id dari query string URL halaman ("/bk/pemanggilan?id=..."). */
export const idDariUrl = (url: string): string | null => new URL(url, 'http://lokal').searchParams.get('id');

// ─── Kelas Tailwind yang dipakai berulang ───────────────────────────

export const kelasTombolUtama =
    'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-[var(--smk-primary)] hover:bg-[var(--smk-primary-dark)] disabled:opacity-60 transition-colors';

export const kelasTombolGaris =
    'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-gray-700 bg-white border border-gray-200 hover:bg-gray-50 disabled:opacity-60 transition-colors';

export const kelasMasukan =
    'w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-400 disabled:bg-gray-50 disabled:text-gray-500';

export const kelasLabel = 'block text-xs font-semibold text-gray-700 mb-1.5';

export const kelasKartu = 'bg-white rounded-2xl shadow-sm border border-gray-200';

export const kelasTombolIkon =
    'w-8 h-8 inline-flex items-center justify-center rounded-lg bg-gray-100 text-gray-600 hover:bg-gray-200 disabled:opacity-40';
