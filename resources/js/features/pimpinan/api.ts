import axios from 'axios';

import type { Jawaban } from '@/features/input-nilai/api';
import { buatApiRekapKelas } from '@/features/wali/api';

/** Satu baris rekap absensi guru (`/pimpinan/api/absensi-guru`). Jam berupa ISO 8601 UTC. */
export interface AbsensiGuruPimpinan {
    id: string;
    guru_id: string;
    nama_guru: string;
    mata_pelajaran: string | null;
    tanggal: string;
    jam_masuk: string | null;
    jam_keluar: string | null;
    status: string;
    keterangan: string | null;
    foto_url: string | null;
    foto_pulang_url: string | null;
}

export interface FilterAbsensiGuru {
    tanggal?: string;
    tanggal_mulai?: string;
    tanggal_akhir?: string;
    status?: string;
    tahun_ajaran_id?: string;
}

/** API baca Kepala Sekolah & Waka (`/pimpinan/api/*`): rekap semua kelas dan absensi semua guru. */
export const pimpinanApi = {
    ...buatApiRekapKelas('/pimpinan/api'),
    getAbsensiGuru: async (params: FilterAbsensiGuru) =>
        (await axios.get<Jawaban<AbsensiGuruPimpinan[]>>('/pimpinan/api/absensi-guru', { params })).data,
};
