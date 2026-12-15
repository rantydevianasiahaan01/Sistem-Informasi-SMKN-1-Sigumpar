import { expect, type Page, test } from '@playwright/test';

import { loginAs } from './helpers/auth';

/** Menu "Aksi" di kartu judul (Tambah Data / Import Excel / Export Excel). */
async function menuAksi(page: Page, item: string | RegExp) {
    await page.getByRole('button', { name: 'Menu aksi' }).click();
    await page.getByRole('menuitem', { name: item }).click();
}

/** Menu ⋮ di kolom Tindakan pada baris tertentu. */
async function menuBaris(page: Page, label: string, item: string) {
    await page.getByRole('button', { name: `Aksi ${label}`, exact: true }).click();
    await page.getByRole('menuitem', { name: item, exact: true }).click();
}

/** Panel hapus: ketik ulang teks konfirmasi lalu "Tetap Hapus". */
async function hapus(page: Page, label: string, konfirmasi: string = label) {
    await menuBaris(page, label, 'Hapus');
    await expect(page.getByRole('button', { name: 'Tetap Hapus' })).toBeDisabled();
    await page.getByPlaceholder(konfirmasi, { exact: true }).fill(konfirmasi);
    await page.getByRole('button', { name: 'Tetap Hapus' }).click();
}

