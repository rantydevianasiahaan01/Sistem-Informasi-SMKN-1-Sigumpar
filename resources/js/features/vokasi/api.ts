import axios from 'axios';

import type { Jawaban } from '@/features/input-nilai/api';

export interface KelasVokasi {
    id: string;
    nama_kelas: string;
    tingkat: string;
}

export interface SiswaVokasi {
    id: string;
    nisn: string | null;
    nama_lengkap: string;
}

export type StatusLokasi = 'aktif' | 'dipindahkan' | 'selesai';

export interface LokasiPkl {
    id: string;
    siswa_id: string;
    nama_siswa: string;
    nisn: string | null;
    kelas_id: string | null;
    nama_kelas: string | null;
    tahun_ajaran_id: string;
    perusahaan_id: string;
    nama_perusahaan: string;
    alamat: string | null;
    posisi: string | null;
    deskripsi_pekerjaan: string | null;
    pembimbing_industri: string | null;
    kontak_pembimbing: string | null;
    tanggal: string;
    tanggal_selesai: string | null;
    tanggal_berakhir: string | null;
    ada_foto: boolean;
    status: StatusLokasi;
    terkunci: boolean;
    jumlah_pindah: number;
}

export interface PerpindahanPkl {
    id: string;
    siswa_id: string;
    nama_siswa: string;
    nisn: string | null;
    kelas_id: string | null;
    nama_kelas: string | null;
    urutan: number;
    lokasi_asal_id: string;
    nama_perusahaan_asal: string;
    lokasi_tujuan_id: string;
    nama_perusahaan_tujuan: string;
    tanggal_pindah: string;
    alasan: string;
    disetujui_oleh: string;
    ada_dokumen: boolean;
    dicatat_pada: string;
}

export interface ProgresPkl {
    id: string;
    penempatan_id: string;
    siswa_id: string;
    nama_siswa: string;
    nisn: string | null;
    kelas_id: string | null;
    nama_kelas: string | null;
    nama_perusahaan: string;
    minggu_ke: number;
    deskripsi: string;
}

export interface BobotPkl {
    praktik: number;
    sikap: number;
    laporan: number;
    tersimpan: boolean;
}

export interface NilaiPkl {
    id: string | null;
    siswa_id: string;
    nama_siswa: string;
    nisn: string | null;
    kelas_id: string;
    nama_kelas: string;
    nilai_praktik: number | null;
    nilai_sikap: number | null;
    nilai_laporan: number | null;
    nilai_akhir: number | null;
    predikat: string | null;
    catatan: string | null;
}

export interface SoalUkk {
    id: string;
    kelas_id: string;
    nama_kelas: string;
    tahun_ajaran: string;
    judul_tugas: string;
    instruksi: string;
    lampiran: string | null;
    file_nama: string | null;
    ada_file: boolean;
}

interface BarisSiswaSoal {
    id: string;
    siswa_id: string;
    nama_siswa: string;
    nisn: string | null;
    kelas_id: string;
    nama_kelas: string;
    soal_id: string;
    judul_tugas: string;
}

export interface ProgresUkk extends BarisSiswaSoal {
    tahap: string;
    deskripsi: string | null;
    link_bukti: string | null;
    tanggal: string;
}

export interface NilaiUkk extends BarisSiswaSoal {
    nilai_praktik: number | null;
    nilai_sikap: number | null;
    bobot_praktik: number;
    bobot_sikap: number;
    nilai_akhir: number;
    catatan_penguji: string | null;
}

export interface BobotUkk {
    bobot_praktik: number;
    bobot_sikap: number;
    tersimpan: boolean;
}

export interface SertifikatUkk {
    id: string;
    siswa_id: string;
    nama_siswa: string;
    nisn: string | null;
    kelas_id: string;
    nama_kelas: string;
    nomor_sertifikat: string;
    tanggal_terbit: string | null;
    predikat: string | null;
    catatan: string | null;
    file_nama: string | null;
    ada_file: boolean;
}

type Param = Record<string, string | undefined>;
type IsiForm = Record<string, string | Blob | null | undefined>;

export const dasarVokasi = '/vokasi/api';

const ambil = async <T>(url: string, params?: Param): Promise<Jawaban<T>> => (await axios.get<Jawaban<T>>(dasarVokasi + url, { params })).data;
const kirim = async <T>(method: 'post' | 'put' | 'delete', url: string, data?: unknown): Promise<Jawaban<T>> =>
    (await axios.request<Jawaban<T>>({ method, url: dasarVokasi + url, data })).data;

/** FormData tanpa nilai null/undefined. */
export const formData = (isi: IsiForm): FormData => {
    const fd = new FormData();
    Object.entries(isi).forEach(([k, v]) => {
        if (v !== null && v !== undefined) fd.append(k, v);
    });
    return fd;
};

