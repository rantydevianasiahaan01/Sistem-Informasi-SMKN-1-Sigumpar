import { type ReactNode, useEffect, useState } from 'react';
import { Download, Eye } from 'lucide-react';
import toast from 'react-hot-toast';

import { type BarisExcel, findByNormalizedName, readExcelFile, summarizeImportResult } from '@/features/bersama/importExcel';
import { pesanError } from '@/features/input-nilai/api';

import { denganTa, type KelasVokasi, type SiswaVokasi, type SoalUkk, vokasiApi } from './api';

/** Komponen dan hook bersama halaman Vokasi (PKL & UKK). */

export const kelasLabel = 'block text-xs font-bold text-gray-500 uppercase tracking-widest mb-1.5';
export const kelasInput = 'w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500';
export const kelasSelect = `${kelasInput} bg-white disabled:bg-gray-100`;
export const kelasPilihTa = 'w-full border border-gray-200 rounded-lg px-3 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-400';
export const kelasKartu = 'bg-white rounded-2xl shadow-sm border border-gray-200';
export const kelasTombolUtama =
    'inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-[var(--smk-primary)] hover:bg-[var(--smk-primary-dark)] disabled:opacity-60 text-white font-bold text-sm rounded-xl';
export const kelasTombolKedua = 'inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-600 font-bold text-sm rounded-xl';

export const keForm = (): void => document.getElementById('form-aksi')?.scrollIntoView({ behavior: 'smooth', block: 'start' });

/** Kartu judul halaman dengan garis biru dan menu aksi, seperti halaman Vokasi lama. */
export function KepalaVokasi({ judul, sub, children }: { judul: string; sub: string; children?: ReactNode }) {
    return (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 px-4 md:px-6 py-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <div className="w-1 h-7 bg-[var(--smk-primary)] rounded-full" />
                    <div>
                        <h1 className="text-xl font-bold text-gray-800">{judul}</h1>
                        <p className="text-sm text-gray-500">{sub}</p>
                    </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">{children}</div>
            </div>
        </div>
    );
}

/** Tombol tab. */
export function TombolTab({ aktif, onKlik, children }: { aktif: boolean; onKlik: () => void; children: ReactNode }) {
    return (
        <button
            type="button"
            onClick={onKlik}
            className={`px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap ${
                aktif ? 'bg-[var(--smk-primary)] text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
            }`}
        >
            {children}
        </button>
    );
}

/** Pilihan kelas (rombel). `kosong` = teks opsi pertama. */
export function PilihKelas({
    nilai,
    onUbah,
    kelas,
    label = 'Kelas',
    kosong = '-- Pilih Kelas --',
    kelasNama = kelasSelect,
}: {
    nilai: string;
    onUbah: (id: string) => void;
    kelas: KelasVokasi[];
    label?: string;
    kosong?: string;
    kelasNama?: string;
}) {
    return (
        <label className="block">
            <span className={kelasLabel}>{label}</span>
            <select value={nilai} onChange={(e) => onUbah(e.target.value)} aria-label={label} className={kelasNama}>
                <option value="">{kosong}</option>
                {kelas.map((k) => (
                    <option key={k.id} value={k.id}>
                        {k.nama_kelas}
                    </option>
                ))}
            </select>
        </label>
    );
}

/** Pilihan siswa aktif kelas. */
export function PilihSiswa({ nilai, onUbah, siswa, memuat, nonaktif }: { nilai: string; onUbah: (id: string) => void; siswa: SiswaVokasi[]; memuat: boolean; nonaktif: boolean }) {
    return (
        <label className="block">
            <span className={kelasLabel}>Siswa</span>
            <select value={nilai} onChange={(e) => onUbah(e.target.value)} disabled={nonaktif || memuat} aria-label="Siswa" className={kelasSelect}>
                <option value="">{memuat ? 'Memuat siswa...' : '-- Pilih Siswa --'}</option>
                {siswa.map((s) => (
                    <option key={s.id} value={s.id}>
                        {s.nama_lengkap}
                    </option>
                ))}
            </select>
        </label>
    );
}

/** Tombol lihat & unduh berkas privat. */
export function TombolBerkas({ url, nama, onLihat }: { url: string; nama: string; onLihat: () => void }) {
    return (
        <span className="inline-flex gap-1.5">
            <button
                type="button"
                onClick={onLihat}
                title={nama}
                aria-label={`Lihat ${nama}`}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-semibold"
            >
                <Eye className="w-3.5 h-3.5" /> Lihat
            </button>
            <a
                href={`${url}?unduh=1`}
                title={nama}
                aria-label={`Unduh ${nama}`}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200 text-xs font-semibold"
            >
                <Download className="w-3.5 h-3.5" /> Unduh
            </a>
        </span>
    );
}

/** Daftar kelas (rombel) tahun ajaran terpilih; dimuat setelah daftar tahun ajaran siap. */
export function useKelasVokasi(ta: string, siap: boolean): KelasVokasi[] {
    const [kelas, setKelas] = useState<KelasVokasi[]>([]);
    useEffect(() => {
        if (!siap) return;
        vokasiApi
            .getKelas(ta)
            .then((res) => setKelas(res.data))
            .catch((err: unknown) => toast.error(pesanError(err, 'Gagal memuat daftar kelas')));
    }, [ta, siap]);
    return kelas;
}

