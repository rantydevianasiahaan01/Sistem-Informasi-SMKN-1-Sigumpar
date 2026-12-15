import axios from 'axios';

import type { Jawaban as ApiRespon } from '@/features/input-nilai/api';

export const STATUS_ABSEN = ['hadir', 'izin', 'sakit', 'alpa', 'terlambat'] as const;
export type StatusAbsen = (typeof STATUS_ABSEN)[number];

export interface JadwalAbsen {
    id: string;
    pengampu_id: string;
    kelas_tahun_ajaran_id: string;
    mapel_id: string;
    nama_mapel: string;
    kelas_id: string;
    nama_kelas: string;
    hari: string;
    jam_ke: number | null;
    ruang: string | null;
    waktu_mulai: string;
    waktu_berakhir: string;
}

export interface PengampuAbsen {
    id: string;
    kelas_tahun_ajaran_id: string;
    mapel_id: string;
    nama_mapel: string;
    kelas_id: string;
    nama_kelas: string;
}

export interface SiswaAbsen {
    id: string;
    nisn: string | null;
    nama_lengkap: string;
}

export interface BarisRiwayatAbsen {
    id: string;
    siswa_id: string;
    tanggal: string;
    status: string;
    keterangan: string | null;
    nisn: string | null;
    nama_lengkap: string;
    nama_kelas: string;
    nama_mapel: string;
}

export type BarisRekapAbsen = SiswaAbsen & Record<StatusAbsen | 'total' | 'persen_hadir', number>;

export interface IsianAbsen {
    siswa_id: string;
    status: StatusAbsen;
    keterangan: string;
}

type Parameter = Record<string, string | undefined>;

const dasar = '/guru/absensi-siswa';
const ambil = async <T>(url: string, params?: Parameter): Promise<ApiRespon<T>> =>
    (await axios.get<ApiRespon<T>>(dasar + url, { params })).data;

/** API Absensi Siswa guru mapel (`/guru/absensi-siswa/*`, AbsensiSiswaApiController). */
export const absensiSiswaApi = {
    getJadwal: (params?: { tahun_ajaran_id?: string }) => ambil<JadwalAbsen[]>('/jadwal', params),
    getPengampu: (params?: { tahun_ajaran_id?: string }) => ambil<PengampuAbsen[]>('/pengampu', params),
    getSiswa: (jadwalId: string) => ambil<{ jadwal: JadwalAbsen; siswa: SiswaAbsen[] }>('/siswa', { jadwal_id: jadwalId }),
    getAbsensi: (params: { jadwal_id: string; tanggal?: string; tanggal_mulai?: string; tanggal_akhir?: string }) =>
        ambil<BarisRiwayatAbsen[]>('/data', params),
    simpan: async (data: { jadwal_id: string; tanggal: string; data_absensi: IsianAbsen[] }) =>
        (await axios.post<ApiRespon<{ jumlah: number }>>(`${dasar}/data`, data)).data,
    getRekap: (params: { pengampu_id: string; tanggal_mulai?: string; tanggal_akhir?: string }) =>
        ambil<{ pengampu: PengampuAbsen; siswa: BarisRekapAbsen[] }>('/rekap', params),
};
