import { expect, test } from '@playwright/test';

import { loginAs } from './helpers/auth';

test.describe('TS-10: Kepala Sekolah & Wakil Kepala Sekolah', () => {
    test('TC-10.1: Kepala Sekolah — Evaluasi Kinerja Guru (Impor Excel & Modal CRUD)', async ({ page }) => {
        await loginAs(page, 'kepsek.demo');
        await page.goto('/kepsek/evaluasi-kinerja');
        await expect(page.getByRole('heading', { name: 'Evaluasi Kinerja Guru' })).toBeVisible();
        await expect(page.getByRole('link', { name: 'Template Excel (.xlsx)' })).toBeVisible();

        const catatan = `Catatan UI ${Date.now()}`;
        await page.getByRole('button', { name: 'Tambah Evaluasi' }).click();
        await expect(page.locator('#form-evaluasi-kinerja').getByText('Perencanaan (20%)')).toBeVisible();
        await expect(page.getByText('Estimasi Skor Akhir')).toBeVisible();
        await page.getByLabel('Perencanaan').fill('92');
        await page.getByLabel('Catatan').fill(catatan);
        await page.getByRole('button', { name: 'Simpan Evaluasi' }).click();
        await expect(page.getByText(catatan)).toBeVisible();

        const row = page.locator('tr', { hasText: catatan });
        await row.getByRole('button', { name: /^Ubah / }).click();
        await page.getByLabel('Catatan').fill(`${catatan}-Edit`);
        await page.getByRole('button', { name: 'Simpan Perubahan' }).click();
        await expect(page.getByText(`${catatan}-Edit`)).toBeVisible();

        const editedRow = page.locator('tr', { hasText: `${catatan}-Edit` });
        await editedRow.getByRole('button', { name: /^Hapus / }).click();
        await expect(page.getByRole('heading', { name: 'Konfirmasi Hapus' })).toBeVisible();
        await page.getByRole('button', { name: 'Hapus', exact: true }).click();
        await expect(page.getByText(`${catatan}-Edit`)).not.toBeVisible();
    });

    test('TC-10.2: Kepala Sekolah — Seluruh halaman monitoring tampil', async ({ page }) => {
        await loginAs(page, 'kepsek.demo');
        for (const path of [
            '/kepsek/absensi-guru',
            '/kepsek/absensi-siswa',
            '/kepsek/perangkat-ajar',
            '/kepsek/pkl',
            '/kepsek/ukk',
            '/kepsek/persetujuan-pengembalian',
            '/kepsek/rekap-nilai-final',
        ]) {
            await page.goto(path);
            await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        }
    });

    test('TC-10.3: Waka Sekolah — Kurikulum & Supervisi Guru (2 Tab + Modal CRUD)', async ({ page }) => {
        await loginAs(page, 'waka.demo');
        await page.goto('/waka/kurikulum');
        await expect(page.getByRole('heading', { name: 'Program Kerja Kurikulum & Supervisi Guru' })).toBeVisible();

        const namaProg = `Program UI ${Date.now()}`;
        await page.getByRole('button', { name: 'Tambah Program Kerja' }).click();
        await page.getByLabel('Nama Program').fill(namaProg);
        await page.getByRole('button', { name: 'Simpan Program' }).click();
        await expect(page.getByText(namaProg)).toBeVisible();

        const progRow = page.locator('tr', { hasText: namaProg });
        await progRow.getByRole('button', { name: `Ubah ${namaProg}` }).click();
        await page.getByLabel('Nama Program').fill(`${namaProg}-Edit`);
        await page.getByRole('button', { name: 'Simpan Perubahan' }).click();
        await expect(page.getByText(`${namaProg}-Edit`)).toBeVisible();

        const editedProgRow = page.locator('tr', { hasText: `${namaProg}-Edit` });
        await editedProgRow.getByRole('button', { name: `Hapus ${namaProg}-Edit` }).click();
        await page.getByRole('button', { name: 'Hapus', exact: true }).click();
        await expect(page.getByRole('cell', { name: `${namaProg}-Edit`, exact: true })).not.toBeVisible();

        await page.getByRole('button', { name: /Supervisi Guru/ }).click();
        await page.getByRole('button', { name: 'Catat Supervisi Guru' }).click();
        await expect(page.getByRole('heading', { name: 'Catat Supervisi Guru' })).toBeVisible();
        await page.getByRole('button', { name: 'Batal' }).click();
    });

    test('TC-10.4: Waka Sekolah — Seluruh halaman monitoring tampil', async ({ page }) => {
        await loginAs(page, 'waka.demo');
        for (const path of ['/waka/jadwal', '/waka/absensi-guru', '/waka/perangkat', '/waka/parenting']) {
            await page.goto(path);
            await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        }
    });
});
