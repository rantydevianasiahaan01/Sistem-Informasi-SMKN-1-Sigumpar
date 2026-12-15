import axios from 'axios';

import type { Jawaban } from '@/features/input-nilai/api';

/**
 * API modul BK. Kontrak sama dengan `/api/student/bk` sistem lama, dipasang di
 * `/bk/api` dengan sesi Laravel. Tidak ada hapus (K-12).
 */
const dasar = '/bk/api';

export interface SiswaBk {
    siswa_id: string;
    nisn: string | null;
    nama_lengkap: string;
    nama_kelas: string | null;
}

export interface OrangTua {
    id: string;
    nama: string;
    hubungan: string;
    no_hp: string | null;
}

export interface ProfilSiswa extends SiswaBk {
    orang_tua: OrangTua[];
    pemanggilan: { id: string; nomor_surat: string | null; tanggal_panggilan: string; kategori: string; status: string }[];
    pendampingan: { id: string; jenis: string; tanggal: string; topik: string; status: string }[];
    pengembalian: { id: string; nomor_surat: string | null; jenis: string; tanggal_pengajuan: string; status: string }[];
}

interface CatatanDasar {
    id: string;
    siswa_id: string;
    nisn: string | null;
    nama_siswa: string;
    nama_kelas: string | null;
    orang_tua_id: string | null;
    nama_orang_tua: string | null;
    hubungan_orang_tua: string | null;
    status: string;
}

export interface Pemanggilan extends CatatanDasar {
    nomor_surat: string | null;
    tanggal_surat: string | null;
    tanggal_panggilan: string;
    jam: string | null;
    tempat: string | null;
    kategori: string;
    alasan: string;
    hasil_pertemuan: string | null;
    kesepakatan: string | null;
    tindak_lanjut: string | null;
    nama_pembuat: string | null;
}

export interface Pendampingan extends CatatanDasar {
    jenis: string;
    tanggal: string;
    sesi_ke: number | null;
    topik: string;
    permasalahan: string | null;
    uraian_kegiatan: string | null;
    hasil: string | null;
    rencana_tindak_lanjut: string | null;
    nama_pembuat: string | null;
}

export interface Pengembalian extends CatatanDasar {
    nomor_surat: string | null;
    tanggal_pengajuan: string;
    jenis: string;
    tanggal_mulai: string | null;
    tanggal_sampai: string | null;
    alasan: string;
    dasar_pertimbangan: string | null;
    nama_pengaju: string | null;
    diputuskan_oleh: string | null;
    nama_pemutus: string | null;
    tanggal_keputusan: string | null;
    catatan_keputusan: string | null;
}

export interface Lampiran {
    id: string;
    pemanggilan_id: string | null;
    pendampingan_id: string | null;
    pengembalian_id: string | null;
    file_mime: string | null;
    nama_file: string;
    nama_pengunggah: string | null;
    diunggah_pada: string | null;
    url_unduh: string;
}

export interface ArsipSurat {
    id: string;
    jenis_surat: string;
    pemanggilan_id: string | null;
    pendampingan_id: string | null;
    pengembalian_id: string | null;
    nomor_surat: string;
    tanggal_surat: string;
    diterbitkan_pada: string;
    baru?: boolean;
}

export interface Penandatangan {
    nama: string | null;
    nip: string | null;
    jabatan: string;
}

export interface DataSurat {
    jenis_surat: string;
    siswa: SiswaBk;
    orang_tua: OrangTua | null;
    catatan: Partial<Pemanggilan & Pengembalian> & { status: string };
    penandatangan: Penandatangan;
    kepala_sekolah: Penandatangan | null;
    peringatan_penandatangan: string[];
}

export interface Aktivitas {
    id: string;
    aksi: string;
    waktu: string;
    nama_pelaku: string | null;
    data_lama: Record<string, unknown> | null;
    data_baru: Record<string, unknown> | null;
}

/** Tepat satu induk lampiran/surat. */
export type Induk = { pemanggilan_id: string } | { pendampingan_id: string } | { pengembalian_id: string };

export interface JawabanDaftar<T> extends Jawaban<T[]> {
    paging: { halaman: number; batas: number; total: number };
    ringkasan: Record<string, number>;
}

type Params = Record<string, string | number | undefined>;

const ambil = async <T>(janji: Promise<{ data: T }>): Promise<T> => (await janji).data;

const formLampiran = (induk: Induk, file: File): FormData => {
    const form = new FormData();
    Object.entries(induk).forEach(([k, v]) => form.append(k, v));
    form.append('file', file);
    return form;
};

