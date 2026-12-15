import { expect, test } from '@playwright/test';

import { loginAs } from './helpers/auth';

test.describe('TS-03: Tata Usaha — Data Master Akademik', () => {
    test.beforeEach(async ({ page }) => {
        await loginAs(page, 'tu.demo');
    });

    test('TC-03.1: Tahun Ajaran CRUD via Modal', async ({ page }) => {
        await page.goto('/academic/tahun-ajaran');
        await expect(page.getByRole('heading', { name: 'Tahun Ajaran' })).toBeVisible();

        const suffix = String(Date.now()).slice(-4);
        const label = `2099/2100-${suffix}`;
        await page.getByRole('button', { name: 'Tambah Tahun Ajaran' }).click();
        await page.locator('#ta_label').fill(label);
        await page.getByRole('button', { name: 'Simpan' }).click();
        await expect(page.getByRole('cell', { name: label, exact: true })).toBeVisible();

        const editedLabel = `2098/2099-${suffix}`;
        await page.getByRole('button', { name: `Ubah ${label}` }).click();
        await page.locator('#ta_label').fill(editedLabel);
        await page.getByRole('button', { name: 'Simpan' }).click();
        await expect(page.getByRole('cell', { name: editedLabel, exact: true })).toBeVisible();

        await page.getByRole('button', { name: `Hapus ${editedLabel}` }).click();
        await expect(page.getByRole('heading', { name: 'Hapus Tahun Ajaran' })).toBeVisible();
        await page.getByRole('button', { name: 'Hapus', exact: true }).click();
        await expect(page.getByRole('cell', { name: editedLabel, exact: true })).not.toBeVisible();
    });

    test('TC-03.2: Data Kelas CRUD & Impor Massal', async ({ page }) => {
        await page.goto('/academic/kelas');
        await expect(page.getByRole('link', { name: 'Template Excel (.xlsx)' })).toBeVisible();
        await expect(page.getByRole('link', { name: 'Template JSON (.json)' })).toBeVisible();

        const namaKelas = `XII UI-${Date.now()}`;
        await page.getByRole('button', { name: 'Tambah Kelas' }).click();
        await page.getByLabel('Nama Kelas').fill(namaKelas);
        await page.getByRole('button', { name: 'Simpan' }).click();
        await expect(page.getByText(namaKelas)).toBeVisible();

        await page.getByRole('button', { name: `Ubah ${namaKelas}` }).click();
        await page.getByLabel('Nama Kelas').fill(`${namaKelas}-Edit`);
        await page.getByRole('button', { name: 'Simpan' }).click();
        await expect(page.getByRole('cell', { name: `${namaKelas}-Edit`, exact: true })).toBeVisible();

        await page.getByRole('button', { name: `Hapus ${namaKelas}-Edit` }).click();
        await page.getByRole('button', { name: 'Hapus', exact: true }).click();
        await expect(page.getByText('Kelas masih terhubung dengan rombel tahun ajaran.').first()).toBeVisible();
    });

    test('TC-03.3: Mata Pelajaran CRUD & Impor Massal', async ({ page }) => {
        await page.goto('/academic/mapel');
        await expect(page.getByRole('link', { name: 'Template Excel (.xlsx)' })).toBeVisible();

        const namaMapel = `Mapel UI ${Date.now()}`;
        await page.getByRole('button', { name: 'Tambah Mapel' }).click();
        await page.getByLabel('Nama Mata Pelajaran').fill(namaMapel);
        await page.getByRole('button', { name: 'Simpan' }).click();
        await expect(page.getByText(namaMapel)).toBeVisible();

        await page.getByRole('button', { name: `Hapus ${namaMapel}` }).click();
        await page.getByRole('button', { name: 'Hapus', exact: true }).click();
        await expect(page.getByRole('cell', { name: namaMapel, exact: true })).not.toBeVisible();
    });

    test('TC-03.4: Data Guru pencarian, CRUD, & Impor Massal', async ({ page }) => {
        await page.goto('/academic/guru');
        await expect(page.getByPlaceholder(/Cari guru/i)).toBeVisible();
        await expect(page.getByRole('link', { name: 'Template Excel (.xlsx)' })).toBeVisible();

        const namaGuru = `Guru UI ${Date.now()}`;
        await page.getByRole('button', { name: 'Tambah Guru' }).click();
        await page.getByLabel('Nama Lengkap').fill(namaGuru);
        await page.getByRole('button', { name: 'Simpan' }).click();
        await expect(page.getByText(namaGuru)).toBeVisible();

        await page.getByRole('button', { name: `Hapus ${namaGuru}` }).click();
        await page.getByRole('button', { name: 'Hapus', exact: true }).click();
        await expect(page.getByRole('cell', { name: namaGuru, exact: true })).not.toBeVisible();
    });

    test('TC-03.5: Data Siswa pencarian, CRUD, & Impor Massal', async ({ page }) => {
        await page.goto('/academic/siswa');
        await expect(page.getByPlaceholder(/Cari/i)).toBeVisible();
        await expect(page.getByRole('link', { name: 'Template Excel (.xlsx)' })).toBeVisible();

        const nisn = String(Date.now()).slice(-10);
        const namaSiswa = `Siswa UI ${nisn}`;
        await page.getByRole('button', { name: 'Tambah Siswa' }).click();
        await page.getByLabel('NISN').fill(nisn);
        await page.getByLabel('Nama Lengkap').fill(namaSiswa);
        await page.getByRole('button', { name: 'Simpan' }).click();
        await expect(page.getByRole('cell', { name: namaSiswa, exact: true })).toBeVisible();

        await page.getByRole('button', { name: `Hapus ${namaSiswa}` }).click();
        await page.getByRole('button', { name: 'Hapus', exact: true }).click();
        await expect(page.getByRole('cell', { name: namaSiswa, exact: true })).not.toBeVisible();
    });
});
