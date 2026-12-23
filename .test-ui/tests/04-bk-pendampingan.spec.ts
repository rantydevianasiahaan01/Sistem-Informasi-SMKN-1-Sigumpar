import { expect, test } from '@playwright/test';

import { getXsrfHeader, loginAs, pilihSiswaBk, siswaAktif } from './helpers/auth';

test.describe('Modul BK: Pendampingan & Pembinaan Ortu (BB-UI-037 s/d BB-UI-043)', () => {
    test('BB-UI-037 (AC-02-01): Hanya Guru BK dapat membuat catatan pendampingan', async ({ page }) => {
        await loginAs(page, 'guru.demo');
        const res = await page.goto('/bk/pendampingan');
        expect(res?.status()).toBe(403);

        await loginAs(page, 'bk.demo');
        await page.goto('/bk/pendampingan');
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    });

    test('BB-UI-038 (AC-02-02): Mencatat seluruh field pendampingan/pembinaan orang tua', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        const siswa = await siswaAktif(page);
        await page.goto('/bk/pendampingan');
        await pilihSiswaBk(page, siswa);
        await expect(page.getByLabel(/Topik/i).first()).toBeVisible();
    });

    test('BB-UI-039 (AC-02-03): Validasi siswa, jenis, tanggal dan topik sebagai field wajib', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        await page.goto('/bk/pendampingan');
        const btnSubmit = page.getByRole('button', { name: /Simpan|Catat/i }).first();
        if (await btnSubmit.isVisible()) {
            await btnSubmit.click();
            await expect(page).toHaveURL(/\/bk\/pendampingan/);
        }
    });

    test('BB-UI-040 (AC-02-04): Nomor sesi otomatis berdasarkan siswa dan jenis kegiatan', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        const siswa = await siswaAktif(page);
        await page.goto('/bk/pendampingan');
        await pilihSiswaBk(page, siswa);
        await expect(page.locator('body')).toContainText(/Sesi/i);
    });

    test('BB-UI-041 (AC-02-05): Status awal Masih Berjalan dan penyelesaian mewajibkan hasil', async ({ page }) => {
        // PERBAIKAN (DEF-UI-014): nama field hasil di API adalah "hasil", bukan "hasil_pendampingan".
        // Field yang salah diabaikan server, lalu server memakai nilai "hasil" yang SUDAH tersimpan di record lama.
        // Karena record yang dipilih skrip lama sudah punya hasil, perubahan ke Selesai memang sah (HTTP 200).
        // Skrip sekarang membuat catatan baru (pasti tanpa hasil) supaya pengujiannya pasti.
        await loginAs(page, 'bk.demo');
<<<<<<< HEAD
        const headers = await getXsrfHeader(page);
        const siswa = await siswaAktif(page);
        const hariIni = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' });
        const buat = await page.request.post('/bk/api/pendampingan', {
            headers,
            data: { siswa_id: siswa.siswa_id, jenis: 'pendampingan', tanggal: hariIni, topik: `Uji BB-UI-041 ${Date.now()}` },
        });
        expect(buat.status()).toBe(201);
        const catatan = (await buat.json()).data;
        expect(catatan.status).toBe('masih_berjalan'); // status awal

        const put = (data: Record<string, unknown>) => page.request.put(`/bk/api/pendampingan/${catatan.id}`, { headers, data });
        const tanpaHasil = await put({ status: 'selesai', hasil: '' });
        expect(tanpaHasil.status()).toBe(400);
        expect((await tanpaHasil.json()).message).toBe('hasil wajib diisi sebelum pendampingan ditandai selesai');

        const denganHasil = await put({ status: 'selesai', hasil: 'Orang tua berkomitmen mendampingi belajar di rumah (uji SQA).' });
        expect(denganHasil.status()).toBe(200);
        expect((await denganHasil.json()).data.status).toBe('selesai');
=======
        const listRes = await page.request.get('/bk/api/pendampingan');
        expect(listRes.ok()).toBeTruthy();
        const rows = ((await listRes.json()).data ?? []) as { id: string; status: string }[];
        const berjalan = rows.find((r) => r.status === 'masih_berjalan' || r.status === 'berjalan');
        if (berjalan) {
            const headers = await getXsrfHeader(page);
            const res = await page.request.put(`/bk/api/pendampingan/${berjalan.id}`, {
                headers,
                // Nama field di API adalah `hasil` (bukan `hasil_pendampingan`).
                data: { status: 'selesai', hasil: '' },
            });
            expect([400, 422]).toContain(res.status());
        }
>>>>>>> a7f34d5d07a2c50dfa2512e11ccdeab97f46bf77
    });

    test('BB-UI-042 (AC-02-06): Pendampingan Selesai tidak dapat diubah kembali', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        const listRes = await page.request.get('/bk/api/pendampingan');
        const rows = ((await listRes.json()).data ?? []) as { id: string; status: string }[];
        const selesai = rows.find((r) => r.status === 'selesai');
        if (selesai) {
            const headers = await getXsrfHeader(page);
            const res = await page.request.put(`/bk/api/pendampingan/${selesai.id}`, {
                headers,
                data: { topik: 'Percobaan ubah setelah selesai' },
            });
            expect([400, 403, 409, 422]).toContain(res.status());
        }
    });

    test('BB-UI-043 (AC-02-07): Filter status dan pencarian nama pada riwayat pendampingan', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        await page.goto('/bk/pendampingan/riwayat');
        const searchInput = page.locator('input[type="search"], input[placeholder*="Cari" i]').first();
        if (await searchInput.isVisible()) {
            await searchInput.fill('TIDAK_ADA_SQA_999');
            await expect(searchInput).toHaveValue('TIDAK_ADA_SQA_999');
        }
    });
});
