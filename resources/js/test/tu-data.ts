import axios from 'axios';

import type { ArsipTu, GuruTu, JadwalTu, KelasTu, MapelTu, OpsiGuru, PengampuGuru, PengumumanTu, Peran, PetugasTu, SiswaTu, TahunAjaranTu } from '@/features/tu/api';

/** Data uji halaman data master Tata Usaha. */

export const ok = <T>(data: T, message = 'OK') => Promise.resolve({ success: true, message, data });

export const galat = (message: string) =>
    Object.assign(new axios.AxiosError('x'), { response: { data: { message }, status: 409, statusText: '', headers: {}, config: {} } });

/** Janji yang baru selesai saat `selesai()` dipanggil (untuk memeriksa tampilan "Menyimpan..."). */
export function tunda<T>() {
    let selesai!: (v: T) => void;
    const janji = new Promise<T>((r) => {
        selesai = r;
    });
    return { janji, selesai };
}

export const TAHUN: TahunAjaranTu[] = [
    { id: 't1', label: '2026/2027', tanggal_mulai: '2026-07-13', tanggal_selesai: '2027-06-30', is_active: true },
    { id: 't0', label: '2025/2026', tanggal_mulai: null, tanggal_selesai: null, is_active: false },
];

/** Bentuk `/tahun-ajaran/daftar` untuk filter halaman. */
export const DAFTAR_TA = [
    { id: 't1', label: '2026/2027', is_active: true },
    { id: 't0', label: '2025/2026', is_active: false },
];

export const KELAS: KelasTu[] = [
    { id: 'k1', nama_kelas: 'X TKJ 1', tingkat: 'X', jurusan: null, kelas_tahun_ajaran_id: 'r1', wali_kelas_id: 'g1', wali_kelas_nama: 'Hotman Pardede' },
    { id: 'k2', nama_kelas: 'XI RPL 1', tingkat: 'XI', jurusan: null, kelas_tahun_ajaran_id: null, wali_kelas_id: null, wali_kelas_nama: null },
    { id: 'k3', nama_kelas: 'XII TKJ 2', tingkat: 'XII', jurusan: null, kelas_tahun_ajaran_id: 'r3', wali_kelas_id: 'g9', wali_kelas_nama: 'Wali Lama' },
];

export const WALI: OpsiGuru[] = [
    { id: 'g1', nama_lengkap: 'Hotman Pardede', nip: '1980' },
    { id: 'g2', nama_lengkap: 'Rina Simanjuntak', nip: null },
];

export const SISWA: SiswaTu[] = [
    { id: 's1', nisn: '0011', nama_lengkap: 'Andreas Sitorus', jenis_kelamin: 'L', kelas_id: 'k1', nama_kelas: 'X TKJ 1' },
    { id: 's2', nisn: '0022', nama_lengkap: 'Bunga Lubis', jenis_kelamin: null, kelas_id: null, nama_kelas: null },
];

export const MAPEL: MapelTu[] = [
    { id: 'p-p1', mapel_id: 'm1', nama_mapel: 'Matematika', kelas_id: 'k1', nama_kelas: 'X TKJ 1', guru_id: 'g1', nama_guru: 'Hotman Pardede', pengampu_id: 'p1' },
    { id: 'p-p2', mapel_id: 'm2', nama_mapel: 'Fisika', kelas_id: 'k2', nama_kelas: 'XI RPL 1', guru_id: 'g9', nama_guru: 'Guru Lama', pengampu_id: 'p2' },
    { id: 'm-m3', mapel_id: 'm3', nama_mapel: 'Kimia', kelas_id: null, nama_kelas: null, guru_id: null, nama_guru: null, pengampu_id: null },
];

export const PERAN: Peran[] = [
    { nama: 'guru-mapel', label: 'Guru Mata Pelajaran' },
    { nama: 'wali-kelas', label: 'Wali Kelas' },
    { nama: 'bk', label: 'Bimbingan Konseling' },
];

export const GURU: GuruTu[] = [
    {
        id: 'g1',
        nip: '1980',
        nama_lengkap: 'Hotman Pardede',
        email: 'hotman@smkn1.sch.id',
        no_telepon: '0812',
        jabatan: null,
        akun: { id: 'u1', username: 'hotman', roles: ['guru-mapel', 'wali-kelas', 'peran-baru'] },
        mapel: ['Matematika (X TKJ 1)'],
    },
    { id: 'g2', nip: null, nama_lengkap: 'rina Simanjuntak', email: null, no_telepon: null, jabatan: null, akun: null, mapel: [] },
];

