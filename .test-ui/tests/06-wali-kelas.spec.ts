import { expect, test } from '@playwright/test';

import { loginAs } from './helpers/auth';

test.describe('TS-06: Wali Kelas', () => {
    test.beforeEach(async ({ page }) => {
        await loginAs(page, 'walikelas.demo');
    });

    test('TC-06.1: Presensi Kelas — tab Presensi, Riwayat, Rekap, Rekap Mapel', async ({ page }) => {
        await page.goto('/wali/absensi-siswa');
        await expect(page.getByRole('heading', { level: 1, name: 'Presensi Kelas' })).toBeVisible();
        for (const tab of ['Riwayat', 'Rekap', 'Rekap Mapel', 'Presensi']) {
            await page.getByRole('button', { name: tab, exact: true }).click();
        }
        await expect(page.getByRole('button', { name: 'Menu aksi' })).toBeVisible();
    });

    test('TC-06.2: Rekap Nilai Kelas Perwalian', async ({ page }) => {
        await page.goto('/wali/rekap-nilai');
        await expect(page.getByRole('heading', { level: 1, name: /Rekap Nilai/i })).toBeVisible();
    });

    test('TC-06.3: Parenting, Kebersihan Kelas, & Refleksi', async ({ page }) => {
        for (const path of ['/wali/parenting', '/wali/kebersihan-kelas', '/wali/refleksi']) {
            await page.goto(path);
            await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        }
    });
});
