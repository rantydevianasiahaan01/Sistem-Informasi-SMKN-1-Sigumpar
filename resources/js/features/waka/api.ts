import axios from 'axios';

import type { Jawaban } from '@/features/input-nilai/api';

export interface AbsensiGuruWaka {
    id: string;
    guru_nama: string;
    mata_pelajaran: string | null;
    /** YYYY-MM-DD */
    tanggal: string;
    /** ISO 8601 (UTC), ditampilkan dalam WIB. */
    jam_masuk: string | null;
    jam_keluar: string | null;
    status: string;
    keterangan: string | null;
    foto_url: string | null;
}

export interface PerangkatWaka {
    id: string;
    nama_dokumen: string;
    jenis_dokumen: string;
    file_name: string;
    file_mime: string | null;
    versi: number;
    guru_nama: string;
    nama_mapel: string | null;
    /** "YYYY-MM-DD HH:mm" WIB. */
    tanggal_upload: string;
    status_review: string;
    catatan_review: string | null;
    peran_reviewer: string | null;
}

export interface ParentingWaka {
    id: string;
    kelas_id: string;
    nama_kelas: string;
    tanggal: string;
    agenda: string;
    kehadiran_ortu: number;
    ringkasan: string | null;
    foto_url: string | null;
}

export interface KelasWaka {
    id: string;
    nama_kelas: string;
    tingkat: string;
}

export type StatusReview = 'disetujui' | 'revisi' | 'ditolak';

const dasar = '/waka/api';

/** Kirim parameter hanya bila diisi (kosong = biarkan server memakai tahun aktif / semua). */
const isi = (params: Record<string, string>): Record<string, string> => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== ''));

export const urlBerkasPerangkat = (id: string, unduh = false): string => `${dasar}/perangkat/${id}/berkas${unduh ? '?unduh=1' : ''}`;

/** API monitoring Waka Sekolah (`/waka/api/*`, WakaApiController). */
export const wakaApi = {
    getAbsensiGuru: async (params: { tahun_ajaran_id: string; tanggal: string }) =>
        (await axios.get<Jawaban<AbsensiGuruWaka[]>>(`${dasar}/absensi-guru`, { params: isi(params) })).data,

    getPerangkat: async (params: { tahun_ajaran_id: string }) =>
        (
            await axios.get<Jawaban<PerangkatWaka[]>>(`${dasar}/perangkat`, {
                params: isi(params),
            })
        ).data,

    review: async (id: string, data: { status: StatusReview; komentar: string }) =>
        (await axios.post<Jawaban<PerangkatWaka>>(`${dasar}/perangkat/${id}/review`, data)).data,

    getKelas: async (params: { tahun_ajaran_id: string }) =>
        (
            await axios.get<Jawaban<KelasWaka[]>>(`${dasar}/kelas`, {
                params: isi(params),
            })
        ).data,

    getParenting: async (params: { tahun_ajaran_id: string; kelas_id: string }) =>
        (
            await axios.get<Jawaban<ParentingWaka[]>>(`${dasar}/parenting`, {
                params: isi(params),
            })
        ).data,
};