/** Daftar panjang untuk menguji paginasi (12 baris). */
export const banyak = <T extends { id: string }>(contoh: T, ubah: (i: number) => Partial<T>): T[] =>
    Array.from({ length: 12 }, (_, i) => ({ ...contoh, id: `${contoh.id}-${i}`, ...ubah(i) }));

export const JADWAL: JadwalTu[] = [
    { id: 'j1', pengampu_id: 'p1', hari: 'Senin', jam_ke: 1, ruang: 'R. 101', waktu_mulai: '07:00', waktu_berakhir: '07:45', mata_pelajaran: 'Matematika', kelas_id: 'k1', nama_kelas: 'X TKJ 1', guru_id: 'g1', nama_guru: 'Hotman Pardede' },
    { id: 'j2', pengampu_id: 'p2', hari: 'Senin', jam_ke: null, ruang: null, waktu_mulai: '07:45', waktu_berakhir: '08:30', mata_pelajaran: 'Fisika', kelas_id: 'k2', nama_kelas: 'XI RPL 1', guru_id: 'g9', nama_guru: 'Guru Lama' },
    { id: 'j3', pengampu_id: 'p1', hari: 'Selasa', jam_ke: 2, ruang: 'Lab', waktu_mulai: '08:00', waktu_berakhir: '08:45', mata_pelajaran: 'Matematika', kelas_id: 'k1', nama_kelas: 'X TKJ 1', guru_id: 'g1', nama_guru: 'Hotman Pardede' },
];

export const AJAR: PengampuGuru[] = [
    { id: 'p1', nama_mapel: 'Matematika', kelas_id: 'k1', nama_kelas: 'X TKJ 1' },
    { id: 'p3', nama_mapel: 'Fisika', kelas_id: 'k3', nama_kelas: 'XII TKJ 2' },
];

export const PIKET: PetugasTu[] = [
    { id: 'pk1', tanggal: '2026-08-03', guru_id: 'g1', nama_guru: 'Hotman Pardede', keterangan: 'Pagi' },
    { id: 'pk2', tanggal: '2026-08-03', guru_id: 'g9', nama_guru: 'Guru Lama', keterangan: null },
    { id: 'pk3', tanggal: '2026-08-04', guru_id: 'g2', nama_guru: 'Rina Simanjuntak', keterangan: null },
];

export const UPACARA: PetugasTu[] = [
    { id: 'u1', tanggal: '2026-08-17', guru_id: 'g1', nama_guru: 'Hotman Pardede', tugas: 'Pembina', keterangan: 'HUT RI' },
    { id: 'u2', tanggal: '2026-08-10', guru_id: null, nama_guru: null, tugas: 'MC', keterangan: null },
];

export const PENGUMUMAN: PengumumanTu[] = [
    { id: 'n1', judul: 'Libur Semester', isi: 'Sekolah libur.', tanggal_berakhir: '2026-12-31', created_at: null, pembuat_nama: 'Tata Usaha' },
    { id: 'n2', judul: 'Rapat Guru', isi: null, tanggal_berakhir: null, created_at: null, pembuat_nama: null },
];

const ARSIP_DASAR = { kategori: null, file_mime: 'application/pdf', menggantikan_id: null, menggantikan_nomor: null, pengunggah_nama: null, dari_bk: false, sudah_diganti: false };
export const ARSIP: ArsipTu[] = [
    { ...ARSIP_DASAR, id: 'a2', nomor_surat: '001a/SMK/2026', judul: 'Edaran Ujian', kategori: 'Edaran', tanggal_surat: '2026-12-15', file_name: 'edaran-revisi.pdf', menggantikan_id: 'a1', menggantikan_nomor: '001/SMK/2026' },
    { ...ARSIP_DASAR, id: 'a1', nomor_surat: '001/SMK/2026', judul: 'Edaran Ujian', tanggal_surat: '2026-12-14', file_name: null, sudah_diganti: true },
    { ...ARSIP_DASAR, id: 'a3', nomor_surat: 'BK/001', judul: 'Panggilan Orang Tua', kategori: 'BK - Panggilan Orang Tua', tanggal_surat: '2026-12-01', file_name: null, file_mime: null, dari_bk: true },
];
