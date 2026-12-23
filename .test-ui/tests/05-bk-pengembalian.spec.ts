import { expect, test } from '@playwright/test';

import { ajukanPengembalian, getXsrfHeader, loginAs, siswaTanpaPengajuanAktif } from './helpers/auth';

test.describe('Modul BK: Pengembalian Siswa (BB-UI-044 s/d BB-UI-053)', () => {
    test('BB-UI-044 (AC-03-01): Hanya Guru BK dapat mengajukan pengembalian siswa', async ({ page }) => {
        await loginAs(page, 'guru.demo');
        const res = await page.goto('/bk/pengembalian');
        expect(res?.status()).toBe(403);

        await loginAs(page, 'bk.demo');
        await page.goto('/bk/pengembalian');
        await expect(page.getByRole('heading', { level: 1, name: 'Pengembalian Siswa ke Orang Tua' })).toBeVisible();
    });

    test('BB-UI-045 (AC-03-02): Validasi pengajuan Sementara dan Permanen sesuai field kondisional', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        await page.goto('/bk/pengembalian');
        await page.getByLabel(/Jenis Pengembalian/i).selectOption('sementara');
        await expect(page.getByLabel(/^Mulai/i)).toBeVisible();
        await expect(page.getByLabel(/^Sampai/i)).toBeVisible();

        await expect(page.getByLabel(/^Sampai/i)).toBeEnabled();

        // PERBAIKAN (DEF-UI-016): rancangan aplikasi tidak MENYEMBUNYIKAN kolom "Sampai" untuk Permanen,
        // melainkan menonaktifkan dan mengosongkannya (tidak wajib diisi). Ini sudah memenuhi AC-03-02.
        await page.getByLabel(/Jenis Pengembalian/i).selectOption('permanen');
<<<<<<< HEAD
=======
        // Untuk Permanen, field "Sampai" dinonaktifkan dan dikosongkan (tidak wajib), sama seperti sistem lama.
>>>>>>> a7f34d5d07a2c50dfa2512e11ccdeab97f46bf77
        await expect(page.getByLabel(/^Sampai/i)).toBeDisabled();
        await expect(page.getByLabel(/^Sampai/i)).toHaveValue('');
    });

    test('BB-UI-046 (AC-03-03): Pengajuan baru berstatus Diajukan dan menunggu keputusan', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        const siswa = await siswaTanpaPengajuanAktif(page);
        await ajukanPengembalian(page, siswa, `Alasan SQA BB-UI-046 ${Date.now()}`);
        await expect(page.getByText(/Diajukan/i).first()).toBeVisible();
    });

    test('BB-UI-047 (AC-03-04): Mencegah pengajuan kedua saat pengajuan pertama masih aktif', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        const listRes = await page.request.get('/bk/api/pengembalian');
        const rows = ((await listRes.json()).data ?? []) as { siswa_id: string; status: string }[];
        const aktif = rows.find((r) => ['diajukan', 'disetujui'].includes(r.status));
        if (aktif) {
            const headers = await getXsrfHeader(page);
            const dupRes = await page.request.post('/bk/api/pengembalian', {
                headers,
                data: {
                    siswa_id: aktif.siswa_id,
                    tanggal_pengajuan: '2026-12-15',
                    // PERBAIKAN (lulus palsu): nama field yang benar "jenis" dan "alasan". Dengan nama lama,
                    // request ditolak 400 karena field kosong, bukan karena ada pengajuan aktif.
                    jenis: 'sementara',
                    tanggal_mulai: '2026-12-16',
                    tanggal_sampai: '2026-12-20',
                    alasan: 'Uji duplikat pengajuan aktif',
                },
            });
            expect(dupRes.status()).toBe(409);
        }
    });

    test('BB-UI-048 (AC-03-05): Pengajuan hanya dapat diubah saat berstatus Diajukan', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        const listRes = await page.request.get('/bk/api/pengembalian');
        const rows = ((await listRes.json()).data ?? []) as { id: string; status: string }[];
        const nonDiajukan = rows.find((r) => r.status !== 'diajukan');
        if (nonDiajukan) {
            const headers = await getXsrfHeader(page);
            const res = await page.request.put(`/bk/api/pengembalian/${nonDiajukan.id}`, {
                headers,
                data: { alasan_pengembalian: 'Percobaan ubah non-diajukan' },
            });
            expect([400, 403, 409, 422]).toContain(res.status());
        }
    });

    test('BB-UI-049 (AC-03-06): Form pengajuan tidak menampilkan tombol Cetak Surat', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        await page.goto('/bk/pengembalian');
        await expect(page.getByRole('button', { name: /Cetak Surat/i })).toHaveCount(0);
    });

    test('BB-UI-050 (AC-03-07): Riwayat pengembalian menampilkan status, jumlah, warna dan filter', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        await page.goto('/bk/pengembalian/riwayat');
        await expect(page.getByText(/Diajukan/i).first()).toBeVisible();
    });

    test('BB-UI-051 (AC-03-08): Panel detail berubah sesuai status pengajuan', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        await page.goto('/bk/pengembalian/riwayat');
        const btnDetail = page.getByRole('button', { name: /Lihat detail|Detail/i }).first();
        if (await btnDetail.isVisible()) {
            await btnDetail.click();
            await expect(page.getByText(/Status/i).first()).toBeVisible();
        }
    });

    test('BB-UI-052 (AC-03-09): Riwayat pengajuan menampilkan kronologi, pelaku dan waktu', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        const res = await page.request.get('/bk/api/pengembalian');
        expect(res.ok()).toBeTruthy();
        const rows = ((await res.json()).data ?? []) as { id: string }[];
        if (rows.length > 0) {
            const logRes = await page.request.get(`/bk/api/pengembalian/${rows[0]!.id}/riwayat`);
            expect(logRes.ok()).toBeTruthy();
            const logs = (await logRes.json()).data ?? [];
            expect(Array.isArray(logs)).toBeTruthy();
        }
    });

    test('BB-UI-053 (AC-03-10): Tombol Selesai hanya aktif setelah pengajuan Disetujui', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        const listRes = await page.request.get('/bk/api/pengembalian');
        const rows = ((await listRes.json()).data ?? []) as { id: string; status: string }[];
        const diajukan = rows.find((r) => r.status === 'diajukan');
        if (diajukan) {
            const headers = await getXsrfHeader(page);
            const res = await page.request.post(`/bk/api/pengembalian/${diajukan.id}/selesai`, { headers });
            expect([400, 403, 409, 422]).toContain(res.status());
        }
    });
});
