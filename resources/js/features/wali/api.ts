import axios from 'axios';

import type { Jawaban } from '@/features/input-nilai/api';

export const STATUS_PRESENSI = ['hadir', 'izin', 'sakit', 'alpa', 'terlambat'] as const;
export type StatusPresensi = (typeof STATUS_PRESENSI)[number];

export interface KelasWali {
    /** id rombel (kelas_tahun_ajaran) */
    id: string;
    kelas_id: string;
    nama_kelas: string;
    tingkat: string;
    tahun_ajaran_id: string;
}

export interface SiswaWali {
    id: string;
    nisn: string | null;
    nama_lengkap: string;
}

export interface BarisPresensi {
    id: string;
    siswa_id: string;
    tanggal: string;
    status: string;
    keterangan: string | null;
    nisn: string | null;
    nama_lengkap: string;
}

export type BarisRekapPresensi = { siswa_id: string; nisn: string | null; nama_lengkap: string } & Record<
    StatusPresensi | 'total' | 'persen_hadir',
    number
>;

export interface MapelKelas {
    id: string;
    nama_mapel: string;
    nama_guru: string | null;
}

export interface BarisRekapNilai {
    id: string;
    siswa_id: string;
    nisn: string | null;
    nama_siswa: string;
    pengampu_id: string;
    nama_mapel: string;
    semester: string;
    rata_harian: number | null;
    tugas: number | null;
    kuis: number | null;
    uts: number | null;
    uas: number | null;
    praktik: number | null;
    predikat_perilaku: string | null;
    nilai_perilaku: number | null;
    nilai_akhir: number | null;
}

export interface Refleksi {
    id: string;
    tanggal: string;
    capaian: string | null;
    tantangan: string | null;
    rencana: string | null;
}

export interface Parenting {
    id: string;
    tanggal: string;
    kehadiran_ortu: number;
    agenda: string;
    ringkasan: string | null;
    foto_url: string | null;
}

export interface Kebersihan {
    id: string;
    tanggal: string;
    penilaian: Record<string, string>;
    catatan: string | null;
    foto_url: string | null;
}

type Param = Record<string, string | undefined>;

const dasar = '/wali/api';
const ambil = async <T>(url: string, params?: Param): Promise<Jawaban<T>> => (await axios.get<Jawaban<T>>(dasar + url, { params })).data;
const kirim = async <T>(url: string, data: unknown): Promise<Jawaban<T>> => (await axios.post<Jawaban<T>>(dasar + url, data)).data;

const formData = (isi: Record<string, string | Blob | null | undefined>): FormData => {
    const fd = new FormData();
    Object.entries(isi).forEach(([k, v]) => {
        if (v !== null && v !== undefined) fd.append(k, v);
    });
    return fd;
};

/**
 * Rekap per kelas (WaliApiController) di alamat dasar tertentu: `/wali/api` untuk kelas yang
 * diampu wali, `/pimpinan/api` untuk semua kelas (Kepala Sekolah & Waka).
 */
export const buatApiRekapKelas = (dasarApi: string) => {
    const baca = async <T>(url: string, params?: Param): Promise<Jawaban<T>> => (await axios.get<Jawaban<T>>(dasarApi + url, { params })).data;
    return {
        getKelas: (params?: { tahun_ajaran_id?: string }) => baca<KelasWali[]>('/kelas', params),
        getMapelKelas: (kelasId: string) => baca<MapelKelas[]>(`/kelas/${kelasId}/mapel`),
        getRekapMapel: (params: { kelas_id: string; pengampu_id?: string; tanggal_mulai?: string; tanggal_akhir?: string }) =>
            baca<BarisRekapPresensi[]>('/presensi/rekap-mapel', params),
        getRekapNilai: (params: { kelas_id: string; pengampu_id?: string }) => baca<BarisRekapNilai[]>('/rekap-nilai', params),
    };
};

export type ApiRekapKelas = ReturnType<typeof buatApiRekapKelas>;

/** API Wali Kelas (`/wali/api/*`, WaliApiController). */
export const waliApi = {
    ...buatApiRekapKelas(dasar),
    getSiswa: (kelasId: string) => ambil<SiswaWali[]>('/presensi/siswa', { kelas_id: kelasId }),
    getPresensi: (params: { kelas_id: string; tanggal: string }) => ambil<BarisPresensi[]>('/presensi', params),
    simpanPresensi: (data: { kelas_id: string; tanggal: string; data_absensi: { siswa_id: string; status: string; keterangan: string }[] }) =>
        kirim<{ jumlah: number }>('/presensi', data),
    getRekapPresensi: (params: { kelas_id: string; tanggal_mulai?: string; tanggal_akhir?: string }) =>
        ambil<BarisRekapPresensi[]>('/presensi/rekap', params),
    getRefleksi: (kelasId: string) => ambil<Refleksi[]>('/refleksi', { kelas_id: kelasId }),
    simpanRefleksi: (data: { kelas_id: string; tanggal: string; capaian: string; tantangan: string; rencana: string }) =>
        kirim<{ id: string }>('/refleksi', data),
    getParenting: (kelasId: string) => ambil<Parenting[]>('/parenting', { kelas_id: kelasId }),
    simpanParenting: (isi: { kelas_id: string; tanggal: string; kehadiran_ortu: string; agenda: string; ringkasan: string; foto?: File | null }) =>
        kirim<{ id: string }>('/parenting', formData(isi)),
    getKebersihan: (kelasId: string) => ambil<Kebersihan[]>('/kebersihan', { kelas_id: kelasId }),
    simpanKebersihan: (isi: { kelas_id: string; tanggal: string; penilaian: Record<string, string>; catatan: string; foto?: File | null }) =>
        kirim<{ id: string }>('/kebersihan', formData({ ...isi, penilaian: JSON.stringify(isi.penilaian) })),
};