test.describe('TS-03: Tata Usaha — Data Master Akademik', () => {
    test.beforeEach(async ({ page }) => {
        await loginAs(page, 'tu.demo');
    });

    test('TC-03.1: Tahun Ajaran tambah, edit, hapus lewat panel samping', async ({ page }) => {
        await page.goto('/academic/tahun-ajaran');
        await expect(page.getByRole('heading', { name: 'Manajemen Tahun Ajaran' })).toBeVisible();

        const suffix = String(Date.now()).slice(-4);
        const label = `2099/2100-${suffix}`;
        await menuAksi(page, 'Tambah Data');
        await page.getByRole('dialog', { name: 'Tambah Tahun Ajaran' }).getByLabel('Label Tahun Ajaran').fill(label);
        await page.getByRole('button', { name: 'Simpan', exact: true }).click();
        await page.getByPlaceholder('Cari tahun ajaran...').fill(suffix);
        await expect(page.getByRole('cell', { name: label, exact: true })).toBeVisible();

        const editedLabel = `2098/2099-${suffix}`;
        await menuBaris(page, label, 'Edit');
        await page.getByRole('dialog', { name: 'Edit Tahun Ajaran' }).getByLabel('Label Tahun Ajaran').fill(editedLabel);
        await page.getByRole('button', { name: 'Simpan', exact: true }).click();
        await expect(page.getByRole('cell', { name: editedLabel, exact: true })).toBeVisible();

        await hapus(page, editedLabel);
        await expect(page.getByRole('cell', { name: editedLabel, exact: true })).not.toBeVisible();
    });

    test('TC-03.2: Kelas tambah (nama diawali tingkat), edit, hapus', async ({ page }) => {
        await page.goto('/academic/kelas');
        await expect(page.getByRole('heading', { name: 'Manajemen Kelas' })).toBeVisible();

        const kode = `UI-${Date.now()}`;
        await menuAksi(page, 'Tambah Data');
        const dialog = page.getByRole('dialog', { name: 'Tambah Kelas' });
        await dialog.getByLabel('Nama Kelas').fill(kode);
        await dialog.getByLabel('Tingkat').selectOption('XII');
        await page.getByRole('button', { name: 'Simpan', exact: true }).click();
        await page.getByPlaceholder('Cari kelas, tingkat, atau wali kelas...').fill(kode);
        await expect(page.getByRole('cell', { name: `XII ${kode}`, exact: true })).toBeVisible();

        await menuBaris(page, `XII ${kode}`, 'Edit');
        await page.getByRole('dialog', { name: 'Edit Kelas' }).getByLabel('Nama Kelas').fill(`XII ${kode}-Edit`);
        await page.getByRole('button', { name: 'Simpan', exact: true }).click();
        await expect(page.getByRole('cell', { name: `XII ${kode}-Edit`, exact: true })).toBeVisible();

        await hapus(page, `XII ${kode}-Edit`);
        await expect(page.getByRole('cell', { name: `XII ${kode}-Edit`, exact: true })).not.toBeVisible();
    });

    test('TC-03.3: Mata Pelajaran tambah dan hapus', async ({ page }) => {
        await page.goto('/academic/mapel');
        await expect(page.getByRole('heading', { name: 'Mata Pelajaran' })).toBeVisible();

        const namaMapel = `Mapel UI ${Date.now()}`;
        await menuAksi(page, 'Tambah Data');
        await page.getByRole('dialog', { name: 'Tambah Mata Pelajaran' }).getByLabel('Nama Mata Pelajaran').fill(namaMapel);
        await page.getByRole('button', { name: 'Simpan', exact: true }).click();
        await page.getByPlaceholder('Cari mata pelajaran, kelas, atau guru...').fill(namaMapel);
        await expect(page.getByRole('cell', { name: namaMapel, exact: true })).toBeVisible();

        await hapus(page, namaMapel);
        await expect(page.getByRole('cell', { name: namaMapel, exact: true })).not.toBeVisible();
    });

    test('TC-03.4: Data Guru pencarian, tambah tanpa akun, dan hapus', async ({ page }) => {
        await page.goto('/academic/guru');
        await expect(page.getByPlaceholder(/Cari nama guru/i)).toBeVisible();

        const namaGuru = `Guru UI ${Date.now()}`;
        await menuAksi(page, 'Tambah Data');
        const dialog = page.getByRole('dialog', { name: 'Tambah Guru Baru' });
        await dialog.getByLabel('Nama Lengkap').fill(namaGuru);
        await dialog.getByRole('checkbox', { name: /Buatkan akun login/ }).uncheck();
        await page.getByRole('button', { name: 'Simpan Data' }).click();
        await expect(dialog).not.toBeVisible();

        await page.getByPlaceholder(/Cari nama guru/i).fill(namaGuru);
        await expect(page.getByText(namaGuru, { exact: true })).toBeVisible();
        await expect(page.getByRole('button', { name: /^Aksi / })).toHaveCount(1);

        await hapus(page, namaGuru);
        await expect(page.getByText(namaGuru, { exact: true })).not.toBeVisible();
    });

    test('TC-03.5: Data Siswa tambah ke kelas, cari, dan hapus', async ({ page }) => {
        // Kelas khusus tes supaya siswa selalu punya kelas tujuan.
        const kode = `UI-S${Date.now()}`;
        await page.goto('/academic/kelas');
        await menuAksi(page, 'Tambah Data');
        const dialogKelas = page.getByRole('dialog', { name: 'Tambah Kelas' });
        await dialogKelas.getByLabel('Nama Kelas').fill(kode);
        await dialogKelas.getByLabel('Tingkat').selectOption('X');
        await page.getByRole('button', { name: 'Simpan', exact: true }).click();
        await page.getByPlaceholder('Cari kelas, tingkat, atau wali kelas...').fill(kode);
        await expect(page.getByRole('cell', { name: `X ${kode}`, exact: true })).toBeVisible();

        await page.goto('/academic/siswa');
        await expect(page.getByRole('heading', { name: 'Manajemen Siswa' })).toBeVisible();
        const nisn = String(Date.now()).slice(-10);
        const namaSiswa = `Siswa UI ${nisn}`;
        await menuAksi(page, 'Tambah Data');
        const dialog = page.getByRole('dialog', { name: 'Tambah Siswa Baru' });
        await dialog.getByLabel('NISN').fill(nisn);
        await dialog.getByLabel('Nama Lengkap').fill(namaSiswa);
        await dialog.getByLabel('Pilih Kelas').selectOption({ label: `X ${kode}` });
        await page.getByRole('button', { name: 'Simpan Data' }).click();

        await page.getByPlaceholder('Cari NISN, nama, atau kelas...').fill(nisn);
        const baris = page.getByRole('row').filter({ hasText: namaSiswa });
        await expect(baris).toContainText(`X ${kode}`);

        await hapus(page, namaSiswa);
        await expect(page.getByRole('cell', { name: namaSiswa, exact: true })).not.toBeVisible();

        await page.goto('/academic/kelas');
        await page.getByPlaceholder('Cari kelas, tingkat, atau wali kelas...').fill(kode);
        await hapus(page, `X ${kode}`);
        await expect(page.getByRole('cell', { name: `X ${kode}`, exact: true })).not.toBeVisible();
    });
});
