import axios from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { urlBerkasPerangkat, wakaApi } from './api';
import { cocok, hariIniWib, jamWib } from './Komponen';

const jawab = (data: unknown) => Promise.resolve({ data: { success: true, message: 'OK', data } });

describe('API Waka', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        vi.useRealTimers();
    });

    it('memanggil endpoint dengan parameter yang diisi saja', async () => {
        const get = vi.spyOn(axios, 'get').mockImplementation(() => jawab([]));
        const post = vi.spyOn(axios, 'post').mockImplementation(() => jawab({}));
        await wakaApi.getAbsensiGuru({ tahun_ajaran_id: 't1', tanggal: '' });
        await wakaApi.getPerangkat({ tahun_ajaran_id: '' });
        await wakaApi.getKelas({ tahun_ajaran_id: 't1' });
        await wakaApi.getParenting({ tahun_ajaran_id: 't1', kelas_id: 'k1' });
        await wakaApi.review('p1', { status: 'revisi', komentar: 'Lengkapi' });

        expect(get.mock.calls).toEqual([
            ['/waka/api/absensi-guru', { params: { tahun_ajaran_id: 't1' } }],
            ['/waka/api/perangkat', { params: {} }],
            ['/waka/api/kelas', { params: { tahun_ajaran_id: 't1' } }],
            ['/waka/api/parenting', { params: { tahun_ajaran_id: 't1', kelas_id: 'k1' } }],
        ]);
        expect(post).toHaveBeenCalledWith('/waka/api/perangkat/p1/review', {
            status: 'revisi',
            komentar: 'Lengkapi',
        });
        expect(urlBerkasPerangkat('p1')).toBe('/waka/api/perangkat/p1/berkas');
        expect(urlBerkasPerangkat('p1', true)).toBe('/waka/api/perangkat/p1/berkas?unduh=1');
    });

    it('format waktu WIB dan pencarian', () => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date('2026-12-14T18:30:00Z'));
        expect(hariIniWib()).toBe('2026-12-15');
        expect(jamWib('2026-12-15T00:30:00Z')).toBe('07.30 WIB');
        expect(jamWib(null)).toBe('-');
        expect(cocok('', null)).toBe(true);
        expect(cocok('mat', null, 'Matematika')).toBe(true);
        expect(cocok('fis', null, 'Kimia')).toBe(false);
    });
});
