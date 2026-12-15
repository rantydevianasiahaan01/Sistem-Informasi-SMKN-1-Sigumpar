import axios from 'axios';

import type { Jawaban } from '@/features/input-nilai/api';

/** API data master Tata Usaha (`academicApi` lama), dipasang di `/academic/api` dengan sesi Laravel. */
const dasar = '/academic/api';

export interface TahunAjaranTu {
    id: string;
    label: string;
    tanggal_mulai: string | null;
    tanggal_selesai: string | null;
    is_active: boolean;
}

export interface KelasTu {
    id: string;
    nama_kelas: string;
    tingkat: string;
    jurusan: string | null;
    kelas_tahun_ajaran_id: string | null;
    wali_kelas_id: string | null;
    wali_kelas_nama: string | null;
}

export interface SiswaTu {
    id: string;
    nisn: string;
    nama_lengkap: string;
    jenis_kelamin: string | null;
    kelas_id: string | null;
    nama_kelas: string | null;
}

/** Satu baris menu Mata Pelajaran: `p-…` = pengampu tahun aktif, `m-…` = mapel tanpa kelas. */
export interface MapelTu {
    id: string;
    mapel_id: string;
    nama_mapel: string;
    kelas_id: string | null;
    nama_kelas: string | null;
    guru_id: string | null;
    nama_guru: string | null;
    pengampu_id: string | null;
}

export interface AkunGuru {
    id: string;
    username: string;
    roles: string[];
}

export interface GuruTu {
    id: string;
    nip: string | null;
    nama_lengkap: string;
    email: string | null;
    no_telepon: string | null;
    jabatan: string | null;
    akun: AkunGuru | null;
    /** "Nama Mapel (Kelas)" dari menu Mata Pelajaran. */
    mapel: string[];
}

export interface OpsiGuru {
    id: string;
    nama_lengkap: string;
    nip: string | null;
}

export interface Peran {
    nama: string;
    label: string;
}

export interface IsianTahunAjaran {
    label: string;
    tanggal_mulai: string | null;
    tanggal_selesai: string | null;
    is_active: boolean;
}

export interface IsianKelas {
    nama_kelas: string;
    tingkat: string;
    wali_kelas_id: string | null;
}

export interface IsianSiswa {
    nisn: string;
    nama_lengkap: string;
    kelas_id: string | null;
}

export interface IsianMapel {
    nama_mapel: string;
    kelas_id: string | null;
    guru_id: string | null;
}

export interface IsianAkun {
    buat?: boolean;
    username?: string;
    password?: string;
    roles: string[];
}

export interface IsianGuru {
    nip: string | null;
    nama_lengkap: string;
    email: string | null;
    no_telepon: string | null;
    akun?: IsianAkun;
}

const ambil = async <T>(janji: Promise<{ data: Jawaban<T> }>): Promise<Jawaban<T>> => (await janji).data;
const opsiTahun = (tahunAjaranId?: string) => ({ params: tahunAjaranId ? { tahun_ajaran_id: tahunAjaranId } : {} });

export const tuApi = {
    daftarTahunAjaran: () => ambil<TahunAjaranTu[]>(axios.get(`${dasar}/tahun-ajaran`)),
    buatTahunAjaran: (data: IsianTahunAjaran) => ambil<TahunAjaranTu>(axios.post(`${dasar}/tahun-ajaran`, data)),
    ubahTahunAjaran: (id: string, data: IsianTahunAjaran) => ambil<TahunAjaranTu>(axios.put(`${dasar}/tahun-ajaran/${id}`, data)),
    aktifkanTahunAjaran: (id: string) => ambil<{ id: string }>(axios.put(`${dasar}/tahun-ajaran/${id}/aktifkan`)),
    hapusTahunAjaran: (id: string) => ambil<null>(axios.delete(`${dasar}/tahun-ajaran/${id}`)),

    daftarKelas: (tahunAjaranId?: string) => ambil<KelasTu[]>(axios.get(`${dasar}/kelas`, opsiTahun(tahunAjaranId))),
    opsiGuru: (peran: 'wali-kelas' | 'guru-mapel') => ambil<OpsiGuru[]>(axios.get(`${dasar}/guru/opsi`, { params: { peran } })),
    buatKelas: (data: IsianKelas) => ambil<KelasTu>(axios.post(`${dasar}/kelas`, data)),
    ubahKelas: (id: string, data: IsianKelas) => ambil<KelasTu>(axios.put(`${dasar}/kelas/${id}`, data)),
    hapusKelas: (id: string) => ambil<null>(axios.delete(`${dasar}/kelas/${id}`)),

    daftarSiswa: (tahunAjaranId?: string) => ambil<SiswaTu[]>(axios.get(`${dasar}/siswa`, opsiTahun(tahunAjaranId))),
    buatSiswa: (data: IsianSiswa) => ambil<SiswaTu>(axios.post(`${dasar}/siswa`, data)),
    ubahSiswa: (id: string, data: IsianSiswa) => ambil<SiswaTu>(axios.put(`${dasar}/siswa/${id}`, data)),
    pindahKelas: (id: string, data: { tahun_ajaran_id: string; kelas_id: string }) =>
        ambil<unknown>(axios.post(`${dasar}/siswa/${id}/pindah-kelas`, data)),
    hapusSiswa: (id: string) => ambil<null>(axios.delete(`${dasar}/siswa/${id}`)),

    daftarMapel: () => ambil<MapelTu[]>(axios.get(`${dasar}/mapel`)),
    buatMapel: (data: IsianMapel) => ambil<unknown>(axios.post(`${dasar}/mapel`, data)),
    ubahMapel: (id: string, data: IsianMapel) => ambil<unknown>(axios.put(`${dasar}/mapel/${id}`, data)),
    hapusMapel: (id: string) => ambil<null>(axios.delete(`${dasar}/mapel/${id}`)),

    daftarGuru: () => ambil<GuruTu[]>(axios.get(`${dasar}/guru`)),
    daftarPeran: () => ambil<Peran[]>(axios.get(`${dasar}/peran`)),
    buatGuru: (data: IsianGuru) => ambil<GuruTu>(axios.post(`${dasar}/guru`, data)),
    ubahGuru: (id: string, data: IsianGuru) => ambil<GuruTu>(axios.put(`${dasar}/guru/${id}`, data)),
    hapusGuru: (id: string) => ambil<null>(axios.delete(`${dasar}/guru/${id}`)),
};
