import { expect, test } from '@playwright/test';

import { loginAs } from './helpers/auth';

test.describe('TS-04: Tata Usaha — Operasional & Jadwal', () => {
    test.beforeEach(async ({ page }) => {
        await loginAs(page, 'tu.demo');
    });

    test('TC-04.1: Pengumuman CRUD via Modal', async ({ page }) => {
        await page.goto('/academic/pengumuman');
        const judul = `Pengumuman UI ${Date.now()}`;
        await page.getByRole('button', { name: '+ Tambah Pengumuman' }).click();
        await page.getByLabel('Judul Pengumuman').fill(judul);
        await page.getByLabel('Isi Pengumuman').fill('Isi uji Playwright');
        await page.getByRole('button', { name: 'Simpan' }).click();
        await expect(page.getByText(judul)).toBeVisible();

        await page.getByRole('button', { name: `Hapus ${judul}` }).click();
        await page.getByRole('button', { name: 'Hapus', exact: true }).click();
        await expect(page.getByRole('link', { name: judul })).not.toBeVisible();
    });

    test('TC-04.2: Arsip Surat modal unggah menampilkan FileUploadField', async ({ page }) => {
        await page.goto('/academic/arsip-surat');
        await page.getByRole('button', { name: /\+ Unggah/i }).click();
        await expect(page.getByRole('heading', { name: 'Unggah Arsip Surat' })).toBeVisible();
        await expect(page.getByText(/Pilih File/i)).toBeVisible();
        await page.getByRole('button', { name: 'Batal' }).click();
    });

    test('TC-04.3: Jadwal Mengajar & Pengampu (Impor Excel & Modal)', async ({ page }) => {
        await page.goto('/academic/jadwal');
        await expect(page.getByRole('link', { name: 'Template Excel (.xlsx)' }).first()).toBeVisible();

        await page.getByRole('button', { name: '+ Tambah Pengampu' }).click();
        await expect(page.getByRole('heading', { name: 'Tambah Pengampu' })).toBeVisible();
        await page.getByRole('button', { name: 'Batal' }).click();

        await page.getByRole('button', { name: '+ Tambah Jadwal' }).click();
        await expect(page.getByRole('heading', { name: 'Tambah Jadwal' })).toBeVisible();
        await page.getByRole('button', { name: 'Batal' }).click();
    });

    test('TC-04.4: Jadwal Piket (Impor Excel & Modal)', async ({ page }) => {
        await page.goto('/academic/piket');
        await expect(page.getByRole('link', { name: 'Template Excel (.xlsx)' })).toBeVisible();
        await page.getByRole('button', { name: '+ Tambah Jadwal Piket' }).click();
        await expect(page.getByRole('heading', { name: 'Tambah Jadwal Piket' })).toBeVisible();
        await page.getByRole('button', { name: 'Batal' }).click();
    });

    test('TC-04.5: Jadwal Upacara via Modal', async ({ page }) => {
        await page.goto('/academic/upacara');
        await page.getByRole('button', { name: '+ Tambah Jadwal Upacara' }).click();
        await expect(page.getByRole('heading', { name: 'Tambah Jadwal Upacara' })).toBeVisible();
        await page.getByRole('button', { name: 'Batal' }).click();
    });
});
