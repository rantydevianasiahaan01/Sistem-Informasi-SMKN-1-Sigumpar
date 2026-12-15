import axios from 'axios';

import type { Jawaban } from '@/features/input-nilai/api';

export interface BarisAbsensiGuru {
    id: string;
    tanggal: string;
    /** ISO 8601 (UTC); ditampilkan dalam WIB. */
    jam_masuk: string | null;
    jam_keluar: string | null;
    status: string;
    keterangan: string | null;
    foto_url: string | null;
    foto_pulang_url: string | null;
}

export type JenisAbsenGuru = 'Masuk' | 'Pulang';

const dasar = '/guru/absensi-guru';

/** API Absensi Guru (`/guru/absensi-guru/*`, AbsensiGuruApiController). */
export const absensiGuruApi = {
    getRiwayat: async (params?: { tahun_ajaran_id?: string }) =>
        (await axios.get<Jawaban<{ hari_ini: string; riwayat: BarisAbsensiGuru[] }>>(`${dasar}/data`, { params })).data,

    simpan: async (isi: { jenis: JenisAbsenGuru; foto: Blob; keterangan: string; forceTerlambat: boolean }) => {
        const data = new FormData();
        data.append('jenis', isi.jenis);
        data.append('foto', isi.foto, isi.foto instanceof File ? isi.foto.name : 'foto-absensi.jpg');
        data.append('keterangan', isi.keterangan);
        if (isi.forceTerlambat) data.append('force_terlambat', '1');
        return (await axios.post<Jawaban<BarisAbsensiGuru>>(`${dasar}/data`, data)).data;
    },
};
