import axios from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { absensiGuruApi } from './api';

const jawab = (data: unknown) => Promise.resolve({ data: { success: true, message: 'OK', data } });

describe('API Absensi Guru', () => {
    afterEach(() => vi.restoreAllMocks());

    it('memuat riwayat dan mengirim foto sebagai multipart', async () => {
        const get = vi.spyOn(axios, 'get').mockImplementation(() => jawab({ hari_ini: '2026-12-17', riwayat: [] }));
        const post = vi.spyOn(axios, 'post').mockImplementation(() => jawab({ id: 'ag1' }));

        expect((await absensiGuruApi.getRiwayat({ tahun_ajaran_id: 't1' })).data.hari_ini).toBe('2026-12-17');
        expect(get).toHaveBeenCalledWith('/guru/absensi-guru/data', { params: { tahun_ajaran_id: 't1' } });

        await absensiGuruApi.simpan({
            jenis: 'Masuk',
            foto: new File(['x'], 'selfie.png', { type: 'image/png' }),
            keterangan: 'Tepat',
            forceTerlambat: false,
        });
        let data = post.mock.calls[0]![1] as FormData;
        expect(post.mock.calls[0]![0]).toBe('/guru/absensi-guru/data');
        expect(data.get('jenis')).toBe('Masuk');
        expect((data.get('foto') as File).name).toBe('selfie.png');
        expect(data.get('keterangan')).toBe('Tepat');
        expect(data.has('force_terlambat')).toBe(false);

        await absensiGuruApi.simpan({ jenis: 'Pulang', foto: new Blob(['y'], { type: 'image/jpeg' }), keterangan: '', forceTerlambat: true });
        data = post.mock.calls[1]![1] as FormData;
        expect((data.get('foto') as File).name).toBe('foto-absensi.jpg');
        expect(data.get('force_terlambat')).toBe('1');
    });
});
