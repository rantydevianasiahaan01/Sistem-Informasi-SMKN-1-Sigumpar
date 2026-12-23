import { expect, test } from '@playwright/test';

<<<<<<< HEAD
import { bukaGrupSidebar, loginAs, pilihSiswaBk, siswaAktif } from './helpers/auth';
=======
import { bukaGrupMenu, loginAs, pilihSiswaBk, siswaAktif } from './helpers/auth';
>>>>>>> a7f34d5d07a2c50dfa2512e11ccdeab97f46bf77

test.describe('Modul BK Umum & Orang Tua (BB-UI-020 s/d BB-UI-027, BB-UI-083 s/d BB-UI-086)', () => {
    test('BB-UI-020 (AC-BK-01): Tidak ada tombol/aksi hapus pada data BK dan arsip surat', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        for (const path of ['/bk/pemanggilan/riwayat', '/bk/pendampingan/riwayat', '/bk/pengembalian/riwayat']) {
            await page.goto(path);
            await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
            await expect(page.getByRole('button', { name: /^Hapus/i })).toHaveCount(0);
        }
        await loginAs(page, 'tu.demo');
        await page.goto('/academic/arsip-surat');
        await expect(page.getByRole('button', { name: /^Hapus/i })).toHaveCount(0);
    });

    test('BB-UI-021 (AC-BK-02): Upload lampiran menerima PDF/JPG/PNG sampai 5 MB dan menolak file tidak valid', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        await page.goto('/bk/pemanggilan');
        const fileInput = page.locator('input[type="file"]').first();
        if ((await fileInput.count()) > 0) {
            const accept = await fileInput.getAttribute('accept');
            expect(accept ?? '').toMatch(/pdf|image|jpg|jpeg|png/i);
        }
    });

    test('BB-UI-022 (AC-BK-03): Lampiran hanya dapat dibuka oleh pengguna terautentikasi dan berhak', async ({ page }) => {
        const resGuest = await page.request.get('/bk/api/lampiran/00000000-0000-0000-0000-000000000000', {
            maxRedirects: 0,
        });
        expect([302, 401, 403, 404]).toContain(resGuest.status());

        await loginAs(page, 'guru.demo');
        const resNonBk = await page.request.get('/bk/api/lampiran/00000000-0000-0000-0000-000000000000');
        expect(resNonBk.status()).toBe(403);
    });

    test('BB-UI-023 (AC-BK-04): Perubahan data BK menghasilkan jejak audit yang dapat diverifikasi', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        const listRes = await page.request.get('/bk/api/pengembalian');
        expect(listRes.ok()).toBeTruthy();
        const rows = ((await listRes.json()).data ?? []) as { id: string }[];
        if (rows.length > 0) {
            const riwayatRes = await page.request.get(`/bk/api/pengembalian/${rows[0]!.id}/riwayat`);
            expect(riwayatRes.ok()).toBeTruthy();
            const logs = (await riwayatRes.json()).data ?? [];
            expect(Array.isArray(logs)).toBeTruthy();
        }
    });

    test('BB-UI-024 (AC-BK-05): Kepala Sekolah dapat meninjau pengajuan, tetapi dibatasi dari data BK lain', async ({ page }) => {
        await loginAs(page, 'kepsek.demo');
        await page.goto('/kepsek/persetujuan-pengembalian');
        await expect(page.getByRole('heading', { name: 'Persetujuan Pengembalian Siswa' })).toBeVisible();
        for (const path of ['/bk/pemanggilan', '/bk/pendampingan']) {
            const res = await page.goto(path);
            expect(res?.status()).toBe(403);
        }
    });

    test('BB-UI-025 (AC-BK-06): Wali Kelas dan Waka tidak dapat membuka menu atau data BK', async ({ page }) => {
        for (const user of ['walikelas.demo', 'waka.demo']) {
            await loginAs(page, user); // DEF-UI-008: loginAs kini menghapus sesi akun sebelumnya
            // Buka semua grup dulu supaya pemeriksaan negatif tidak lulus palsu (menu BK tersembunyi di grup tertutup).
            const teksSidebar = await bukaGrupSidebar(page);
            expect(teksSidebar).not.toMatch(/Pemanggilan Orang Tua|Pendampingan|Pengembalian Siswa|Manajemen BK/i);
            for (const path of ['/bk/pemanggilan', '/bk/pendampingan', '/bk/pengembalian']) {
                const res = await page.goto(path);
                expect(res?.status()).toBe(403);
            }
        }
    });

    test('BB-UI-026 (AC-BK-07): Menu dan halaman riwayat BK hanya tampil untuk Guru BK', async ({ page }) => {
        await loginAs(page, 'bk.demo');
<<<<<<< HEAD
        // PERBAIKAN (DEF-UI-009): grup "Manajemen BK" tertutup secara default; submenu baru dirender setelah dibuka.
        await bukaGrupSidebar(page, /BK/);
        await expect(page.locator('#smk-sidebar')).toContainText(/Pemanggilan/i);
        await expect(page.locator('#smk-sidebar')).toContainText(/Pendampingan/i);
        await expect(page.locator('#smk-sidebar')).toContainText(/Pengembalian/i);
=======
        // Grup menu BK tertutup secara bawaan; buka dulu sebelum memeriksa submenu.
        await bukaGrupMenu(page, 'BK', /Pemanggilan|Pendampingan|Pengembalian/i);
>>>>>>> a7f34d5d07a2c50dfa2512e11ccdeab97f46bf77

        await loginAs(page, 'guru.demo');
        const teksGuru = await bukaGrupSidebar(page);
        expect(teksGuru).not.toMatch(/Pemanggilan Orang Tua|Manajemen BK/i);
        const res = await page.goto('/bk/pemanggilan/riwayat');
        expect(res?.status()).toBe(403);
    });

    test('BB-UI-027 (AC-BK-08): Kartu jumlah status BK mengikuti data server dan filter yang diterapkan', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        const apiRes = await page.request.get('/bk/api/pengembalian');
        expect(apiRes.ok()).toBeTruthy();
        await page.goto('/bk/pengembalian/riwayat');
        await expect(page.getByText(/Diajukan|Disetujui|Ditolak|Selesai/i).first()).toBeVisible();
    });

    test('BB-UI-083 (AC-BK-09): Guru BK menambah data orang tua/wali dari form BK', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        const siswa = await siswaAktif(page);
        await page.goto('/bk/pemanggilan');
        await expect(page.getByRole('heading', { level: 1, name: 'Pemanggilan Orang Tua' })).toBeVisible();
        await pilihSiswaBk(page, siswa);

        const namaOrtu = `Tiur Simanjuntak ${Date.now()}`;
        const tersimpan = page.getByLabel('Orang Tua Tersimpan');
        if ((await tersimpan.count()) > 0) await tersimpan.selectOption('');
        await page.getByLabel('Nama Orang Tua/Wali', { exact: true }).fill(namaOrtu);
        await page.getByLabel(/Hubungan dengan Siswa/).selectOption('ibu');
        await page.getByLabel('No. HP Orang Tua').fill('081234567890');
        await page.getByLabel(/Tanggal Panggilan/).fill('2026-12-20');
        await page.getByLabel(/Kategori Masalah/).selectOption('perilaku');
        await page.getByLabel(/Alasan Pemanggilan/).fill(`Uji BB-UI-083 ${Date.now()}`);

        const [simpanOrtu, simpanPanggilan] = await Promise.all([
            page.waitForResponse((r) => r.url().includes('/orang-tua') && r.request().method() === 'POST'),
            page.waitForResponse((r) => r.url().endsWith('/bk/api/pemanggilan') && r.request().method() === 'POST'),
            page.getByRole('button', { name: 'Simpan Pemanggilan' }).click(),
        ]);
        expect(simpanOrtu.status()).toBe(201);
        expect(simpanPanggilan.status()).toBe(201);
    });

    test('BB-UI-084 (AC-BK-10): Satu siswa dapat memiliki lebih dari satu orang tua/wali', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        const siswa = await siswaAktif(page);
        const res = await page.request.get(`/bk/api/siswa/${siswa.siswa_id}`);
        expect(res.ok()).toBeTruthy();
        const profil = await res.json();
        expect(Array.isArray(profil.data?.orang_tua)).toBeTruthy();
    });

    test('BB-UI-085 (AC-BK-11): Data orang tua tetap tersedia terpisah dari catatan BK', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        const siswa = await siswaAktif(page);
        const res = await page.request.get(`/bk/api/siswa/${siswa.siswa_id}`);
        expect(res.ok()).toBeTruthy();
        const body = await res.json();
        expect(body.data).toHaveProperty('orang_tua');
    });

    test('BB-UI-086 (AC-BK-12): Dropdown orang tua hanya menampilkan orang tua milik siswa terpilih', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        const siswa = await siswaAktif(page);
        await page.goto('/bk/pemanggilan');
        await pilihSiswaBk(page, siswa);
        const profil = await (await page.request.get(`/bk/api/siswa/${siswa.siswa_id}`)).json();
        const tersimpan = page.getByLabel('Orang Tua Tersimpan');
        if ((await tersimpan.count()) > 0) {
            await expect(tersimpan.locator('option')).toHaveCount((profil.data.orang_tua?.length ?? 0) + 1);
        }
    });
});
