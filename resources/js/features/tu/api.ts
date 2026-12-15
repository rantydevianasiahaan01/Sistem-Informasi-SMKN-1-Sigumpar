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

export interface JadwalTu {
    id: string;
    pengampu_id: string;
    hari: string;
    jam_ke: number | null;
    ruang: string | null;
    waktu_mulai: string;
    waktu_berakhir: string;
    mata_pelajaran: string;
    kelas_id: string;
    nama_kelas: string;
    guru_id: string;
    nama_guru: string;
}

/** Mapel & kelas yang diajar seorang guru di tahun aktif (pilihan form jadwal). */
export interface PengampuGuru {
    id: string;
    nama_mapel: string;
    kelas_id: string;
    nama_kelas: string;
}

export interface IsianJadwal {
    pengampu_id: string;
    hari: string;
    jam_ke: number | null;
    ruang: string | null;
    waktu_mulai: string;
    waktu_berakhir: string;
}

/** Baris piket / upacara (petugas = guru). */
export interface PetugasTu {
    id: string;
    tanggal: string;
    guru_id: string | null;
    nama_guru: string | null;
    keterangan: string | null;
    tugas?: string;
}

export interface IsianPetugas {
    tanggal: string;
    guru_id: string;
    keterangan: string | null;
    tugas?: string;
}

export interface PengumumanTu {
    id: string;
    judul: string;
    isi: string | null;
    tanggal_berakhir: string | null;
    created_at: string | null;
    pembuat_nama: string | null;
}

export interface IsianPengumuman {
    judul: string;
    isi: string;
    tanggal_berakhir: string | null;
}

export interface ArsipTu {
    id: string;
    nomor_surat: string;
    judul: string;
    kategori: string | null;
    tanggal_surat: string;
    file_name: string | null;
    file_mime: string | null;
    menggantikan_id: string | null;
    menggantikan_nomor: string | null;
    pengunggah_nama: string | null;
    dari_bk: boolean;
    sudah_diganti: boolean;
}

export interface IsianArsip {
    nomor_surat: string;
    judul: string;
    kategori: string;
    tanggal_surat: string;
    menggantikan_id: string | null;
    file: File;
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
    /** Tanpa `peran`: semua guru (petugas piket/upacara). */
    opsiGuru: (peran?: 'wali-kelas' | 'guru-mapel') => ambil<OpsiGuru[]>(axios.get(`${dasar}/guru/opsi`, { params: peran ? { peran } : {} })),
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

    daftarJadwal: () => ambil<JadwalTu[]>(axios.get(`${dasar}/jadwal`)),
    pengampuGuru: (guruId: string) => ambil<PengampuGuru[]>(axios.get(`${dasar}/jadwal/pengampu`, { params: { guru_id: guruId } })),
    buatJadwal: (data: IsianJadwal) => ambil<unknown>(axios.post(`${dasar}/jadwal`, data)),
    ubahJadwal: (id: string, data: IsianJadwal) => ambil<unknown>(axios.put(`${dasar}/jadwal/${id}`, data)),
    hapusJadwal: (id: string) => ambil<null>(axios.delete(`${dasar}/jadwal/${id}`)),

    daftarPiket: (tahunAjaranId?: string) => ambil<PetugasTu[]>(axios.get(`${dasar}/piket`, opsiTahun(tahunAjaranId))),
    buatPiket: (data: IsianPetugas) => ambil<unknown>(axios.post(`${dasar}/piket`, data)),
    ubahPiket: (id: string, data: IsianPetugas) => ambil<unknown>(axios.put(`${dasar}/piket/${id}`, data)),
    hapusPiket: (id: string) => ambil<null>(axios.delete(`${dasar}/piket/${id}`)),

    daftarUpacara: () => ambil<PetugasTu[]>(axios.get(`${dasar}/upacara`)),
    buatUpacara: (data: IsianPetugas) => ambil<unknown>(axios.post(`${dasar}/upacara`, data)),
    ubahUpacara: (id: string, data: IsianPetugas) => ambil<unknown>(axios.put(`${dasar}/upacara/${id}`, data)),
    hapusUpacara: (id: string) => ambil<null>(axios.delete(`${dasar}/upacara/${id}`)),

    daftarPengumuman: () => ambil<PengumumanTu[]>(axios.get(`${dasar}/pengumuman`)),
    buatPengumuman: (data: IsianPengumuman) => ambil<unknown>(axios.post(`${dasar}/pengumuman`, data)),
    ubahPengumuman: (id: string, data: IsianPengumuman) => ambil<unknown>(axios.put(`${dasar}/pengumuman/${id}`, data)),
    hapusPengumuman: (id: string) => ambil<null>(axios.delete(`${dasar}/pengumuman/${id}`)),

    daftarArsip: () => ambil<ArsipTu[]>(axios.get(`${dasar}/arsip-surat`)),
    buatArsip: (data: IsianArsip) => {
        const form = new FormData();
        Object.entries(data).forEach(([k, v]) => {
            if (v !== null) form.append(k, v);
        });
        return ambil<unknown>(axios.post(`${dasar}/arsip-surat`, form));
    },
    /** Alamat berkas arsip; `unduh` = paksa unduh, selain itu dibuka di tab baru. */
    berkasArsip: (id: string, unduh = false) => `${dasar}/arsip-surat/${id}/berkas${unduh ? '?unduh=1' : ''}`,
};