export const bkApi = {
    cariSiswa: (params: Params) => ambil<JawabanDaftar<SiswaBk>>(axios.get(`${dasar}/siswa`, { params })),
    profilSiswa: (id: string) => ambil<Jawaban<ProfilSiswa>>(axios.get(`${dasar}/siswa/${id}`)),
    simpanOrangTua: (siswaId: string, data: Record<string, unknown>) =>
        ambil<Jawaban<OrangTua>>(axios.post(`${dasar}/siswa/${siswaId}/orang-tua`, data)),

    daftarPemanggilan: (params: Params) => ambil<JawabanDaftar<Pemanggilan>>(axios.get(`${dasar}/pemanggilan`, { params })),
    detailPemanggilan: (id: string) => ambil<Jawaban<Pemanggilan>>(axios.get(`${dasar}/pemanggilan/${id}`)),
    buatPemanggilan: (data: Record<string, unknown>) => ambil<Jawaban<Pemanggilan>>(axios.post(`${dasar}/pemanggilan`, data)),
    ubahPemanggilan: (id: string, data: Record<string, unknown>) =>
        ambil<Jawaban<Pemanggilan>>(axios.put(`${dasar}/pemanggilan/${id}`, data)),

    daftarPendampingan: (params: Params) => ambil<JawabanDaftar<Pendampingan>>(axios.get(`${dasar}/pendampingan`, { params })),
    detailPendampingan: (id: string) => ambil<Jawaban<Pendampingan>>(axios.get(`${dasar}/pendampingan/${id}`)),
    buatPendampingan: (data: Record<string, unknown>) => ambil<Jawaban<Pendampingan>>(axios.post(`${dasar}/pendampingan`, data)),
    ubahPendampingan: (id: string, data: Record<string, unknown>) =>
        ambil<Jawaban<Pendampingan>>(axios.put(`${dasar}/pendampingan/${id}`, data)),

    daftarPengembalian: (params: Params) => ambil<JawabanDaftar<Pengembalian>>(axios.get(`${dasar}/pengembalian`, { params })),
    detailPengembalian: (id: string) => ambil<Jawaban<Pengembalian>>(axios.get(`${dasar}/pengembalian/${id}`)),
    ajukanPengembalian: (data: Record<string, unknown>) => ambil<Jawaban<Pengembalian>>(axios.post(`${dasar}/pengembalian`, data)),
    ubahPengembalian: (id: string, data: Record<string, unknown>) =>
        ambil<Jawaban<Pengembalian>>(axios.put(`${dasar}/pengembalian/${id}`, data)),
    putuskanPengembalian: (id: string, data: { keputusan: string; catatan_keputusan: string | null }) =>
        ambil<Jawaban<Pengembalian>>(axios.post(`${dasar}/pengembalian/${id}/keputusan`, data)),
    selesaikanPengembalian: (id: string) => ambil<Jawaban<Pengembalian>>(axios.post(`${dasar}/pengembalian/${id}/selesai`)),
    riwayatPengembalian: (id: string) => ambil<Jawaban<Aktivitas[]>>(axios.get(`${dasar}/pengembalian/${id}/riwayat`)),

    daftarLampiran: (induk: Induk) => ambil<Jawaban<Lampiran[]>>(axios.get(`${dasar}/lampiran`, { params: induk })),
    unggahLampiran: (induk: Induk, file: File) => ambil<Jawaban<Lampiran>>(axios.post(`${dasar}/lampiran`, formLampiran(induk, file))),

    pratinjauSurat: (induk: Induk) => ambil<Jawaban<DataSurat>>(axios.get(`${dasar}/surat/pratinjau`, { params: induk })),
    terbitkanSurat: (data: Induk & { tanggal_surat: string; nomor_surat: string | null }) =>
        ambil<Jawaban<ArsipSurat>>(axios.post(`${dasar}/surat`, data)),
    daftarSurat: (induk: Induk) => ambil<Jawaban<ArsipSurat[]>>(axios.get(`${dasar}/surat`, { params: induk })),
};

/** Semua siswa aktif (API membatasi 200 per halaman, jadi diambil per halaman sampai habis). */
export const ambilSemuaSiswa = async (): Promise<SiswaBk[]> => {
    const semua: SiswaBk[] = [];
    for (let halaman = 1; halaman <= 20; halaman += 1) {
        const res = await bkApi.cariSiswa({ batas: 200, halaman });
        semua.push(...res.data);
        if (res.data.length < 200) break;
    }
    return semua;
};
