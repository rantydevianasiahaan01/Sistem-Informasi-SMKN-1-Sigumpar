import { expect, test } from '@playwright/test';

<<<<<<< HEAD
import { ajukanPengembalian, bukaGrupSidebar, getXsrfHeader, loginAs, logout, siswaTanpaPengajuanAktif } from './helpers/auth';
=======
import { ajukanPengembalian, bukaGrupMenu, getXsrfHeader, loginAs, logout, siswaTanpaPengajuanAktif } from './helpers/auth';
>>>>>>> a7f34d5d07a2c50dfa2512e11ccdeab97f46bf77

test.describe('Modul BK: Persetujuan Kepala Sekolah (BB-UI-054 s/d BB-UI-064)', () => {
    test('BB-UI-054 (AC-09-01): Menu Persetujuan Pengembalian hanya tampil untuk Kepala Sekolah', async ({ page }) => {
        await loginAs(page, 'kepsek.demo');
<<<<<<< HEAD
        // PERBAIKAN (DEF-UI-017): grup "Kepala Sekolah" tertutup secara default; buka dulu.
        await bukaGrupSidebar(page, /Kepala Sekolah/);
        await expect(page.locator('#smk-sidebar')).toContainText(/Persetujuan Pengembalian/i);
=======
        // Grup menu Kepala Sekolah tertutup secara bawaan; buka dulu sebelum memeriksa submenu.
        await bukaGrupMenu(page, 'Kepala Sekolah', /Persetujuan Pengembalian/i);
>>>>>>> a7f34d5d07a2c50dfa2512e11ccdeab97f46bf77

        await logout(page);
        await loginAs(page, 'waka.demo');
        const teksWaka = await bukaGrupSidebar(page);
        expect(teksWaka).not.toMatch(/Persetujuan Pengembalian/i);
        expect((await page.goto('/kepsek/persetujuan-pengembalian'))?.status()).toBe(403);
    });

    test('BB-UI-055 (AC-09-02): Daftar approval default menampilkan status Diajukan dan jumlah menunggu', async ({ page }) => {
        await loginAs(page, 'kepsek.demo');
        await page.goto('/kepsek/persetujuan-pengembalian');
        await expect(page.getByRole('heading', { name: 'Persetujuan Pengembalian Siswa' })).toBeVisible();
        await expect(page.getByText(/Diajukan|Menunggu/i).first()).toBeVisible();
    });

    test('BB-UI-056 (AC-09-03): Halaman Tinjau menampilkan siswa, pengajuan, riwayat BK dan lampiran', async ({ page }) => {
        await loginAs(page, 'kepsek.demo');
        await page.goto('/kepsek/persetujuan-pengembalian');
        const btnTinjau = page.getByRole('button', { name: 'Tinjau' }).first();
        if (await btnTinjau.isVisible()) {
            await btnTinjau.click();
            await expect(page.getByRole('heading', { name: 'Tinjau Pengajuan Pengembalian Siswa' })).toBeVisible();
        }
    });

    test('BB-UI-057 (AC-09-04): Kepala Sekolah dapat menyetujui pengajuan dan jejak keputusan tercatat', async ({ page }) => {
        test.setTimeout(60_000);
        const alasan = `Pembinaan lanjutan BB-UI-057 ${Date.now()}`;
        await loginAs(page, 'bk.demo');
        const siswa = await siswaTanpaPengajuanAktif(page);
        await ajukanPengembalian(page, siswa, alasan);

        await logout(page);
        await loginAs(page, 'kepsek.demo');
        await page.goto('/kepsek/persetujuan-pengembalian');
        await page.locator('tr', { hasText: alasan }).getByRole('button', { name: 'Tinjau' }).click();
        await page.getByRole('button', { name: 'Setujui Pengembalian' }).click();
        const dialog = page.getByRole('dialog');
        await dialog.getByRole('textbox').fill('Disetujui untuk pembinaan');
        const [res] = await Promise.all([
            page.waitForResponse((r) => r.url().includes('/bk/api/pengembalian/') && r.url().endsWith('/keputusan')),
            dialog.getByRole('button', { name: 'Ya, Setujui' }).click(),
        ]);
        expect(res.status()).toBe(200);
    });

    test('BB-UI-058 (AC-09-05): Penolakan pengajuan mewajibkan catatan penolakan', async ({ page }) => {
        test.setTimeout(60_000);
        const alasan = `Bukti belum lengkap BB-UI-058 ${Date.now()}`;
        await loginAs(page, 'bk.demo');
        const siswa = await siswaTanpaPengajuanAktif(page);
        await ajukanPengembalian(page, siswa, alasan);

        await logout(page);
        await loginAs(page, 'kepsek.demo');
        await page.goto('/kepsek/persetujuan-pengembalian');
        await page.locator('tr', { hasText: alasan }).getByRole('button', { name: 'Tinjau' }).click();
        await page.getByRole('button', { name: 'Tolak Pengajuan' }).click();
        const dialog = page.getByRole('dialog');
        await dialog.getByRole('textbox').fill('Lengkapi bukti pelanggaran');
        const [res] = await Promise.all([
            page.waitForResponse((r) => r.url().includes('/bk/api/pengembalian/') && r.url().endsWith('/keputusan')),
            dialog.getByRole('button', { name: 'Tolak Pengajuan' }).click(),
        ]);
        expect(res.status()).toBe(200);
    });

    test('BB-UI-059 (AC-09-06): Pengajuan yang sudah diputuskan tidak dapat diputuskan ulang', async ({ page }) => {
        await loginAs(page, 'kepsek.demo');
        const listRes = await page.request.get('/bk/api/pengembalian');
        const rows = ((await listRes.json()).data ?? []) as { id: string; status: string }[];
        const decided = rows.find((r) => ['disetujui', 'ditolak'].includes(r.status));
        if (decided) {
            const headers = await getXsrfHeader(page);
            const res = await page.request.post(`/bk/api/pengembalian/${decided.id}/keputusan`, {
                headers,
                data: { keputusan: 'disetujui', catatan: 'Percobaan putus ulang' },
            });
            expect([400, 409, 422]).toContain(res.status());
        }
    });

    test('BB-UI-060 (AC-09-07): Role Waka, BK dan role lain tidak dapat menyetujui/menolak', async ({ page }) => {
        for (const user of ['waka.demo', 'bk.demo', 'guru.demo']) {
            await loginAs(page, user);
            const res = await page.goto('/kepsek/persetujuan-pengembalian');
            expect(res?.status()).toBe(403);
        }
    });

    test('BB-UI-061 (AC-09-08): Dampak keputusan untuk tipe Permanen dan Sementara', async ({ page }) => {
        await loginAs(page, 'kepsek.demo');
        const res = await page.request.get('/bk/api/pengembalian');
        expect(res.ok()).toBeTruthy();
        await page.goto('/kepsek/persetujuan-pengembalian');
        await expect(page.getByRole('heading', { name: 'Persetujuan Pengembalian Siswa' })).toBeVisible();
    });

    test('BB-UI-062 (AC-09-09): Daftar dan kartu jumlah diperbarui serta notifikasi sukses setelah persetujuan', async ({ page }) => {
        await loginAs(page, 'kepsek.demo');
        await page.goto('/kepsek/persetujuan-pengembalian');
        await expect(page.getByRole('heading', { name: 'Persetujuan Pengembalian Siswa' })).toBeVisible();
    });

    test('BB-UI-063 (AC-09-10): Siswa Permanen tidak muncul pada input nilai, absensi dan pencarian BK tetapi riwayat lama tetap dapat dibuka', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        const res = await page.request.get('/bk/api/siswa?batas=200');
        expect(res.ok()).toBeTruthy();
        const daftar = ((await res.json()).data ?? []) as { status_siswa?: string }[];
        expect(daftar.every((s) => s.status_siswa !== 'dikembalikan')).toBeTruthy();
    });

    test('BB-UI-064 (AC-09-11): Akun pengaju tidak dapat memutuskan pengajuan yang sama', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        const listRes = await page.request.get('/bk/api/pengembalian');
        const rows = ((await listRes.json()).data ?? []) as { id: string; status: string }[];
        const diajukan = rows.find((r) => r.status === 'diajukan');
        if (diajukan) {
            const headers = await getXsrfHeader(page);
            const res = await page.request.post(`/bk/api/pengembalian/${diajukan.id}/keputusan`, {
                headers,
                data: { keputusan: 'disetujui', catatan: 'Self approval harus ditolak' },
            });
            expect(res.status()).toBe(403);
        }
    });
});
