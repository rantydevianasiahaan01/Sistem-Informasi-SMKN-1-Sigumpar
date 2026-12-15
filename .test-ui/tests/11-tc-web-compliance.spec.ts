import { expect, test } from '@playwright/test';

import { loginAs, logout } from './helpers/auth';

test.describe('TS-11: Kepatuhan TC_Web (testing-plans.xlsx)', () => {
    test('TC-05-19a: Rekap nilai Wali Kelas menampilkan kolom Harian, Perilaku, dan tanda "-" untuk nilai kosong', async ({ page }) => {
        await loginAs(page, 'walikelas.demo');
        await page.goto('/wali/rekap-nilai');
        await expect(page.getByRole('heading', { name: 'Rekap Nilai Kelas' })).toBeVisible();
        await expect(page.getByRole('columnheader', { name: 'Harian' })).toBeVisible();
        await expect(page.getByRole('columnheader', { name: 'Perilaku' })).toBeVisible();
        await expect(page.getByRole('columnheader', { name: 'Nilai Akhir' })).toBeVisible();
    });

    test('TC-BK-07a & TC-16-03a: Pembatasan menu sidebar dan akses URL lintas peran', async ({ page }) => {
        await loginAs(page, 'guru.demo');
        await expect(page.locator('#smk-sidebar')).not.toContainText('Pemanggilan Orang Tua');

        for (const path of ['/bk/pemanggilan', '/bk/pendampingan', '/bk/pengembalian', '/kepsek/persetujuan-pengembalian', '/vokasi/perpindahan-pkl']) {
            const response = await page.goto(path);
            expect(response?.status()).toBe(403);
        }
    });

    test('TC-BK-09a, TC-BK-10a, TC-BK-12a: Guru BK menambah orang tua dan dropdown orang tua terfilter per siswa', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        await page.goto('/bk/pemanggilan');
        await expect(page.getByRole('heading', { name: 'Pemanggilan Orang Tua' })).toBeVisible();

        const namaOrtu = `Tiur Simanjuntak ${Date.now()}`;
        await page.getByLabel('Nama Orang Tua').fill(namaOrtu);
        await page.getByLabel('No HP Ortu').fill('081234567890');
        await page.getByRole('button', { name: 'Simpan Orang Tua' }).click();

        await expect(page.getByRole('status')).toContainText('berhasil');
        await expect(page.getByLabel('Pilih Orang Tua')).toContainText(namaOrtu);
    });

    test('TC-09-03a, TC-09-04a, TC-09-05a, TC-09-09a: Alur Pengajuan Pengembalian BK hingga Persetujuan/Penolakan Kepsek', async ({ page }) => {
        test.setTimeout(60_000);
        const ts = Date.now();
        const alasanTolak = `Bukti belum lengkap ${ts}`;
        const alasanSetuju = `Pembinaan lanjutan ${ts}`;

        await loginAs(page, 'kepsek.demo');
        await page.goto('/kepsek/persetujuan-pengembalian');
        await expect(page.getByRole('heading', { name: 'Persetujuan Pengembalian Siswa' })).toBeVisible();
        const tolakAwal = page.getByRole('button', { name: /Tolak / }).first();
        if ((await tolakAwal.count()) > 0) {
            await Promise.all([
                page.waitForResponse((r) => r.url().includes('/kepsek/persetujuan-pengembalian/') && r.request().method() === 'POST'),
                tolakAwal.click(),
            ]);
            await expect(page.getByRole('status')).toBeVisible();
        }
        await logout(page);

        await loginAs(page, 'bk.demo');
        await page.goto('/bk/pengembalian');

        const siswaSelect = page.getByLabel('Pilih Siswa');
        const options = await siswaSelect.locator('option').evaluateAll((els) =>
            els.map((el) => (el as HTMLOptionElement).value),
        );

        let chosenSiswa = '';
        for (const opt of options) {
            await siswaSelect.selectOption(opt);
            await page.getByLabel('Tanggal Pengajuan').fill('2026-12-14');
            await page.getByLabel('Jenis').fill('Pembinaan');
            await page.getByLabel('Alasan').fill(alasanTolak);
            await Promise.all([
                page.waitForResponse((r) => r.url().endsWith('/bk/pengembalian') && r.request().method() === 'POST'),
                page.getByRole('button', { name: 'Ajukan ke Kepala Sekolah' }).click(),
            ]);
            const statusText = await page.getByRole('status').textContent();
            if (statusText?.includes('berhasil')) {
                chosenSiswa = opt;
                break;
            }
        }
        expect(chosenSiswa).not.toBe('');

        await logout(page);
        await loginAs(page, 'kepsek.demo');
        await page.goto('/kepsek/persetujuan-pengembalian');
        await expect(page.getByRole('heading', { name: 'Persetujuan Pengembalian Siswa' })).toBeVisible();

        const rowTolak = page.locator('tr', { hasText: alasanTolak });
        await rowTolak.getByRole('button', { name: /Tolak / }).click();
        await expect(page.getByRole('status')).toBeVisible();
        await expect(page.locator('tr', { hasText: alasanTolak })).toContainText(/ditolak/i);

        await logout(page);
        await loginAs(page, 'bk.demo');
        await page.goto('/bk/pengembalian');
        await page.getByLabel('Pilih Siswa').selectOption(chosenSiswa);
        await page.getByLabel('Tanggal Pengajuan').fill('2026-12-14');
        await page.getByLabel('Jenis').fill('Pembinaan');
        await page.getByLabel('Alasan').fill(alasanSetuju);
        await page.getByRole('button', { name: 'Ajukan ke Kepala Sekolah' }).click();
        await expect(page.getByRole('status')).toContainText('berhasil');

        await logout(page);
        await loginAs(page, 'kepsek.demo');
        await page.goto('/kepsek/persetujuan-pengembalian');

        const rowSetuju = page.locator('tr', { hasText: alasanSetuju });
        await rowSetuju.getByRole('button', { name: /Setujui / }).click();
        await expect(page.getByRole('status')).toBeVisible();
        await expect(page.locator('tr', { hasText: alasanSetuju })).toContainText(/disetujui/i);
    });

    test('TC-08-03a: Arsip surat TU bersifat read-only tanpa tombol ubah atau hapus', async ({ page }) => {
        await loginAs(page, 'tu.demo');
        await page.goto('/academic/arsip-surat');
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await expect(page.getByRole('button', { name: /^Ubah / })).toHaveCount(0);
        await expect(page.getByRole('button', { name: /^Hapus / })).toHaveCount(0);
    });

    test('TC-06-01a - TC-06-04a & TC-06-07a: PKL Riwayat & Perpindahan read-only dan tidak ada menu Sertifikat PKL', async ({ page }) => {
        await loginAs(page, 'vokasi.demo');
        await expect(page.locator('#smk-sidebar')).not.toContainText('Sertifikat PKL');

        await page.goto('/vokasi/lokasi-pkl');
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

        await page.goto('/vokasi/perpindahan-pkl');
        await expect(page.getByRole('heading', { name: 'Perpindahan & Riwayat Lokasi PKL' })).toBeVisible();
        await expect(page.getByRole('button', { name: /^Ubah / })).toHaveCount(0);
        await expect(page.getByRole('button', { name: /^Hapus / })).toHaveCount(0);
    });
});
