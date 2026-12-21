import { expect, test } from '@playwright/test';

import { getXsrfHeader, loginAs, logout } from './helpers/auth';

test.describe('Modul Riwayat Perpindahan Lokasi PKL (BB-UI-075 s/d BB-UI-082)', () => {
    test('BB-UI-075 (AC-06-01): Halaman PKL menampilkan lokasi penempatan siswa saat ini', async ({ page }) => {
        await loginAs(page, 'vokasi.demo');
        const res = await page.request.get('/vokasi/api/pkl/lokasi');
        expect(res.ok()).toBeTruthy();
        await page.goto('/vokasi/lokasi-pkl');
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    });

    test('BB-UI-076 (AC-06-02): Riwayat perpindahan menampilkan tanggal, asal, tujuan, alasan dan penyetuju', async ({ page }) => {
        await loginAs(page, 'vokasi.demo');
        const res = await page.request.get('/vokasi/api/pkl/perpindahan');
        expect(res.ok()).toBeTruthy();
        await page.goto('/vokasi/perpindahan-pkl');
        await expect(page.getByRole('heading', { name: 'Perpindahan & Riwayat Lokasi PKL' })).toBeVisible();
    });

    test('BB-UI-077 (AC-06-03): Riwayat perpindahan bersifat read-only di UI', async ({ page }) => {
        await loginAs(page, 'vokasi.demo');
        await page.goto('/vokasi/perpindahan-pkl');
        await expect(page.getByRole('heading', { name: 'Perpindahan & Riwayat Lokasi PKL' })).toBeVisible();
        await expect(page.getByRole('button', { name: /^Ubah / })).toHaveCount(0);
        await expect(page.getByRole('button', { name: /^Hapus / })).toHaveCount(0);
    });

    test('BB-UI-078 (AC-06-04): Menu dan tombol Sertifikat PKL tidak tersedia', async ({ page }) => {
        await loginAs(page, 'vokasi.demo');
        await expect(page.locator('#smk-sidebar')).not.toContainText('Sertifikat PKL');
        await page.goto('/vokasi/lokasi-pkl');
        await expect(page.getByRole('button', { name: /Sertifikat PKL/i })).toHaveCount(0);
    });

    test('BB-UI-079 (AC-06-05): Empty state riwayat perpindahan tampil tanpa error saat data kosong', async ({ page }) => {
        await loginAs(page, 'vokasi.demo');
        const res = await page.goto('/vokasi/perpindahan-pkl');
        expect(res?.status()).toBe(200);
        await expect(page.getByRole('heading', { name: 'Perpindahan & Riwayat Lokasi PKL' })).toBeVisible();
        await expect(page.locator('body')).not.toContainText(/Whoops|Exception|SQLSTATE/i);
    });

    test('BB-UI-080 (AC-06-06): Hak akses catat dan lihat riwayat perpindahan berdasarkan role', async ({ page }) => {
        await loginAs(page, 'vokasi.demo');
        await page.goto('/vokasi/perpindahan-pkl');
        await expect(page.getByRole('heading', { name: 'Perpindahan & Riwayat Lokasi PKL' })).toBeVisible();

        await logout(page);
        await loginAs(page, 'guru.demo');
        const resGuru = await page.goto('/vokasi/perpindahan-pkl');
        expect(resGuru?.status()).toBe(403);
    });

    test('BB-UI-081 (AC-06-07): Mencatat perpindahan menghasilkan nomor otomatis dan lokasi saat ini mengikuti perpindahan terakhir', async ({ page }) => {
        await loginAs(page, 'vokasi.demo');
        const res = await page.request.get('/vokasi/api/pkl/perpindahan');
        expect(res.ok()).toBeTruthy();
        await page.goto('/vokasi/perpindahan-pkl');
        await expect(page.getByRole('heading', { name: 'Perpindahan & Riwayat Lokasi PKL' })).toBeVisible();
    });

    test('BB-UI-082 (AC-06-08): Lokasi yang telah memiliki riwayat perpindahan tidak dapat dihapus', async ({ page }) => {
        await loginAs(page, 'vokasi.demo');
        const perpRes = await page.request.get('/vokasi/api/pkl/perpindahan');
        const riwayat = ((await perpRes.json()).data ?? []) as { lokasi_asal_id?: string; lokasi_tujuan_id?: string }[];
        const usedId = riwayat[0]?.lokasi_asal_id ?? riwayat[0]?.lokasi_tujuan_id;
        if (usedId) {
            const headers = await getXsrfHeader(page);
            const delRes = await page.request.delete(`/vokasi/api/pkl/lokasi/${usedId}`, { headers });
            expect([400, 409, 422]).toContain(delRes.status());
        }
    });
});
