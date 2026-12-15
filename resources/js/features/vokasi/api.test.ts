import axios from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { denganTa, formData, urlBerkasVokasi, vokasiApi } from './api';
import { angka, inisial, isian, labelPenyetuju, lencanaNilai, periodeLokasi, predikatPkl, tanggalPendek, warnaNilai } from './pkl';

const jawab = (data: unknown) => Promise.resolve({ data: { success: true, message: 'OK', data } });

describe('API Vokasi', () => {
    afterEach(() => vi.restoreAllMocks());

    it('memanggil endpoint GET dengan parameter', async () => {
        const get = vi.spyOn(axios, 'get').mockImplementation(() => jawab([]));
        await vokasiApi.getKelas('t1');
        await vokasiApi.getKelas('');
        await vokasiApi.getSiswa('k1');
        await vokasiApi.getLokasi({ siswa_id: 's1' });
        await vokasiApi.getPerpindahan({});
        await vokasiApi.getProgres({});
        await vokasiApi.getNilai('k1');
        await vokasiApi.getSoal({});
        await vokasiApi.getProgresUkk({});
        await vokasiApi.getBobotUkk('t1');
        await vokasiApi.getNilaiUkk({});
        await vokasiApi.getSertifikat({});
        expect(get.mock.calls.map((c) => c[0])).toEqual([
            '/vokasi/api/kelas',
            '/vokasi/api/kelas',
            '/vokasi/api/siswa',
            '/vokasi/api/pkl/lokasi',
            '/vokasi/api/pkl/perpindahan',
            '/vokasi/api/pkl/progres',
            '/vokasi/api/pkl/nilai',
            '/vokasi/api/ukk/soal',
            '/vokasi/api/ukk/progres',
            '/vokasi/api/ukk/bobot',
            '/vokasi/api/ukk/nilai',
            '/vokasi/api/ukk/sertifikat',
        ]);
        expect(get.mock.calls[0]![1]).toEqual({ params: { tahun_ajaran_id: 't1' } });
        expect(get.mock.calls[1]![1]).toEqual({ params: {} });
    });

    it('mengirim data simpan, ubah, dan hapus', async () => {
        const req = vi.spyOn(axios, 'request').mockImplementation(() => jawab({ id: 'x' }));
        await vokasiApi.simpanLokasi({ kelas_id: 'k1', foto: null });
        await vokasiApi.simpanLokasi({ kelas_id: 'k1' }, 'l1');
        await vokasiApi.hapusLokasi('l1');
        await vokasiApi.simpanPerpindahan({ alasan: 'x' });
        await vokasiApi.simpanProgres({ kelas_id: 'k', siswa_id: 's', minggu_ke: '1', deskripsi: '' });
        await vokasiApi.simpanProgres({ kelas_id: 'k', siswa_id: 's', minggu_ke: '1', deskripsi: '' }, 'p1');
        await vokasiApi.hapusProgres('p1');
        await vokasiApi.simpanNilai({ kelas_id: 'k', bobot: { praktik: 50, sikap: 30, laporan: 20 }, data_nilai: [] });
        await vokasiApi.simpanSoal({ judul_tugas: 'x' });
        await vokasiApi.simpanProgresUkk({ tahap: 'x' });
        await vokasiApi.hapusProgresUkk('u1');
        await vokasiApi.simpanBobotUkk({ bobot_praktik: 70, bobot_sikap: 30 });
        await vokasiApi.simpanNilaiUkk({ nilai_praktik: 90 });
        await vokasiApi.hapusNilaiUkk('n1');
        await vokasiApi.simpanSertifikat({ nomor_sertifikat: 'x' });
        await vokasiApi.hapusSertifikat('c1');
        expect(req.mock.calls.map((c) => `${c[0].method} ${c[0].url}`)).toEqual([
            'post /vokasi/api/pkl/lokasi',
            'post /vokasi/api/pkl/lokasi/l1',
            'delete /vokasi/api/pkl/lokasi/l1',
            'post /vokasi/api/pkl/perpindahan',
            'post /vokasi/api/pkl/progres',
            'put /vokasi/api/pkl/progres/p1',
            'delete /vokasi/api/pkl/progres/p1',
            'post /vokasi/api/pkl/nilai',
            'post /vokasi/api/ukk/soal',
            'post /vokasi/api/ukk/progres',
            'delete /vokasi/api/ukk/progres/u1',
            'put /vokasi/api/ukk/bobot',
            'post /vokasi/api/ukk/nilai',
            'delete /vokasi/api/ukk/nilai/n1',
            'post /vokasi/api/ukk/sertifikat',
            'delete /vokasi/api/ukk/sertifikat/c1',
        ]);
        const fd = req.mock.calls[0]![0].data as FormData;
        expect(fd.get('kelas_id')).toBe('k1');
        expect(fd.has('foto')).toBe(false);
    });

    it('bantuan URL dan parameter', () => {
        expect(formData({ a: 'x', b: undefined, c: null }).has('b')).toBe(false);
        expect(denganTa('', { a: '1' })).toEqual({ a: '1' });
        expect(denganTa('t')).toEqual({ tahun_ajaran_id: 't' });
        expect(urlBerkasVokasi('lokasi', '1')).toBe('/vokasi/api/pkl/lokasi/1/foto');
        expect(urlBerkasVokasi('perpindahan', '1')).toBe('/vokasi/api/pkl/perpindahan/1/dokumen');
        expect(urlBerkasVokasi('soal', '1')).toBe('/vokasi/api/ukk/soal/1/berkas');
        expect(urlBerkasVokasi('sertifikat', '1')).toBe('/vokasi/api/ukk/sertifikat/1/berkas');
    });
});

describe('Fungsi bantu PKL', () => {
    it('label, tanggal, dan nilai', () => {
        expect(labelPenyetuju('waka_humas')).toBe('Waka Humas');
        expect(labelPenyetuju('lain')).toBe('lain');
        expect(labelPenyetuju('')).toBe('–');
        expect(tanggalPendek('2026-11-16')).toBe('16 Nov 2026');
        expect(tanggalPendek(null)).toBe('–');
        expect(periodeLokasi({ tanggal: '2026-01-02', tanggal_selesai: null })).toBe('02 Jan 2026 – sekarang');
        expect(periodeLokasi({ tanggal: '2026-01-02', tanggal_selesai: '2026-03-04' }, true)).toBe('02 Jan 2026 – 04 Mar 2026 (estimasi)');
        expect(periodeLokasi({ tanggal: '2026-01-02', tanggal_selesai: '2026-03-04' })).toBe('02 Jan 2026 – 04 Mar 2026');
        expect(inisial('budi  santoso tua')).toBe('BS');
        expect([95, 85, 75, 10].map(predikatPkl)).toEqual(['Sangat Baik', 'Baik', 'Cukup', 'Perlu Bimbingan']);
        expect(warnaNilai(85)).toBe('text-blue-600');
        expect(lencanaNilai(75)).toBe('bg-yellow-100 text-yellow-700');
        expect([angka(''), angka('7'), angka(null)]).toEqual([0, 7, 0]);
        expect([isian(null), isian(80)]).toEqual(['', '80']);
    });
});
