import axios, { AxiosError, AxiosHeaders } from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { inputNilaiApi, pesanError } from './api';

const jawab = (data: unknown) => Promise.resolve({ data: { success: true, message: 'OK', data } });

describe('API Input Nilai', () => {
    afterEach(() => vi.restoreAllMocks());

    it('memanggil endpoint /guru/nilai yang sama dengan kontrak lama', async () => {
        const get = vi.spyOn(axios, 'get').mockImplementation(() => jawab([]));
        const put = vi.spyOn(axios, 'put').mockImplementation(() => jawab(null));
        const post = vi.spyOn(axios, 'post').mockImplementation(() => jawab({ id: 'h1' }));
        const del = vi.spyOn(axios, 'delete').mockImplementation(() => jawab(null));

        await inputNilaiApi.getTahunAjaran();
        await inputNilaiApi.getPengampu({ tahun_ajaran_id: 't1' });
        await inputNilaiApi.getTabelNilai('p1', { semester: 'ganjil' });
        await inputNilaiApi.getRiwayat('p1', { semester: 'genap' });
        await inputNilaiApi.simpanNilai('p1', { nilai: [] });
        await inputNilaiApi.simpanBobot('p1', { semester: 'ganjil' });
        await inputNilaiApi.simpanKonversiPerilaku('p1', { A: 90 });
        expect(await inputNilaiApi.buatHarian('p1', { judul: 'x' })).toEqual({ success: true, message: 'OK', data: { id: 'h1' } });
        await inputNilaiApi.simpanHarian('h1', { judul: 'y' });
        await inputNilaiApi.hapusHarian('h1');

        expect(get.mock.calls.map((c) => c[0])).toEqual([
            '/guru/nilai/tahun-ajaran',
            '/guru/nilai/pengampu',
            '/guru/nilai/pengampu/p1',
            '/guru/nilai/pengampu/p1/riwayat',
        ]);
        expect(put.mock.calls.map((c) => c[0])).toEqual([
            '/guru/nilai/pengampu/p1',
            '/guru/nilai/pengampu/p1/bobot',
            '/guru/nilai/pengampu/p1/konversi-perilaku',
            '/guru/nilai/harian/h1',
        ]);
        expect(post).toHaveBeenCalledWith('/guru/nilai/pengampu/p1/harian', { judul: 'x' });
        expect(del).toHaveBeenCalledWith('/guru/nilai/harian/h1');
    });

    it('pesanError memakai pesan server bila ada', () => {
        const galat = (data?: unknown) =>
            new AxiosError('x', '400', undefined, undefined, {
                data,
                status: 400,
                statusText: 'Bad',
                headers: {},
                config: { headers: new AxiosHeaders() },
            });

        expect(pesanError(galat({ message: 'Total bobot harus 100' }), 'cadangan')).toBe('Total bobot harus 100');
        expect(pesanError(galat({}), 'cadangan')).toBe('cadangan');
        expect(pesanError(new AxiosError('tanpa respons'), 'cadangan')).toBe('cadangan');
        expect(pesanError(new Error('lain'), 'cadangan')).toBe('cadangan');
    });
});