/** Siswa aktif sebuah kelas ([] bila kelas kosong). */
export function useSiswaKelas(kelasId: string): { siswa: SiswaVokasi[]; memuat: boolean } {
    const [siswa, setSiswa] = useState<SiswaVokasi[]>([]);
    const [memuat, setMemuat] = useState(false);
    useEffect(() => {
        setSiswa([]);
        if (!kelasId) return;
        setMemuat(true);
        vokasiApi
            .getSiswa(kelasId)
            .then((res) => setSiswa(res.data))
            .catch((err: unknown) => toast.error(pesanError(err, 'Gagal memuat daftar siswa')))
            .finally(() => setMemuat(false));
    }, [kelasId]);
    return { siswa, memuat };
}

/** Soal UKK sebuah kelas; bila hanya satu soal, langsung dipilih lewat `onTunggal`. */
export function useSoalKelas(kelasId: string, ta: string, onTunggal: (id: string) => void): SoalUkk[] {
    const [soal, setSoal] = useState<SoalUkk[]>([]);
    useEffect(() => {
        setSoal([]);
        if (!kelasId) return;
        vokasiApi
            .getSoal(denganTa(ta, { kelas_id: kelasId }))
            .then((res) => {
                setSoal(res.data);
                if (res.data.length === 1) onTunggal(res.data[0]!.id);
            })
            .catch((err: unknown) => toast.error(pesanError(err, 'Gagal memuat soal UKK')));
        // onTunggal sengaja tidak jadi dependensi (fungsi setter dari halaman)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [kelasId, ta]);
    return soal;
}

/** Pilihan soal UKK kelas terpilih. */
export function PilihSoal({ nilai, onUbah, soal, nonaktif }: { nilai: string; onUbah: (id: string) => void; soal: SoalUkk[]; nonaktif: boolean }) {
    return (
        <label className="block">
            <span className={kelasLabel}>Soal UKK</span>
            <select value={nilai} onChange={(e) => onUbah(e.target.value)} disabled={nonaktif} aria-label="Soal UKK" className={kelasSelect}>
                <option value="">{nonaktif || soal.length ? '-- Pilih Soal --' : 'Belum ada soal untuk kelas ini'}</option>
                {soal.map((s) => (
                    <option key={s.id} value={s.id}>
                        {s.judul_tugas}
                    </option>
                ))}
            </select>
        </label>
    );
}

/** Cari siswa baris Excel: NISN dulu, lalu nama. */
export const cariSiswa = (daftar: SiswaVokasi[], nisn: string, nama: string): SiswaVokasi | null =>
    daftar.find((s) => nisn !== '' && s.nisn === nisn) ?? findByNormalizedName(daftar, nama, [(s) => s.nama_lengkap]);

/** Cari kelas baris Excel menurut nama. */
export const cariKelas = (daftar: KelasVokasi[], nama: string): KelasVokasi => {
    const kelas = findByNormalizedName(daftar, nama, [(k) => k.nama_kelas]);
    if (!kelas) throw new Error(`Kelas "${nama}" tidak ditemukan`);
    return kelas;
};

/** Siswa aktif per kelas, di-cache selama satu kali import. */
export const cacheSiswa = () => {
    const cache = new Map<string, SiswaVokasi[]>();
    return async (kelasId: string): Promise<SiswaVokasi[]> => {
        if (!cache.has(kelasId)) cache.set(kelasId, (await vokasiApi.getSiswa(kelasId)).data);
        return cache.get(kelasId)!;
    };
};

/** Soal UKK per kelas, di-cache selama satu kali import. */
export const cacheSoal = (ta: string) => {
    const cache = new Map<string, SoalUkk[]>();
    return async (kelasId: string): Promise<SoalUkk[]> => {
        if (!cache.has(kelasId)) cache.set(kelasId, (await vokasiApi.getSoal(denganTa(ta, { kelas_id: kelasId }))).data);
        return cache.get(kelasId)!;
    };
};

/** Soal baris Excel: kolom "Judul Soal" bila diisi, atau satu-satunya soal kelas itu. */
export const pilihSoalBaris = (daftar: SoalUkk[], judul: string, kelas: KelasVokasi): SoalUkk => {
    const soal = judul ? findByNormalizedName(daftar, judul, [(x) => x.judul_tugas]) : daftar.length === 1 ? daftar[0]! : null;
    if (!soal) throw new Error(judul ? `Soal "${judul}" tidak ditemukan di ${kelas.nama_kelas}` : `Isi kolom Judul Soal (kelas ${kelas.nama_kelas} punya ${daftar.length} soal)`);
    return soal;
};

/**
 * Import Excel baris per baris seperti halaman lama: baca berkas, jalankan `proses` tiap baris,
 * ringkas hasil (berhasil/gagal), lalu `muat` ulang bila ada yang berhasil.
 */
export async function imporExcel(file: File, label: string, proses: (row: BarisExcel) => Promise<void>, muat: () => Promise<void> | void): Promise<void> {
    let rows: BarisExcel[];
    try {
        rows = await readExcelFile(file);
    } catch (err) {
        toast.error('Gagal membaca file Excel');
        throw err;
    }
    if (!rows.length) {
        toast.error('File Excel kosong atau tidak berisi data');
        return;
    }
    let berhasil = 0;
    const pesanGagal: string[] = [];
    for (const [i, row] of rows.entries()) {
        try {
            await proses(row);
            berhasil += 1;
        } catch (err) {
            pesanGagal.push(`Baris ${i + 2}: ${pesanError(err, (err as Error).message)}`);
        }
    }
    summarizeImportResult(toast, { berhasil, gagal: pesanGagal.length, pesanGagal, label });
    if (berhasil > 0) await muat();
}
