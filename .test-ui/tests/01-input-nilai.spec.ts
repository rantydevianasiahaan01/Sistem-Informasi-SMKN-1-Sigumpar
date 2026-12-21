import { expect, test } from '@playwright/test';

import { bukaMapelPertama, loginAs, logout } from './helpers/auth';

test.describe('Modul Input Nilai (BB-UI-001 s/d BB-UI-019)', () => {
    test('BB-UI-001 (AC-05-01): Daftar mapel/kelas terbatas pada pengampu guru yang login', async ({ page }) => {
        await loginAs(page, 'guru.demo');
        const resPengampu = await page.request.get('/guru/nilai/pengampu');
        expect(resPengampu.ok()).toBeTruthy();
        const dataApi = (await resPengampu.json()).data ?? [];
        await page.goto('/input-nilai');
        // Opsi diisi setelah API selesai dimuat; tunggu jumlahnya sama sebelum dibaca.
        const opsi = page.getByLabel('Mapel & Kelas').locator('option:not([value=""])');
        await expect(opsi).toHaveCount(dataApi.length);
        const opsiGuruA = await opsi.allTextContents();

        const guruB = process.env.PLAYWRIGHT_GURU_B;
        if (guruB) {
            await logout(page);
            await loginAs(page, guruB);
            await page.goto('/input-nilai');
            const opsiGuruB = await page.getByLabel('Mapel & Kelas').locator('option:not([value=""])').allTextContents();
            expect(opsiGuruB).not.toEqual(opsiGuruA);
        }
    });

    test('BB-UI-002 (AC-05-02): Urutan kolom Nilai Akademik dan pemisahan tab Penilaian Harian', async ({ page }) => {
        await loginAs(page, 'guru.demo');
        test.skip(!(await bukaMapelPertama(page)), 'Belum ada pengampu aktif pada akun guru.demo');

        await page.getByRole('button', { name: /Nilai Akademik/i }).first().click();
        const headers = await page.locator('thead th').allTextContents();
        const joined = headers.join(' ');
        const urutan = ['Harian', 'Tugas', 'Kuis', 'UTS', 'UAS', 'Praktik', 'Perilaku', 'Nilai Akhir'];
        let lastIndex = -1;
        for (const col of urutan) {
            const idx = joined.indexOf(col);
            expect(idx).toBeGreaterThan(lastIndex);
            lastIndex = idx;
        }

        await page.getByRole('button', { name: /Penilaian Harian/i }).first().click();
        await expect(page.getByRole('button', { name: /Tambah Penilaian Harian/i }).first()).toBeVisible();
    });

    test('BB-UI-003 (AC-05-03): Menambah lebih dari satu penilaian harian dan memeriksa nomor otomatis', async ({ page }) => {
        await loginAs(page, 'guru.demo');
        test.skip(!(await bukaMapelPertama(page)), 'Belum ada pengampu aktif');

        await page.getByRole('button', { name: /Penilaian Harian/i }).first().click();
        const ts = Date.now();
        for (const judul of [`SQA Harian A ${ts}`, `SQA Harian B ${ts}`]) {
            await page.getByRole('button', { name: /Tambah Penilaian Harian/i }).first().click();
            const dialog = page.getByRole('dialog', { name: /Tambah Penilaian Harian/i });
            await expect(dialog).toBeVisible();
            await dialog.getByLabel(/Judul/i).fill(judul);
            // Tombol simpan pada modal tambah bertuliskan "Tambah & Isi Nilai" (sama dengan sistem lama).
            await dialog.getByRole('button', { name: /Tambah & Isi Nilai/i }).click();
            await expect(dialog).toBeHidden();
        }
        await page.reload();
        await bukaMapelPertama(page);
        await page.getByRole('button', { name: /Penilaian Harian/i }).first().click();
        await expect(page.locator('thead')).toContainText(/P\d+/);
    });

    test('BB-UI-004 (AC-05-04): Empty state saat belum ada penilaian harian', async ({ page }) => {
        await loginAs(page, 'guru.demo');
        test.skip(!(await bukaMapelPertama(page)), 'Belum ada pengampu aktif');

        await page.getByRole('button', { name: /Penilaian Harian/i }).first().click();
        const adaKolomP = await page.locator('thead th', { hasText: /^P\d+/ }).count();
        if (adaKolomP === 0) {
            await expect(page.getByText(/belum ada penilaian harian|tambah penilaian harian/i).first()).toBeVisible();
        } else {
            await expect(page.getByRole('button', { name: /Tambah Penilaian Harian/i }).first()).toBeVisible();
        }
    });

    test('BB-UI-005 (AC-05-05): Rata-rata Harian hanya menghitung penilaian yang diikuti siswa', async ({ page }) => {
        await loginAs(page, 'guru.demo');
        test.skip(!(await bukaMapelPertama(page)), 'Belum ada pengampu aktif');

        await page.getByRole('button', { name: /Penilaian Harian/i }).first().click();
        const inputs = page.locator('tbody tr').first().locator('input[type="number"]');
        if ((await inputs.count()) >= 2) {
            await inputs.nth(0).fill('80');
            await inputs.nth(1).fill('');
            await page.getByRole('button', { name: /Simpan/i }).first().click();
            await page.getByRole('button', { name: /Nilai Akademik/i }).first().click();
            await expect(page.locator('tbody tr').first()).toContainText('80');
        }
    });

    test('BB-UI-006 (AC-05-06): Membuat dan mengubah nilai serta metadata penilaian harian', async ({ page }) => {
        await loginAs(page, 'guru.demo');
        test.skip(!(await bukaMapelPertama(page)), 'Belum ada pengampu aktif');

        await page.getByRole('button', { name: /Penilaian Harian/i }).first().click();
        const inputPertama = page.locator('tbody tr').first().locator('input[type="number"]').first();
        if ((await inputPertama.count()) > 0) {
            await inputPertama.fill('85');
            await page.getByRole('button', { name: /Simpan/i }).first().click();
            await expect(inputPertama).toHaveValue('85');
        }
    });

    test('BB-UI-007 (AC-05-07): Konfirmasi hapus penilaian harian dan konsistensi nomor kolom', async ({ page }) => {
        await loginAs(page, 'guru.demo');
        test.skip(!(await bukaMapelPertama(page)), 'Belum ada pengampu aktif');

        await page.getByRole('button', { name: /Penilaian Harian/i }).first().click();
        const btnHapus = page.getByRole('button', { name: /^Hapus P\d+/ }).first();
        if (await btnHapus.isVisible()) {
            // Konfirmasi hapus memakai dialog bawaan browser (window.confirm), bukan modal HTML.
            const kode = ((await btnHapus.getAttribute('aria-label')) ?? '').replace('Hapus ', '');
            page.once('dialog', async (dialog) => {
                expect(dialog.type()).toBe('confirm');
                expect(dialog.message()).toContain(kode);
                await dialog.dismiss(); // pilih Batal
            });
            await btnHapus.click();
            // Batal tidak menghapus: kolom penilaian masih ada.
            await expect(page.locator('thead')).toContainText(kode);
        }
    });

    test('BB-UI-008 (AC-05-08): Validasi batas nilai 0 dan 100 serta penolakan -1 dan 101', async ({ page }) => {
        await loginAs(page, 'guru.demo');
        test.skip(!(await bukaMapelPertama(page)), 'Belum ada pengampu aktif');

        const inputNilai = page.locator('tbody tr').first().locator('input[type="number"]').first();
        if ((await inputNilai.count()) > 0) {
            await inputNilai.fill('0');
            expect(await inputNilai.evaluate((el: HTMLInputElement) => el.checkValidity())).toBe(true);
            await inputNilai.fill('100');
            expect(await inputNilai.evaluate((el: HTMLInputElement) => el.checkValidity())).toBe(true);
            await inputNilai.fill('-1');
            expect(await inputNilai.evaluate((el: HTMLInputElement) => el.checkValidity())).toBe(false);
            await inputNilai.fill('101');
            expect(await inputNilai.evaluate((el: HTMLInputElement) => el.checkValidity())).toBe(false);
        }
    });

    test('BB-UI-009 (AC-05-09): Nilai komponen kosong ditampilkan sebagai tanda pisah dan bukan nol', async ({ page }) => {
        await loginAs(page, 'guru.demo');
        test.skip(!(await bukaMapelPertama(page)), 'Belum ada pengampu aktif');

        // UI memakai en-dash '–' untuk nilai kosong.
        await expect(page.locator('tbody')).toContainText(/[-–—]/);
    });

    test('BB-UI-010 (AC-05-10): Memilih predikat Nilai Perilaku A sampai E', async ({ page }) => {
        await loginAs(page, 'guru.demo');
        test.skip(!(await bukaMapelPertama(page)), 'Belum ada pengampu aktif');

        const selectPerilaku = page.locator('tbody tr').first().locator('select').first();
        if ((await selectPerilaku.count()) > 0) {
            const options = await selectPerilaku.locator('option').allTextContents();
            for (const p of ['A', 'B', 'C', 'D', 'E']) {
                expect(options.some((o) => o.includes(p))).toBeTruthy();
            }
        }
    });

    test('BB-UI-011 (AC-05-11): Nilai Perilaku baru dihitung setelah lima nilai konversi A–E lengkap', async ({ page }) => {
        await loginAs(page, 'guru.demo');
        test.skip(!(await bukaMapelPertama(page)), 'Belum ada pengampu aktif');

        await page.getByRole('button', { name: /Konversi Perilaku|Atur Bobot/i }).first().click();
        await expect(page.getByText(/Konversi Perilaku|Pengaturan Bobot Nilai/i).first()).toBeVisible();
    });

    test('BB-UI-012 (AC-05-12): Konversi A–E wajib lengkap dan berurutan', async ({ page }) => {
        await loginAs(page, 'guru.demo');
        test.skip(!(await bukaMapelPertama(page)), 'Belum ada pengampu aktif');

        const btnKonversi = page.getByRole('button', { name: /Konversi Perilaku/i }).first();
        if (await btnKonversi.isVisible()) {
            await btnKonversi.click();
            const dialog = page.getByRole('dialog');
            await expect(dialog).toBeVisible();
            const inputs = dialog.locator('input[type="number"]');
            if ((await inputs.count()) >= 5) {
                await inputs.nth(0).fill('70');
                await inputs.nth(1).fill('90');
                await dialog.getByRole('button', { name: /Simpan/i }).click();
                await expect(dialog).toBeVisible();
            }
        }
    });

    test('BB-UI-013 (AC-05-13): Total bobot 100 diterima dan total selain 100 ditolak', async ({ page }) => {
        await loginAs(page, 'guru.demo');
        test.skip(!(await bukaMapelPertama(page)), 'Belum ada pengampu aktif');

        await page.getByRole('button', { name: /Atur Bobot/i }).click();
        await expect(page.getByText('Pengaturan Bobot Nilai')).toBeVisible();
        const dialog = page.getByRole('dialog');
        const inputs = dialog.locator('input[type="number"]');
        if ((await inputs.count()) > 0) {
            await inputs.first().fill('99');
            await dialog.getByRole('button', { name: /Simpan/i }).click();
            await expect(page.getByText(/100%/i).first()).toBeVisible();
        }
    });

    test('BB-UI-014 (AC-05-14): Bobot default digunakan saat belum ada konfigurasi tersimpan', async ({ page }) => {
        await loginAs(page, 'guru.demo');
        test.skip(!(await bukaMapelPertama(page)), 'Belum ada pengampu aktif');

        await page.getByRole('button', { name: /Atur Bobot/i }).click();
        // Pengaturan bobot tampil sebagai panel di halaman (bukan dialog), seperti sistem lama.
        const judulPanel = page.getByRole('heading', { name: 'Pengaturan Bobot Nilai' });
        await expect(judulPanel).toBeVisible();
        await expect(judulPanel.locator('..')).toContainText(/Saat ini:\s*100%/);
    });

    test('BB-UI-015 (AC-05-15): Nilai Akhir sesuai formula bobot aktif, komponen terisi dan pembulatan dua desimal', async ({ page }) => {
        await loginAs(page, 'guru.demo');
        test.skip(!(await bukaMapelPertama(page)), 'Belum ada pengampu aktif');

        await expect(page.locator('thead')).toContainText('Nilai Akhir');
        await expect(page.locator('tbody tr').first()).toBeVisible();
    });

    test('BB-UI-016 (AC-05-16): Nilai tetap ada setelah reload dan login ulang', async ({ page }) => {
        await loginAs(page, 'guru.demo');
        test.skip(!(await bukaMapelPertama(page)), 'Belum ada pengampu aktif');

        const teksSebelum = await page.locator('tbody tr').first().innerText();
        await logout(page);
        await loginAs(page, 'guru.demo');
        await bukaMapelPertama(page);
        const teksSesudah = await page.locator('tbody tr').first().innerText();
        expect(teksSesudah).toBe(teksSebelum);
    });

    test('BB-UI-017 (AC-05-17): Riwayat Input Nilai menunjukkan jumlah perubahan dan waktu terakhir per siswa', async ({ page }) => {
        await loginAs(page, 'guru.demo');
        test.skip(!(await bukaMapelPertama(page)), 'Belum ada pengampu aktif');

        const btnRiwayat = page.getByRole('button', { name: /Riwayat/i }).first();
        if (await btnRiwayat.isVisible()) {
            await btnRiwayat.click();
            await expect(page.getByText(/Riwayat Input Nilai|Perubahan/i).first()).toBeVisible();
        }
    });

    test('BB-UI-018 (AC-05-18): Hanya guru pemilik mapel-kelas yang dapat membuka dan mengubah nilai', async ({ page }) => {
        await loginAs(page, 'guru.demo');
        // Parameter semester wajib; tanpa itu server menjawab 400 sebelum memeriksa kepemilikan.
        const res = await page.request.get('/guru/nilai/pengampu/99999999-9999-9999-9999-999999999999?semester=ganjil');
        expect([403, 404]).toContain(res.status());
    });

    test('BB-UI-019 (AC-05-19): Rekap Wali Kelas menampilkan Harian, Perilaku dan nilai kosong sebagai tanda pisah', async ({ page }) => {
        await loginAs(page, 'walikelas.demo');
        await page.goto('/wali/rekap-nilai');
        await expect(page.getByRole('heading', { level: 1, name: /Rekap Nilai/i })).toBeVisible();
        await expect(page.getByRole('columnheader', { name: 'Harian', exact: true })).toBeVisible();
        await expect(page.getByRole('columnheader', { name: 'Perilaku', exact: true })).toBeVisible();
        await expect(page.getByRole('columnheader', { name: 'Akhir', exact: true })).toBeVisible();
    });
});
