import { expect, test } from '@playwright/test';

import { loginAs } from './helpers/auth';

test.describe('TS-06: Wali Kelas', () => {
    test.beforeEach(async ({ page }) => {
        await loginAs(page, 'walikelas.demo');
    });

    test('TC-06.1: Presensi Harian Kelas — Modal & Impor Excel/JSON', async ({ page }) => {
        await page.goto('/wali/absensi-siswa');
        await expect(page.getByRole('heading', { name: 'Presensi Harian Kelas' })).toBeVisible();
        await expect(page.getByRole('link', { name: 'Template Excel (.xlsx)' })).toBeVisible();

        const catatBtn = page.getByRole('button', { name: 'Catat Presensi Harian' });
        if (await catatBtn.isVisible()) {
            await catatBtn.click();
            await expect(page.getByRole('heading', { name: /Catat Presensi Harian/ })).toBeVisible();
            await page.getByRole('button', { name: 'Batal' }).click();
        }
    });

    test('TC-06.2: Rekap Nilai Kelas Perwalian', async ({ page }) => {
        await page.goto('/wali/rekap-nilai');
        await expect(page.getByRole('heading', { name: /Rekap Nilai/i })).toBeVisible();
    });

    test('TC-06.3: Parenting, Kebersihan Kelas, & Refleksi', async ({ page }) => {
        for (const path of ['/wali/parenting', '/wali/kebersihan-kelas', '/wali/refleksi']) {
            await page.goto(path);
            await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        }
    });
});
