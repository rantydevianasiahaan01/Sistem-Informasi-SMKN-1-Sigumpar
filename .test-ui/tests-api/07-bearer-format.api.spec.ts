import { expect, test } from '@playwright/test';

import { BASE_URL, DEMO_PASSWORD, klienToken, masuk, masukBearer, pengampuPertama, SEMESTER, tamu } from './helpers/api';
import { request as pwRequest } from '@playwright/test';

/** Bearer API & format respons – BB-API-061 s/d BB-API-064. Token TIDAK pernah ditulis ke log/laporan. */

test('BB-API-061 (AC-17-03): Login Bearer API menghasilkan token dengan expires_in 900 detik', async () => {
    const g = await tamu();
    try {
        const r = await g.post('/api/auth/login', { username: 'guru.demo', password: DEMO_PASSWORD });
        expect(r.status).toBe(200);
        expect(r.contentType).toContain('application/json');
        expect(r.json.success).toBe(true);
        expect(typeof r.json.access_token).toBe('string');
        expect(r.json.access_token.length).toBeGreaterThan(20);
        expect(r.json.expires_in).toBe(900);
        expect(r.json).toHaveProperty('harus_ganti_password');
    } finally {
        await g.tutup();
    }
});

test('BB-API-062 (AC-17-03): Login salah ditolak dan endpoint menolak token kosong/tidak valid', async () => {
    const g = await tamu();
    try {
        const salah = await g.post('/api/auth/login', { username: 'guru.demo', password: 'PasswordSalah-123' });
        expect(salah.status).toBe(401);
        expect(salah.json).toEqual({ success: false, message: 'Username atau password salah' });
    } finally {
        await g.tutup();
    }

    const url = '/api/student/bk/siswa';
    for (const [label, token] of [
        ['tanpa header Authorization', null],
        ['token rusak', 'token-rusak.bukan.token-asli-123456'],
    ] as const) {
        const k = await klienToken(token);
        try {
            const r = await k.get(url);
            expect(r.status, label).toBe(401);
            expect(r.json?.message, label).toBe('Token tidak valid atau tidak ditemukan');
            expect(r.json?.data, `${label}: tidak ada data terlindungi`).toBeUndefined();
        } finally {
            await k.tutup();
        }
    }
    // Kontrol positif: token valid milik Guru BK diterima.
    const bk = await masukBearer('bk.demo');
    try {
        expect((await bk.get(url)).status).toBe(200);
    } finally {
        await bk.tutup();
    }
});

test('BB-API-063 (AC-17-03): Token kedaluwarsa ditolak dan mekanisme refresh diverifikasi', async () => {
    const ujiKedaluwarsa = (process.env.PLAYWRIGHT_UJI_TOKEN_KEDALUWARSA ?? '').toLowerCase() === 'ya';
    if (ujiKedaluwarsa) {
        test.setTimeout(20 * 60_000);
        const bk = await masukBearer('bk.demo');
        try {
            await new Promise((r) => setTimeout(r, 905_000)); // > 900 detik
            const r = await bk.get('/api/student/bk/siswa');
            expect(r.status, 'Token > 900 detik harus ditolak').toBe(401);
        } finally {
            await bk.tutup();
        }
    } else {
        test.info().annotations.push({
            type: 'catatan',
            description: 'Bagian token kedaluwarsa tidak dijalankan (isi PLAYWRIGHT_UJI_TOKEN_KEDALUWARSA=ya untuk menunggu 15 menit).',
        });
    }

    // Refresh: AC-17-03 menyebut mekanisme refresh. Bila tidak ada, test GAGAL dengan sengaja (GAP terhadap AC, bukan lulus).
    const ctx = await pwRequest.newContext({ baseURL: BASE_URL });
    try {
        const login = await ctx.post('/api/auth/login', { data: { username: 'bk.demo', password: DEMO_PASSWORD } });
        const setCookie = login.headers()['set-cookie'] ?? '';
        const refresh = await ctx.post('/api/auth/refresh', { failOnStatusCode: false, headers: { Accept: 'application/json' } });
        test.info().annotations.push({
            type: 'catatan',
            description: `Cookie refresh httpOnly pada login: ${/refresh/i.test(setCookie) ? 'ada' : 'tidak ada'}; POST /api/auth/refresh -> HTTP ${refresh.status()}`,
        });
        expect(refresh.status(), 'GAP AC-17-03: endpoint refresh token tidak tersedia').not.toBe(404);
    } finally {
        await ctx.dispose();
    }
});

test('BB-API-064 (AC-15-03): Format respons API konsisten pada endpoint sukses dan error', async () => {
    const guru = await masuk('guru.demo');
    const bk = await masuk('bk.demo');
    const vk = await masuk('vokasi.demo');
    try {
        const idP = (await pengampuPertama(guru)).mapel_id;
        const sukses = [
            await guru.get('/guru/nilai/pengampu'),
            await bk.get('/bk/api/pemanggilan'),
            await vk.get('/vokasi/api/pkl/perpindahan'),
        ];
        for (const r of sukses) {
            expect(r.contentType).toContain('application/json');
            expect(r.json).toEqual(expect.objectContaining({ success: true, message: expect.any(String), data: expect.anything() }));
        }
        const gagal = [
            await guru.put(`/guru/nilai/pengampu/${idP}/bobot`, { semester: SEMESTER, bobot_harian: 99 }),
            await bk.post('/bk/api/pemanggilan', {}),
            await vk.unggah('/vokasi/api/pkl/perpindahan', { lokasi_asal_id: 'bukan-uuid' }),
        ];
        for (const r of gagal) {
            expect(r.status).toBeGreaterThanOrEqual(400);
            expect(r.contentType).toContain('application/json');
            expect(r.json).toEqual(expect.objectContaining({ success: false, message: expect.any(String) }));
            const tambahan = Object.keys(r.json).filter((k) => !['success', 'message', 'data'].includes(k));
            if (tambahan.length) {
                test.info().annotations.push({ type: 'catatan', description: `Variasi envelope (field tambahan): ${tambahan.join(', ')}` });
            }
        }
    } finally {
        await Promise.all([guru.tutup(), bk.tutup(), vk.tutup()]);
    }
});
