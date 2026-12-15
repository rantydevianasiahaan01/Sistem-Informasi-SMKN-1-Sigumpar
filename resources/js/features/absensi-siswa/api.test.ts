import axios from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { absensiSiswaApi } from './api';

const jawab = (data: unknown) => Promise.resolve({ data: { success: true, message: 'OK', data } });

describe('API Absensi Siswa', () => {
    afterEach(() => vi.restoreAllMocks());

    it('memanggil endpoint /guru/absensi-siswa', async () => {
        const get = vi.spyOn(axios, 'get').mockImplementation(() => jawab([]));
        const post = vi.spyOn(axios, 'post').mockImplementation(() => jawab({ jumlah: 1 }));

        await absensiSiswaApi.getJadwal({ tahun_ajaran_id: 't1' });
        await absensiSiswaApi.getPengampu();
        await absensiSiswaApi.getSiswa('j1');
        await absensiSiswaApi.getAbsensi({ jadwal_id: 'j1', tanggal: '2026-12-17' });
        await absensiSiswaApi.getRekap({ pengampu_id: 'p1' });
        const hasil = await absensiSiswaApi.simpan({ jadwal_id: 'j1', tanggal: '2026-12-17', data_absensi: [] });

        expect(get.mock.calls).toEqual([
            ['/guru/absensi-siswa/jadwal', { params: { tahun_ajaran_id: 't1' } }],
            ['/guru/absensi-siswa/pengampu', { params: undefined }],
            ['/guru/absensi-siswa/siswa', { params: { jadwal_id: 'j1' } }],
            ['/guru/absensi-siswa/data', { params: { jadwal_id: 'j1', tanggal: '2026-12-17' } }],
            ['/guru/absensi-siswa/rekap', { params: { pengampu_id: 'p1' } }],
        ]);
        expect(post).toHaveBeenCalledWith('/guru/absensi-siswa/data', { jadwal_id: 'j1', tanggal: '2026-12-17', data_absensi: [] });
        expect(hasil.data).toEqual({ jumlah: 1 });
    });
});
