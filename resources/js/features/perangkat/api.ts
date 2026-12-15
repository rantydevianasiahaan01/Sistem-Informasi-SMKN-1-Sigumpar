import axios from 'axios';

import type { Jawaban } from '@/features/input-nilai/api';

export const JENIS_DOKUMEN = ['RPP', 'Silabus', 'Modul'] as const;
export type JenisDokumen = (typeof JENIS_DOKUMEN)[number];

export interface Perangkat {
    id: string;
    nama_dokumen: string;
    jenis_dokumen: string;
    file_name: string;
    file_mime: string | null;
    versi: number;
    /** Dokumen akar rantai revisi; null untuk versi pertama. */
    parent_id: string | null;
    /** "YYYY-MM-DD HH:mm" WIB. */
    tanggal_upload: string;
    status_review: string;
    catatan_review: string | null;
    peran_reviewer: string | null;
}

const dasar = '/guru/perangkat';

export const urlBerkas = (id: string, unduh = false): string => `${dasar}/${id}/berkas${unduh ? '?unduh=1' : ''}`;

/** API Perangkat Pembelajaran (`/guru/perangkat/*`, PerangkatApiController). */
export const perangkatApi = {
    getDaftar: async (params?: { tahun_ajaran_id?: string }) => (await axios.get<Jawaban<Perangkat[]>>(`${dasar}/data`, { params })).data,

    unggah: async (isi: { nama_dokumen: string; jenis_dokumen: string; file: File; parent_id?: string }) => {
        const data = new FormData();
        data.append('nama_dokumen', isi.nama_dokumen);
        data.append('jenis_dokumen', isi.jenis_dokumen);
        data.append('file', isi.file);
        if (isi.parent_id) data.append('parent_id', isi.parent_id);
        return (await axios.post<Jawaban<Perangkat>>(`${dasar}/data`, data)).data;
    },

    hapus: async (id: string) => (await axios.delete<Jawaban<null>>(`${dasar}/${id}`)).data,
};
