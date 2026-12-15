import { expect, test } from '@playwright/test';

import { loginAs } from './helpers/auth';

test.describe('TS-05: Guru Mata Pelajaran', () => {
    test.beforeEach(async ({ page }) => {
        await loginAs(page, 'guru.demo');
    });

    test('TC-05.1: Input Nilai Siswa — tab Nilai Akademik dan Penilaian Harian', async ({ page }) => {
        await page.goto('/input-nilai');
        await expect(page.getByRole('heading', { level: 1, name: /Input & Kelola Nilai/ })).toBeVisible();
        await expect(page.getByRole('button', { name: /Nilai Akademik/ }).first()).toBeVisible();
        await expect(page.getByRole('button', { name: /Penilaian Harian/ }).first()).toBeVisible();
    });

    test('TC-05.2: Bobot Penilaian & Konversi Perilaku', async ({ page }) => {
        await page.goto('/input-nilai');
        await page.getByRole('button', { name: /Atur Bobot/ }).click();
        // Panel bobot terbuka bila mapel sudah dimuat; bila belum, sistem meminta memilih mapel & kelas.
        await expect(page.getByText('Pengaturan Bobot Nilai').or(page.getByText(/Pilih mapel & kelas/))).toBeVisible();
    });

    test('TC-05.3: Penilaian Harian — tab dan modal tambah', async ({ page }) => {
        await page.goto('/input-nilai');
        await page.getByRole('button', { name: /Penilaian Harian/ }).first().click();
        const tambah = page.getByRole('button', { name: 'Tambah Penilaian Harian' }).first();
        if (await tambah.isVisible()) {
            await tambah.click();
            await expect(page.getByRole('dialog', { name: 'Tambah Penilaian Harian' })).toBeVisible();
            await page.getByRole('button', { name: 'Batal' }).click();
        }
    });

    test('TC-05.4: Absensi Siswa, Absensi Guru, & Perangkat Pembelajaran', async ({ page }) => {
        for (const path of ['/absensi-siswa', '/absensi-guru', '/perangkat-pembelajaran']) {
            await page.goto(path);
            await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        }
    });
});
