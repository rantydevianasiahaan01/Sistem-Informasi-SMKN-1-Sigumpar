import axios from 'axios';

import type { Jawaban } from '@/features/input-nilai/api';

export const STATUS_PRAMUKA = ['hadir', 'izin', 'sakit', 'alpa'] as const;
export type StatusPramuka = (typeof STATUS_PRAMUKA)[number];

export interface KelasPramuka {
    id: string;
    nama_kelas: string;
    tingkat: string;
}

export interface SiswaPramuka {
    id: string;
    nisn: string | null;
    nama_lengkap: string;
}

export interface BarisAbsensiPramuka {
    id: string;
    kegiatan_id: string;
    tanggal: string;
    deskripsi: string | null;
    kelas_id: string;
    nama_kelas: string;
    siswa_id: string;
    nisn: string | null;
    nama_lengkap: string;
    status: string;
    keterangan: string | null;
}

export type BarisRekapPramuka = SiswaPramuka & Record<StatusPramuka | 'total' | 'persen_hadir', number>;

export interface Silabus {
    id: string;
    kelas_id: string;
    nama_kelas: string;
    judul_kegiatan: string;
    tanggal: string;
    file_nama: string | null;
    file_mime: string | null;
    ada_file: boolean;
}

export interface Laporan {
    id: string;
    judul: string;
    deskripsi: string | null;
    tanggal: string;
    file_nama: string | null;
    file_mime: string | null;
    ada_file: boolean;
}

type Param = Record<string, string | undefined>;

const dasar = '/pramuka/api';
const ambil = async <T>(url: string, params?: Param): Promise<Jawaban<T>> => (await axios.get<Jawaban<T>>(dasar + url, { params })).data;

const formData = (isi: Record<string, string | Blob | null | undefined>): FormData => {
    const fd = new FormData();
    Object.entries(isi).forEach(([k, v]) => {
        if (v !== null && v !== undefined) fd.append(k, v);
    });
    return fd;
};

export const urlBerkasPramuka = (jenis: 'silabus' | 'laporan', id: string, unduh = false): string =>
    `${dasar}/${jenis}/${id}/berkas${unduh ? '?unduh=1' : ''}`;

/** API Pramuka (`/pramuka/api/*`, PramukaApiController). */
export const pramukaApi = {
    getKelas: (params?: { tahun_ajaran_id?: string }) => ambil<KelasPramuka[]>('/kelas', params),
    getSiswa: (kelasId: string) => ambil<SiswaPramuka[]>('/siswa', { kelas_id: kelasId }),
    getAbsensi: (params: { kelas_id?: string; tanggal?: string; tahun_ajaran_id?: string }) => ambil<BarisAbsensiPramuka[]>('/absensi', params),
    getRekap: (params: { kelas_id: string; tanggal_mulai?: string; tanggal_akhir?: string }) => ambil<BarisRekapPramuka[]>('/absensi/rekap', params),
    simpanAbsensi: async (data: {
        kelas_id: string;
        tanggal: string;
        deskripsi: string;
        data_absensi: { siswa_id: string; status: string; keterangan: string }[];
    }) => (await axios.post<Jawaban<{ jumlah: number }>>(`${dasar}/absensi`, data)).data,
    getSilabus: (params?: { tahun_ajaran_id?: string }) => ambil<Silabus[]>('/silabus', params),
    simpanSilabus: async (isi: { kelas_id: string; judul_kegiatan: string; tanggal: string; file?: File | null }) =>
        (await axios.post<Jawaban<{ id: string }>>(`${dasar}/silabus`, formData(isi))).data,
    hapusSilabus: async (id: string) => (await axios.delete<Jawaban<null>>(`${dasar}/silabus/${id}`)).data,
    getLaporan: (params?: { tahun_ajaran_id?: string }) => ambil<Laporan[]>('/laporan', params),
    simpanLaporan: async (isi: { judul: string; deskripsi: string; tanggal: string; file?: File | null }) =>
        (await axios.post<Jawaban<{ id: string }>>(`${dasar}/laporan`, formData(isi))).data,
    hapusLaporan: async (id: string) => (await axios.delete<Jawaban<null>>(`${dasar}/laporan/${id}`)).data,
};
