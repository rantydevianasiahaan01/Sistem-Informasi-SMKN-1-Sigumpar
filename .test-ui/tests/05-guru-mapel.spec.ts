import { expect, test } from '@playwright/test';

import { loginAs } from './helpers/auth';

test.describe('TS-05: Guru Mata Pelajaran', () => {
    test.beforeEach(async ({ page }) => {
        await loginAs(page, 'guru.demo');
    });

    test('TC-05.1: Input Nilai Siswa — Impor Excel/JSON & Modal Input Nilai', async ({ page }) => {
        await page.goto('/input-nilai');
        await expect(page.getByRole('heading', { name: 'Input Nilai Siswa' })).toBeVisible();
        await expect(page.getByRole('link', { name: 'Template Excel (.xlsx)' })).toBeVisible();

        const firstInputBtn = page.getByRole('button', { name: /^Ubah nilai / }).first();
        if (await firstInputBtn.isVisible()) {
            await firstInputBtn.click();
            await expect(page.getByLabel('Tugas')).toBeVisible();
            await page.getByRole('button', { name: 'Batal' }).click();
        }
    });

    test('TC-05.2: Bobot Penilaian & Konversi Perilaku', async ({ page }) => {
        await page.goto('/input-nilai');
        await page.getByRole('button', { name: 'Bobot & Konversi Perilaku' }).click();
        await expect(page.getByRole('button', { name: 'Simpan Bobot' })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Simpan Konversi' })).toBeVisible();
    });

    test('TC-05.3: Penilaian Harian — Modal & Impor Excel/JSON', async ({ page }) => {
        await page.goto('/input-nilai');
        await page.getByRole('button', { name: /Penilaian Harian/ }).click();
        await expect(page.getByRole('link', { name: 'Template Excel (.xlsx)' })).toBeVisible();

        await page.getByRole('button', { name: 'Tambah Penilaian Harian' }).click();
        await expect(page.getByRole('heading', { name: 'Tambah Penilaian Harian' })).toBeVisible();
        await expect(page.getByLabel('Judul Penilaian Harian')).toBeVisible();
        await page.getByRole('button', { name: 'Batal' }).click();
    });

    test('TC-05.4: Absensi Siswa, Absensi Guru, & Perangkat Pembelajaran', async ({ page }) => {
        for (const path of ['/absensi-siswa', '/absensi-guru', '/perangkat-pembelajaran']) {
            await page.goto(path);
            await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        }
    });
});
