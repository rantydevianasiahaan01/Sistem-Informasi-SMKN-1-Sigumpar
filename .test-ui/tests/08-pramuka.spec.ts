import { expect, test } from '@playwright/test';

import { loginAs } from './helpers/auth';

test.describe('TS-08: Pembina Pramuka', () => {
    test.beforeEach(async ({ page }) => {
        await loginAs(page, 'pramuka.demo');
    });

    test('TC-08.1: Absensi Pramuka', async ({ page }) => {
        await page.goto('/vocational/absensi');
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    });

    test('TC-08.2: Silabus & Laporan Kegiatan Pramuka via Modal', async ({ page }) => {
        await page.goto('/pramuka/silabus');
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await page.getByRole('button', { name: '+ Tambah Silabus' }).click();
        await expect(page.getByRole('heading', { name: 'Tambah Silabus' })).toBeVisible();
        await page.getByRole('button', { name: 'Batal' }).click();

        await page.goto('/pramuka/laporan');
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await page.getByRole('button', { name: '+ Tambah Laporan' }).click();
        await expect(page.getByRole('heading', { name: 'Tambah Laporan' })).toBeVisible();
        await page.getByRole('button', { name: 'Batal' }).click();
    });
});
