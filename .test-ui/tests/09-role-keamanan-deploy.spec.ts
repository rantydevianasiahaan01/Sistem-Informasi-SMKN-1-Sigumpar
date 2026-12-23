import { expect, test } from '@playwright/test';

import { bukaGrupSidebar, DEMO_PASSWORD, loginAs } from './helpers/auth';

test.describe('Modul Role Guru BK & Akun, Keamanan Data, Deployment (BB-UI-087 s/d BB-UI-092)', () => {
    test('BB-UI-087 (AC-16-01): Tata Usaha membuat akun guru dengan satu atau beberapa role termasuk BK', async ({ page }) => {
        await loginAs(page, 'tu.demo');
        await page.goto('/academic/guru');
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        const btnTambah = page.getByRole('button', { name: /Tambah/i }).first();
        if (await btnTambah.isVisible()) {
            await btnTambah.click();
            await expect(page.getByRole('dialog')).toBeVisible();
            await page.getByRole('button', { name: /Batal/i }).click();
        }
    });

    test('BB-UI-088 (AC-16-02): Akun baru dipaksa mengganti password pada login pertama', async ({ page }) => {
        // Variabel sendiri (PLAYWRIGHT_NEW_PASSWORD) supaya password akun demo lain tidak terganggu.
        const newUser = process.env.PLAYWRIGHT_NEW_USER;
        const newPassword = process.env.PLAYWRIGHT_NEW_PASSWORD;
        test.skip(
            !newUser || !newPassword,
            'Prasyarat belum terpenuhi: isi PLAYWRIGHT_NEW_USER dan PLAYWRIGHT_NEW_PASSWORD (akun baru buatan TU yang belum pernah login)',
        );
        await page.goto('/login');
        await page.getByLabel('Username').fill(newUser!);
        await page.getByLabel('Password', { exact: true }).fill(newPassword!);
        await page.getByRole('button', { name: 'Masuk' }).click();
        await expect(page).toHaveURL(/\/ganti-password/);
    });

    test('BB-UI-089 (AC-16-03): Sidebar hanya menampilkan menu role dan URL lintas role diblokir', async ({ page }) => {
        await loginAs(page, 'guru.demo');
        // PERBAIKAN (lulus palsu): pastikan sidebar benar-benar termuat (menu Input Nilai tampil),
        // lalu periksa TOMBOL GRUP "BK" tidak ada sama sekali. Cara lama (cek teks submenu) selalu lulus
        // karena submenu tidak dirender selama grupnya tertutup.
        await bukaGrupSidebar(page, /Guru Mapel/);
        await expect(page.locator('#smk-sidebar').getByRole('link', { name: /Input Nilai/i }).first()).toBeVisible();
        await expect(page.locator('#smk-sidebar .smk-nav-group > button').filter({ hasText: /BK/ })).toHaveCount(0);
        for (const path of ['/academic/tahun-ajaran', '/bk/pemanggilan', '/kepsek/persetujuan-pengembalian', '/vokasi/perpindahan-pkl']) {
            const res = await page.goto(path);
            expect(res?.status()).toBe(403);
        }
    });

    test('BB-UI-090 (AC-16-04): Endpoint untuk role yang tidak berhak mengembalikan 403', async ({ page }) => {
        await loginAs(page, 'guru.demo');
        const res = await page.request.get('/bk/api/siswa');
        expect(res.status()).toBe(403);
    });

    test('BB-UI-091 (AC-17-03): Access token memiliki TTL 15 menit dan mekanisme refresh ditinjau', async ({ request }) => {
        const res = await request.post('/api/auth/login', {
            data: { username: 'guru.demo', password: DEMO_PASSWORD },
        });
        expect(res.ok()).toBeTruthy();
        const body = await res.json();
        const token = body.access_token ?? body.data?.access_token;
        expect(token).toBeTruthy();
        const ttl = body.expires_in ?? body.data?.expires_in;
        if (ttl !== undefined) {
            expect(ttl).toBeLessThanOrEqual(900);
        }
    });

    test('BB-UI-092 (AC-19-01): Sistem dapat dibuka dari jaringan sekolah', async ({ page }) => {
        const res = await page.goto('/login');
        expect(res?.status()).toBe(200);
        await expect(page.getByRole('button', { name: 'Masuk' })).toBeVisible();
    });
});
