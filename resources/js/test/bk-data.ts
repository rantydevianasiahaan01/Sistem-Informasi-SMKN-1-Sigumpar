import axios from 'axios';

import type { Aktivitas, DataSurat, Lampiran, OrangTua, Pemanggilan, Pendampingan, Pengembalian, ProfilSiswa, SiswaBk } from '@/features/bk/api';

/** Data contoh untuk tes modul BK. */

export const ok = <T>(data: T) => Promise.resolve({ success: true, message: 'OK', data });
export const okDaftar = <T>(data: T[], ringkasan: Record<string, number> = {}, total = data.length) =>
    Promise.resolve({ success: true, message: 'OK', data, paging: { halaman: 1, batas: 200, total }, ringkasan });
export const galat = (message: string) =>
    Object.assign(new axios.AxiosError('x'), { response: { data: { message }, status: 400, statusText: '', headers: {}, config: {} } });

export const SISWA: SiswaBk[] = [
    { siswa_id: 's1', nisn: '001', nama_lengkap: 'Andreas Sitorus', nama_kelas: 'XII TKJ 1' },
    { siswa_id: 's2', nisn: null, nama_lengkap: 'Bunga', nama_kelas: 'XII TKJ 1' },
    { siswa_id: 's3', nisn: '003', nama_lengkap: 'Citra', nama_kelas: 'X RPL' },
    { siswa_id: 's4', nisn: '004', nama_lengkap: 'Tanpa Kelas', nama_kelas: null },
];

export const ORTU: OrangTua[] = [
    { id: 'o1', nama: 'Rosmaida', hubungan: 'ibu', no_hp: '0812' },
    { id: 'o2', nama: 'Hotman', hubungan: 'ayah', no_hp: null },
];

export const profil = (isi: Partial<ProfilSiswa> = {}): ProfilSiswa => ({
    ...SISWA[0]!,
    orang_tua: ORTU,
    pemanggilan: [{ id: 'p1', nomor_surat: null, tanggal_panggilan: '2026-11-20', kategori: 'perilaku', status: 'selesai' }],
    pendampingan: [{ id: 'd1', jenis: 'pembinaan', tanggal: '2026-11-10', topik: 'Disiplin', status: 'masih_berjalan' }],
    pengembalian: [],
    ...isi,
});

const dasar = {
    siswa_id: 's1',
    nisn: '001',
    nama_siswa: 'Andreas Sitorus',
    nama_kelas: 'XII TKJ 1',
    orang_tua_id: 'o1',
    nama_orang_tua: 'Rosmaida',
    hubungan_orang_tua: 'ibu',
};

export const pemanggilan = (isi: Partial<Pemanggilan> = {}): Pemanggilan => ({
    ...dasar,
    id: 'p1',
    status: 'dijadwalkan',
    nomor_surat: '421/BK/1',
    tanggal_surat: '2026-11-18',
    tanggal_panggilan: '2026-11-20',
    jam: '09:00',
    tempat: 'Ruang BK',
    kategori: 'perilaku',
    alasan: 'Sering bolos',
    hasil_pertemuan: null,
    kesepakatan: null,
    tindak_lanjut: null,
    nama_pembuat: 'Rina BK',
    ...isi,
});

export const pendampingan = (isi: Partial<Pendampingan> = {}): Pendampingan => ({
    ...dasar,
    id: 'd1',
    status: 'masih_berjalan',
    jenis: 'pendampingan',
    tanggal: '2026-11-10',
    sesi_ke: 1,
    topik: 'Motivasi belajar',
    permasalahan: 'Malas',
    uraian_kegiatan: null,
    hasil: null,
    rencana_tindak_lanjut: null,
    nama_pembuat: 'Rina BK',
    ...isi,
});

export const pengembalian = (isi: Partial<Pengembalian> = {}): Pengembalian => ({
    ...dasar,
    id: 'k1',
    status: 'diajukan',
    nomor_surat: '421/BK/K1',
    tanggal_pengajuan: '2026-11-25',
    jenis: 'sementara',
    tanggal_mulai: '2026-12-01',
    tanggal_sampai: '2026-12-14',
    alasan: 'Pelanggaran berat',
    dasar_pertimbangan: 'Riwayat',
    nama_pengaju: 'Rina BK',
    diputuskan_oleh: null,
    nama_pemutus: null,
    tanggal_keputusan: null,
    catatan_keputusan: null,
    ...isi,
});

export const lampiran = (isi: Partial<Lampiran> = {}): Lampiran => ({
    id: 'l1',
    pemanggilan_id: 'p1',
    pendampingan_id: null,
    pengembalian_id: null,
    file_mime: 'application/pdf',
    nama_file: 'bk-1.pdf',
    nama_pengunggah: 'Rina BK',
    diunggah_pada: '2026-11-20 02:00',
    url_unduh: '/bk/api/lampiran/l1',
    ...isi,
});

export const dataSurat = (isi: Partial<DataSurat> = {}): DataSurat => ({
    jenis_surat: 'pemanggilan_ortu',
    siswa: SISWA[0]!,
    orang_tua: ORTU[0]!,
    catatan: pemanggilan(),
    penandatangan: { nama: 'Rina BK', nip: '1980', jabatan: 'Guru BK' },
    kepala_sekolah: { nama: 'Arie', nip: '1970', jabatan: 'Kepala Sekolah' },
    peringatan_penandatangan: [],
    ...isi,
});

export const aktivitas = (aksi: string, data_baru: Record<string, unknown> | null = null, data_lama: Record<string, unknown> | null = null): Aktivitas => ({
    id: aksi,
    aksi,
    waktu: '2026-11-30T04:54:00Z',
    nama_pelaku: 'Rina BK',
    data_lama,
    data_baru,
});