/** Hanya kirim tahun_ajaran_id bila dipilih (kosong = server memakai tahun aktif). */
export const denganTa = (ta: string, lain: Param = {}): Param => (ta ? { ...lain, tahun_ajaran_id: ta } : lain);

/** URL berkas privat (foto lokasi, dokumen perpindahan, soal, sertifikat). */
export const urlBerkasVokasi = (jenis: 'lokasi' | 'perpindahan' | 'soal' | 'sertifikat', id: string): string =>
    ({
        lokasi: `${dasarVokasi}/pkl/lokasi/${id}/foto`,
        perpindahan: `${dasarVokasi}/pkl/perpindahan/${id}/dokumen`,
        soal: `${dasarVokasi}/ukk/soal/${id}/berkas`,
        sertifikat: `${dasarVokasi}/ukk/sertifikat/${id}/berkas`,
    })[jenis];

/** API Vokasi (`/vokasi/api/*`, PklApiController & UkkApiController). */
export const vokasiApi = {
    getKelas: (ta: string) => ambil<KelasVokasi[]>('/kelas', denganTa(ta)),
    getSiswa: (kelasId: string) => ambil<SiswaVokasi[]>('/siswa', { kelas_id: kelasId }),

    getLokasi: (params: Param) => ambil<LokasiPkl[]>('/pkl/lokasi', params),
    simpanLokasi: (isi: IsiForm, id?: string | null) => kirim<{ id: string }>('post', id ? `/pkl/lokasi/${id}` : '/pkl/lokasi', formData(isi)),
    hapusLokasi: (id: string) => kirim<null>('delete', `/pkl/lokasi/${id}`),

    getPerpindahan: (params: Param) => ambil<PerpindahanPkl[]>('/pkl/perpindahan', params),
    simpanPerpindahan: (isi: IsiForm) => kirim<{ id: string }>('post', '/pkl/perpindahan', formData(isi)),

    getProgres: (params: Param) => ambil<ProgresPkl[]>('/pkl/progres', params),
    simpanProgres: (isi: { kelas_id: string; siswa_id: string; minggu_ke: string; deskripsi: string }, id?: string | null) =>
        id ? kirim<{ id: string }>('put', `/pkl/progres/${id}`, isi) : kirim<{ id: string }>('post', '/pkl/progres', isi),
    hapusProgres: (id: string) => kirim<null>('delete', `/pkl/progres/${id}`),

    getNilai: (kelasId: string) => ambil<{ bobot: BobotPkl; siswa: NilaiPkl[] }>('/pkl/nilai', { kelas_id: kelasId }),
    simpanNilai: (isi: {
        kelas_id: string;
        bobot: { praktik: number; sikap: number; laporan: number };
        data_nilai: { siswa_id: string; nilai_praktik: number; nilai_sikap: number; nilai_laporan: number; catatan: string }[];
    }) => kirim<{ jumlah: number }>('post', '/pkl/nilai', isi),

    getSoal: (params: Param) => ambil<SoalUkk[]>('/ukk/soal', params),
    simpanSoal: (isi: IsiForm) => kirim<{ id: string }>('post', '/ukk/soal', formData(isi)),

    getProgresUkk: (params: Param) => ambil<ProgresUkk[]>('/ukk/progres', params),
    simpanProgresUkk: (isi: Record<string, string>) => kirim<{ id: string }>('post', '/ukk/progres', isi),
    hapusProgresUkk: (id: string) => kirim<null>('delete', `/ukk/progres/${id}`),

    getBobotUkk: (ta: string) => ambil<BobotUkk>('/ukk/bobot', denganTa(ta)),
    simpanBobotUkk: (isi: { tahun_ajaran_id?: string; bobot_praktik: number; bobot_sikap: number }) => kirim<BobotUkk>('put', '/ukk/bobot', isi),
    getNilaiUkk: (params: Param) => ambil<NilaiUkk[]>('/ukk/nilai', params),
    simpanNilaiUkk: (isi: Record<string, string | number>) => kirim<{ nilai_akhir: number }>('post', '/ukk/nilai', isi),
    hapusNilaiUkk: (id: string) => kirim<null>('delete', `/ukk/nilai/${id}`),

    getSertifikat: (params: Param) => ambil<SertifikatUkk[]>('/ukk/sertifikat', params),
    simpanSertifikat: (isi: IsiForm) => kirim<{ id: string }>('post', '/ukk/sertifikat', formData(isi)),
    hapusSertifikat: (id: string) => kirim<null>('delete', `/ukk/sertifikat/${id}`),
};
