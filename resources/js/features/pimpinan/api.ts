import axios from 'axios';

import type { Jawaban } from '@/features/input-nilai/api';
import type { BobotPkl, KelasVokasi, LokasiPkl, NilaiPkl, NilaiUkk, ProgresPkl, ProgresUkk, SertifikatUkk, SiswaVokasi, SoalUkk } from '@/features/vokasi/api';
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

const dasarVokasi = '/pimpinan/api/vokasi';
type Param = Record<string, string | undefined>;
const bacaVokasi = async <T>(url: string, params?: Param): Promise<Jawaban<T>> =>
    (await axios.get<Jawaban<T>>(dasarVokasi + url, { params })).data;

/** URL berkas Vokasi yang boleh dibuka pimpinan (foto lokasi PKL, dokumen soal, berkas sertifikat). */
export const urlBerkasPimpinan = (jenis: 'lokasi' | 'soal' | 'sertifikat', id: string, unduh = false): string =>
    `${dasarVokasi}${{ lokasi: `/pkl/lokasi/${id}/foto`, soal: `/ukk/soal/${id}/berkas`, sertifikat: `/ukk/sertifikat/${id}/berkas` }[jenis]}${unduh ? '?unduh=1' : ''}`;

/** Monitoring PKL & UKK Kepala Sekolah (`/pimpinan/api/vokasi/*`, baca saja). */
export const monitoringVokasiApi = {
    getKelas: (params: Param) => bacaVokasi<KelasVokasi[]>('/kelas', params),
    getSiswa: (kelasId: string) => bacaVokasi<SiswaVokasi[]>('/siswa', { kelas_id: kelasId }),
    getLokasi: (params: Param) => bacaVokasi<LokasiPkl[]>('/pkl/lokasi', params),
    getProgres: (params: Param) => bacaVokasi<ProgresPkl[]>('/pkl/progres', params),
    getNilai: (kelasId: string) => bacaVokasi<{ bobot: BobotPkl; siswa: NilaiPkl[] }>('/pkl/nilai', { kelas_id: kelasId }),
    getSoalUkk: (params: Param) => bacaVokasi<SoalUkk[]>('/ukk/soal', params),
    getProgresUkk: (params: Param) => bacaVokasi<ProgresUkk[]>('/ukk/progres', params),
    getNilaiUkk: (params: Param) => bacaVokasi<NilaiUkk[]>('/ukk/nilai', params),
    getSertifikat: (params: Param) => bacaVokasi<SertifikatUkk[]>('/ukk/sertifikat', params),
};
