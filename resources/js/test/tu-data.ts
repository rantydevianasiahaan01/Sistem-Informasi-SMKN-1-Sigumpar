import axios from 'axios';

import type { GuruTu, KelasTu, MapelTu, OpsiGuru, Peran, SiswaTu, TahunAjaranTu } from '@/features/tu/api';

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
