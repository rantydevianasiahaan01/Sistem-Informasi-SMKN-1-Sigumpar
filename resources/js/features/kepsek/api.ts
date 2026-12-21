import axios from 'axios';

import type { Jawaban } from '@/features/input-nilai/api';
import type { PerangkatWaka, StatusReview } from '@/features/waka/api';

export type PerangkatKepsek = PerangkatWaka;

export interface VersiPerangkat {
    id: string;
    nama_dokumen: string;
    jenis_dokumen: string;
    file_name: string;
    file_mime: string | null;
    versi: number;
    /** ISO 8601 (UTC) */
    tanggal_upload: string | null;
    status_review: string;
}

export interface ReviewPerangkat {
    id: string;
    status: string;
    komentar: string | null;
    peran_reviewer: string;
    reviewer_nama: string | null;
    versi: number;
    created_at: string | null;
}

export interface MapelDiampu {
    nama_mapel: string;
    nama_kelas: string;
}

export interface GuruEvaluasi {
    id: string;
    nama_lengkap: string;
    email: string | null;
    mapel: MapelDiampu[];
}

export const ASPEK_EVALUASI = [
    { id: 'perencanaan', label: 'Perencanaan Pembelajaran', bobot: 20 },
    { id: 'pelaksanaan', label: 'Pelaksanaan Pembelajaran', bobot: 30 },
    { id: 'penilaian', label: 'Penilaian Hasil Belajar', bobot: 20 },
    { id: 'pengembangan', label: 'Pengembangan Profesional', bobot: 15 },
    { id: 'kedisiplinan', label: 'Kedisiplinan', bobot: 15 },
] as const;

export type AspekEvaluasi = (typeof ASPEK_EVALUASI)[number]['id'];

export interface HasilEvaluasi {
    id: string;
    guru_id: string;
    nama_guru: string;
    mapel: string | null;
    semester: string;
    penilaian: Record<AspekEvaluasi, number>;
    skor: number;
    predikat: string;
    catatan: string | null;
    evaluator_nama: string | null;
    created_at: string | null;
}

const dasar = '/kepsek/api';
const denganTa = (tahunAjaranId: string) => (tahunAjaranId ? { tahun_ajaran_id: tahunAjaranId } : {});

/** URL berkas perangkat untuk dibuka (inline) atau diunduh. */
export const urlBerkasPerangkatKepsek = (id: string, unduh = false): string => `${dasar}/perangkat/${id}/berkas${unduh ? '?unduh=1' : ''}`;

/** API Kepala Sekolah (`/kepsek/api/*`): pemeriksaan perangkat ajar dan evaluasi kinerja guru. */
export const kepsekApi = {
    getPerangkat: async (tahunAjaranId: string) =>
        (await axios.get<Jawaban<PerangkatKepsek[]>>(`${dasar}/perangkat`, { params: denganTa(tahunAjaranId) })).data,
    review: async (id: string, data: { status: StatusReview; komentar: string }) =>
        (await axios.post<Jawaban<PerangkatKepsek>>(`${dasar}/perangkat/${id}/review`, data)).data,
    getRiwayat: async (id: string) =>
        (await axios.get<Jawaban<{ versi: VersiPerangkat[]; review: ReviewPerangkat[] }>>(`${dasar}/perangkat/${id}/riwayat`)).data,
    getGuruEvaluasi: async (tahunAjaranId: string) =>
        (await axios.get<Jawaban<GuruEvaluasi[]>>(`${dasar}/evaluasi/guru`, { params: denganTa(tahunAjaranId) })).data,
    getEvaluasi: async (tahunAjaranId: string) =>
        (await axios.get<Jawaban<HasilEvaluasi[]>>(`${dasar}/evaluasi`, { params: denganTa(tahunAjaranId) })).data,
    simpanEvaluasi: async (data: { guru_id: string; tahun_ajaran_id: string; penilaian: Record<string, string>; catatan: string }) =>
        (await axios.post<Jawaban<{ id: string; skor: number; predikat: string }>>(`${dasar}/evaluasi`, data)).data,
};
