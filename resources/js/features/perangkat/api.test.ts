import axios from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { perangkatApi, urlBerkas } from './api';

const jawab = (data: unknown) => Promise.resolve({ data: { success: true, message: 'OK', data } });

describe('API Perangkat Pembelajaran', () => {
    afterEach(() => vi.restoreAllMocks());

    it('memanggil endpoint /guru/perangkat', async () => {
        const get = vi.spyOn(axios, 'get').mockImplementation(() => jawab([]));
        const post = vi.spyOn(axios, 'post').mockImplementation(() => jawab({ id: 'd1' }));
        const del = vi.spyOn(axios, 'delete').mockImplementation(() => jawab(null));

        await perangkatApi.getDaftar({ tahun_ajaran_id: 't1' });
        expect(get).toHaveBeenCalledWith('/guru/perangkat/data', { params: { tahun_ajaran_id: 't1' } });

        const file = new File(['%PDF'], 'rpp.pdf', { type: 'application/pdf' });
        await perangkatApi.unggah({ nama_dokumen: 'RPP', jenis_dokumen: 'RPP', file });
        let data = post.mock.calls[0]![1] as FormData;
        expect(post.mock.calls[0]![0]).toBe('/guru/perangkat/data');
        expect(data.get('nama_dokumen')).toBe('RPP');
        expect(data.get('jenis_dokumen')).toBe('RPP');
        expect((data.get('file') as File).name).toBe('rpp.pdf');
        expect(data.has('parent_id')).toBe(false);

        await perangkatApi.unggah({ nama_dokumen: 'RPP v2', jenis_dokumen: 'RPP', file, parent_id: 'd1' });
        data = post.mock.calls[1]![1] as FormData;
        expect(data.get('parent_id')).toBe('d1');

        expect((await perangkatApi.hapus('d1')).success).toBe(true);
        expect(del).toHaveBeenCalledWith('/guru/perangkat/d1');

        expect(urlBerkas('d1')).toBe('/guru/perangkat/d1/berkas');
        expect(urlBerkas('d1', true)).toBe('/guru/perangkat/d1/berkas?unduh=1');
    });
});
