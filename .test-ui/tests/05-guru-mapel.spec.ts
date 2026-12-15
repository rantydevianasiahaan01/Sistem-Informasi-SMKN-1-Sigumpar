import { expect, type Page, test } from '@playwright/test';

import { loginAs } from './helpers/auth';

/**
 * Buka Input Nilai lalu pilih mapel & kelas pertama dan klik CARI, seperti alur guru.
 * Mengembalikan false bila akun belum mengampu mapel apa pun (tabel kosong).
 */
async function bukaMapelPertama(page: Page): Promise<boolean> {
    await page.goto('/input-nilai');
    await expect(page.getByRole('heading', { level: 1, name: /Input & Kelola Nilai/ })).toBeVisible();
    const pilihan = page.getByLabel('Mapel & Kelas');
    const opsi = pilihan.locator('option:not([value=""])');
    if ((await opsi.count()) === 0) {
        await expect(page.getByText('Pilih mapel & kelas, lalu klik CARI').first()).toBeVisible();
        return false;
    }
    await pilihan.selectOption((await opsi.first().getAttribute('value'))!);
    await page.getByRole('button', { name: 'CARI', exact: true }).click();
    await expect(page.getByRole('button', { name: /Penilaian Harian/ }).first()).toBeVisible();
    return true;
}

test.describe('TS-05: Guru Mata Pelajaran', () => {
    test.beforeEach(async ({ page }) => {
        await loginAs(page, 'guru.demo');
    });

    test('TC-05.1: Input Nilai Siswa — tab Nilai Akademik dan Penilaian Harian', async ({ page }) => {
        if (await bukaMapelPertama(page)) {
            await expect(page.getByRole('button', { name: /Nilai Akademik/ }).first()).toBeVisible();
        }
    });

    test('TC-05.2: Bobot Penilaian & Konversi Perilaku', async ({ page }) => {
        const adaMapel = await bukaMapelPertama(page);
        await page.getByRole('button', { name: /Atur Bobot/ }).click();
        if (adaMapel) {
            await expect(page.getByText('Pengaturan Bobot Nilai')).toBeVisible();
        } else {
            await expect(page.getByRole('status').filter({ hasText: 'Pilih mapel & kelas' })).toBeVisible();
        }
    });

    test('TC-05.3: Penilaian Harian — tab dan modal tambah', async ({ page }) => {
        if (await bukaMapelPertama(page)) {
            await page.getByRole('button', { name: /Penilaian Harian/ }).first().click();
            await page.getByRole('button', { name: 'Tambah Penilaian Harian' }).first().click();
            await expect(page.getByRole('dialog', { name: 'Tambah Penilaian Harian' })).toBeVisible();
            await page.getByRole('button', { name: 'Batal' }).click();
            await expect(page.getByRole('dialog', { name: 'Tambah Penilaian Harian' })).toBeHidden();
        }
    });

    test('TC-05.4: Absensi Siswa, Absensi Guru, & Perangkat Pembelajaran', async ({ page }) => {
        for (const path of ['/absensi-siswa', '/absensi-guru', '/perangkat-pembelajaran']) {
            await page.goto(path);
            await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        }
    });
});
