import { expect, type Locator, type Page, test } from '@playwright/test';

import { loginAs } from './helpers/auth';

/** Menu "Aksi" di kartu judul (Tambah Data / Import / Export Excel). */
async function menuAksi(page: Page, item: string | RegExp) {
    await page.getByRole('button', { name: 'Menu aksi' }).click();
    await page.getByRole('menuitem', { name: item }).click();
}

/** Menu ⋮ pada baris yang memuat teks tertentu. */
async function menuBaris(page: Page, baris: Locator, item: string) {
    await baris.getByRole('button', { name: /^Aksi / }).click();
    await page.getByRole('menuitem', { name: item, exact: true }).click();
}

/** Pilih opsi pertama yang sungguhan (bukan placeholder) pada select. */
async function pilihPertama(select: Locator) {
    await expect(select).toBeEnabled();
    const nilai = await select.locator('option').nth(1).getAttribute('value');
    await select.selectOption(nilai ?? '');
}

test.describe('TS-04: Tata Usaha — Operasional & Jadwal', () => {
    test.beforeEach(async ({ page }) => {
        await loginAs(page, 'tu.demo');
    });

    test('TC-04.1: Pengumuman tambah, detail, hapus', async ({ page }) => {
        await page.goto('/academic/pengumuman');
        await expect(page.getByRole('heading', { name: 'Manajemen Pengumuman' })).toBeVisible();

        const judul = `Pengumuman UI ${Date.now()}`;
        await menuAksi(page, 'Tambah Data');
        const dialog = page.getByRole('dialog', { name: 'Tambah Pengumuman' });
        await dialog.getByLabel('Judul Pengumuman').fill(judul);
        await dialog.getByLabel('Isi Pengumuman').fill('Isi uji Playwright');
        await page.getByRole('button', { name: 'Simpan', exact: true }).click();

        await page.getByPlaceholder('Cari judul atau isi pengumuman...').fill(judul);
        const baris = page.getByRole('row').filter({ hasText: judul });
        await expect(baris).toBeVisible();

        await menuBaris(page, baris, 'Detail');
        const detail = page.getByRole('dialog', { name: 'Detail Pengumuman' });
        await expect(detail).toContainText('Isi uji Playwright');
        // Tombol "Tutup" di dalam panel detail (layout juga punya tombol bernama Tutup).
        await detail.getByRole('button', { name: 'Tutup', exact: true }).last().click();
        await expect(detail).toHaveCount(0);

        await menuBaris(page, baris, 'Hapus');
        await page.getByPlaceholder(judul, { exact: true }).fill(judul);
        await page.getByRole('button', { name: 'Tetap Hapus' }).click();
        await expect(baris).toHaveCount(0);
    });

    test('TC-04.2: Arsip surat diunggah lalu read-only (hanya Lihat/Unduh/Revisi)', async ({ page }) => {
        await page.goto('/academic/arsip-surat');
        await expect(page.getByRole('heading', { name: 'Arsip Surat' })).toBeVisible();

        const nomor = `UI/${Date.now()}`;
        await menuAksi(page, 'Tambah Data');
        const dialog = page.getByRole('dialog', { name: 'Tambah Arsip Surat' });
        await dialog.getByLabel('Nomor Surat').fill(nomor);
        await dialog.getByLabel('Judul / Perihal').fill('Arsip uji Playwright');
        await dialog.getByLabel('Tanggal Surat').fill('2026-12-15');
        await dialog.getByLabel(/Unggah File Surat/).setInputFiles({ name: 'uji.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n%uji\n') });
        await page.getByRole('button', { name: 'Simpan', exact: true }).click();

        await page.getByPlaceholder('Cari nomor surat, judul, atau file...').fill(nomor);
        const baris = page.getByRole('row').filter({ hasText: nomor });
        await expect(baris).toContainText('uji.pdf');
        await baris.getByRole('button', { name: /^Aksi / }).click();
        await expect(page.getByRole('menuitem', { name: 'Lihat' })).toBeVisible();
        await expect(page.getByRole('menuitem', { name: 'Unggah Revisi' })).toBeVisible();
        await expect(page.getByRole('menuitem', { name: /Hapus|Edit/ })).toHaveCount(0);
    });

    test('TC-04.3: Jadwal Mengajar — form memilih guru lalu mapel & kelasnya', async ({ page }) => {
        await page.goto('/academic/jadwal');
        await expect(page.getByRole('heading', { name: 'Jadwal Mengajar' })).toBeVisible();

        await menuAksi(page, 'Tambah Data');
        const dialog = page.getByRole('dialog', { name: 'Tambah Jadwal Mengajar' });
        await expect(dialog.getByLabel('Mata Pelajaran & Kelas')).toBeDisabled();
        await expect(dialog.getByLabel('Guru Pengajar')).toBeEnabled();
        await page.getByRole('button', { name: 'Batal' }).click();
        await expect(dialog).toHaveCount(0);
    });

    test('TC-04.4: Jadwal Piket tambah dan hapus', async ({ page }) => {
        await page.goto('/academic/piket');
        await expect(page.getByRole('heading', { name: 'Jadwal Piket' })).toBeVisible();

        const ket = `Piket UI ${Date.now()}`;
        await menuAksi(page, 'Tambah Data');
        const dialog = page.getByRole('dialog', { name: 'Tambah Jadwal Piket' });
        await dialog.getByLabel('Tanggal Piket').fill('2026-12-21');
        await pilihPertama(dialog.getByLabel('Petugas Piket'));
        await dialog.getByLabel('Keterangan').fill(ket);
        await page.getByRole('button', { name: 'Simpan', exact: true }).click();

        await page.getByPlaceholder('Cari tanggal, nama, atau keterangan...').fill(ket);
        const baris = page.getByRole('row').filter({ hasText: ket });
        await expect(baris).toBeVisible();
        await menuBaris(page, baris, 'Hapus');
        await page.getByPlaceholder('HAPUS', { exact: true }).fill('HAPUS');
        await page.getByRole('button', { name: 'Tetap Hapus' }).click();
        await expect(baris).toHaveCount(0);
    });

    test('TC-04.5: Jadwal Upacara tambah dan hapus', async ({ page }) => {
        await page.goto('/academic/upacara');
        await expect(page.getByRole('heading', { name: 'Jadwal Upacara' })).toBeVisible();

        const tugas = `Tugas UI ${Date.now()}`;
        await menuAksi(page, 'Tambah Data');
        const dialog = page.getByRole('dialog', { name: 'Tambah Jadwal Upacara' });
        await dialog.getByLabel('Tanggal Upacara').fill('2026-12-21');
        await pilihPertama(dialog.getByLabel('Petugas Upacara'));
        // getByLabel('Tugas') juga cocok dengan "Petugas Upacara", jadi pakai kotak teks bernama tepat "Tugas".
        await dialog.getByRole('textbox', { name: /^Tugas/ }).fill(tugas);
        await page.getByRole('button', { name: 'Simpan', exact: true }).click();

        await page.getByPlaceholder('Cari tanggal, nama, atau tugas...').fill(tugas);
        const baris = page.getByRole('row').filter({ hasText: tugas });
        await expect(baris).toBeVisible();
        await menuBaris(page, baris, 'Hapus');
        await page.getByPlaceholder('HAPUS', { exact: true }).fill('HAPUS');
        await page.getByRole('button', { name: 'Tetap Hapus' }).click();
        await expect(baris).toHaveCount(0);
    });
});
