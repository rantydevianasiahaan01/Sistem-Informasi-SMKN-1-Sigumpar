import { expect, test } from '@playwright/test';

import { loginAs } from './helpers/auth';

test.describe('TS-10: Kepala Sekolah & Wakil Kepala Sekolah', () => {
    test('TC-10.1: Kepala Sekolah — Evaluasi Kinerja Guru (form kriteria & hasil)', async ({ page }) => {
        await loginAs(page, 'kepsek.demo');
        await page.goto('/kepsek/evaluasi-kinerja');
        await expect(page.getByRole('heading', { name: 'EVALUASI KINERJA GURU' })).toBeVisible();
        await expect(page.getByRole('heading', { name: 'Hasil Evaluasi' })).toBeVisible();

        const pilih = page.getByLabel('Pilih Guru Mapel');
        await expect(pilih).toBeEnabled();
        const pilihan = await pilih.locator('option').count();
        test.skip(pilihan < 2, 'Belum ada guru yang mengampu mapel pada tahun ajaran aktif');

        const catatan = `Catatan UI ${Date.now()}`;
        await pilih.selectOption({ index: 1 });
        await expect(page.getByText('Mata Pelajaran yang Diampu')).toBeVisible();
        for (const [label, nilai] of [
            ['Perencanaan Pembelajaran', '90'],
            ['Pelaksanaan Pembelajaran', '90'],
            ['Penilaian Hasil Belajar', '90'],
            ['Pengembangan Profesional', '90'],
            ['Kedisiplinan', '90'],
        ]) {
            await page.getByRole('spinbutton', { name: label }).fill(nilai);
        }
        await expect(page.getByTestId('nilai-akhir')).toContainText('90.0');
        await page.getByPlaceholder('Catatan evaluasi dan rekomendasi pengembangan...').fill(catatan);
        await page.getByRole('button', { name: 'Simpan Evaluasi' }).click();
        await expect(page.getByText('Evaluasi kinerja berhasil disimpan')).toBeVisible();
        await page.getByLabel('Cari nama guru, mapel, predikat, atau catatan').fill(catatan);
        await expect(page.locator('tbody tr').first()).toContainText('Sangat Baik');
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
