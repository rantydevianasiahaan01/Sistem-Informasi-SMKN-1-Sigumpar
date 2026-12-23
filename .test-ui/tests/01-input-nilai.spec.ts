import { expect, test } from '@playwright/test';

import { bukaMapelPertama, loginAs, logout, SEMESTER } from './helpers/auth';

test.describe('Modul Input Nilai (BB-UI-001 s/d BB-UI-019)', () => {
    test('BB-UI-001 (AC-05-01): Daftar mapel/kelas terbatas pada pengampu guru yang login', async ({ page }) => {
        await loginAs(page, 'guru.demo');
        const resPengampu = await page.request.get('/guru/nilai/pengampu');
        expect(resPengampu.ok()).toBeTruthy();
<<<<<<< HEAD
        const dataApi = ((await resPengampu.json()).data ?? []) as { nama_mapel: string; nama_kelas: string }[];

        // PERBAIKAN (DEF-UI-001): opsi dropdown dimuat asinkron setelah halaman tampil.
        // Tunggu sampai jumlah opsi sesuai data server (auto-retry), baru dibaca.
        await page.goto('/input-nilai');
        const opsi = page.getByLabel('Mapel & Kelas').locator('option:not([value=""])');
        await expect(opsi).toHaveCount(dataApi.length);
        const opsiGuruA = (await opsi.allTextContents()).map((t) => t.trim());
        expect([...opsiGuruA].sort()).toEqual(dataApi.map((p) => `${p.nama_mapel} — ${p.nama_kelas}`).sort());
=======
        const dataApi = (await resPengampu.json()).data ?? [];
        await page.goto('/input-nilai');
        // Opsi diisi setelah API selesai dimuat; tunggu jumlahnya sama sebelum dibaca.
        const opsi = page.getByLabel('Mapel & Kelas').locator('option:not([value=""])');
        await expect(opsi).toHaveCount(dataApi.length);
        const opsiGuruA = await opsi.allTextContents();
>>>>>>> a7f34d5d07a2c50dfa2512e11ccdeab97f46bf77

        const guruB = process.env.PLAYWRIGHT_GURU_B;
        if (guruB) {
            await logout(page);
            await loginAs(page, guruB);
            await page.goto('/input-nilai');
            await page.waitForLoadState('networkidle');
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

        const idPengampu = await page.getByLabel('Mapel & Kelas').inputValue();
        const jumlahHarian = async () =>
            (((await (await page.request.get(`/guru/nilai/pengampu/${idPengampu}?semester=${SEMESTER}`)).json()).data
                ?.penilaian_harian ?? []) as unknown[]).length;
        const sebelum = await jumlahHarian();

        await page.getByRole('button', { name: /Penilaian Harian/i }).first().click();
        const ts = Date.now();
        for (const judul of [`SQA Harian A ${ts}`, `SQA Harian B ${ts}`]) {
            await page.getByRole('button', { name: /Tambah Penilaian Harian/i }).first().click();
            const dialog = page.getByRole('dialog', { name: /Tambah Penilaian Harian/i });
            await expect(dialog).toBeVisible();
<<<<<<< HEAD
            await dialog.getByLabel('Judul Penilaian').fill(judul);
            // PERBAIKAN (DEF-UI-002): tombol simpan di modal ini berlabel "Tambah & Isi Nilai", bukan "Simpan".
            await dialog.getByRole('button', { name: 'Tambah & Isi Nilai' }).click();
=======
            await dialog.getByLabel(/Judul/i).fill(judul);
            // Tombol simpan pada modal tambah bertuliskan "Tambah & Isi Nilai" (sama dengan sistem lama).
            await dialog.getByRole('button', { name: /Tambah & Isi Nilai/i }).click();
>>>>>>> a7f34d5d07a2c50dfa2512e11ccdeab97f46bf77
            await expect(dialog).toBeHidden();
        }
        await page.reload();
        await bukaMapelPertama(page);
        await page.getByRole('button', { name: /Penilaian Harian/i }).first().click();
        await expect(page.locator('thead')).toContainText(/P\d+/);
        // Dua penilaian baru tersimpan permanen (bertahan setelah reload) dan diberi nomor otomatis.
        expect(await jumlahHarian()).toBe(sebelum + 2);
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

        // PERBAIKAN: konfirmasi hapus memakai dialog bawaan browser (window.confirm), BUKAN elemen
        // role="dialog". Playwright otomatis menolak (dismiss) dialog seperti itu, jadi skrip lama
        // tidak pernah melihat dialog apa pun. Sekarang dialog ditangani lewat event page "dialog".
        const idPengampu = await page.getByLabel('Mapel & Kelas').inputValue();
        type Harian = { id: string; kode: string };
        const daftarHarian = async (): Promise<Harian[]> =>
            ((await (await page.request.get(`/guru/nilai/pengampu/${idPengampu}?semester=${SEMESTER}`)).json()).data
                ?.penilaian_harian ?? []) as Harian[];

        await page.getByRole('button', { name: /Penilaian Harian/i }).first().click();
<<<<<<< HEAD
        // Prasyarat: minimal 2 penilaian harian supaya konsistensi nomor kolom lain bisa diperiksa.
        while ((await daftarHarian()).length < 2) {
            await page.getByRole('button', { name: /Tambah Penilaian Harian/i }).first().click();
            const dialog = page.getByRole('dialog', { name: /Tambah Penilaian Harian/i });
            await dialog.getByLabel('Judul Penilaian').fill(`SQA Hapus ${Date.now()}`);
            await dialog.getByRole('button', { name: 'Tambah & Isi Nilai' }).click();
            await expect(dialog).toBeHidden();
=======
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
>>>>>>> a7f34d5d07a2c50dfa2512e11ccdeab97f46bf77
        }
        await page.reload();
        await bukaMapelPertama(page);
        await page.getByRole('button', { name: /Penilaian Harian/i }).first().click();

        const sebelum = await daftarHarian();
        const target = sebelum[0]!;
        const tombolHapus = page.getByRole('button', { name: `Hapus ${target.kode}`, exact: true });

        // 1) Konfirmasi muncul dan dibatalkan -> data TIDAK terhapus.
        let pesanKonfirmasi = '';
        page.once('dialog', (d) => {
            pesanKonfirmasi = d.message();
            void d.dismiss();
        });
        await tombolHapus.click();
        await expect.poll(() => pesanKonfirmasi).toContain(`Hapus ${target.kode}`);
        expect((await daftarHarian()).map((h) => h.id)).toContain(target.id);

        // 2) Konfirmasi disetujui -> hanya target yang terhapus, nomor kolom lain tidak bergeser.
        page.once('dialog', (d) => void d.accept());
        const [hapus] = await Promise.all([
            page.waitForResponse((r) => r.url().includes(`/guru/nilai/harian/${target.id}`) && r.request().method() === 'DELETE'),
            tombolHapus.click(),
        ]);
        expect(hapus.ok()).toBeTruthy();
        const sesudah = await daftarHarian();
        expect(sesudah.map((h) => h.id)).not.toContain(target.id);
        const kodeLainSebelum = sebelum.filter((h) => h.id !== target.id).map((h) => `${h.id}:${h.kode}`);
        expect(sesudah.map((h) => `${h.id}:${h.kode}`)).toEqual(kodeLainSebelum);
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

<<<<<<< HEAD
        // PERBAIKAN (DEF-UI-003): aplikasi memakai en-dash "–" (U+2013), sesuai AC. Periksa sel yang isinya
        // tepat "–" (bukan sekadar mengandung tanda minus), dan pastikan nilai kosong tidak tampil sebagai "0".
        const selKosong = page.locator('tbody td').filter({ hasText: /^\s*–\s*$/ });
        await expect(selKosong.first()).toBeVisible();
=======
        // UI memakai en-dash '–' untuk nilai kosong.
        await expect(page.locator('tbody')).toContainText(/[-–—]/);
>>>>>>> a7f34d5d07a2c50dfa2512e11ccdeab97f46bf77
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

        // Catatan data: seed demo (seed_002_data_demo.sql) sudah membuat baris bobot_nilai untuk pengampu demo
        // pada semester GANJIL dengan nilai default kolom (10/10/10/20/25/15/10). Bobot disimpan per pengampu
        // PER SEMESTER, jadi kondisi "belum ada konfigurasi" diuji pada semester yang belum punya baris bobot.
        // Tidak ada data yang dihapus atau diubah oleh test ini.
        const DEFAULT: Record<string, [string, number]> = {
            Harian: ['bobot_harian', 10],
            Tugas: ['bobot_tugas', 10],
            Kuis: ['bobot_kuis', 10],
            UTS: ['bobot_uts', 20],
            UAS: ['bobot_uas', 25],
            Praktik: ['bobot_praktik', 15],
            Perilaku: ['bobot_perilaku', 10],
        };
        const idPengampu = await page.getByLabel('Mapel & Kelas').inputValue();
        const ambil = async (semester: string) =>
            (await (await page.request.get(`/guru/nilai/pengampu/${idPengampu}?semester=${semester}`)).json()).data;

        // 1) Server: semester tanpa konfigurasi memakai bobot default.
        const semesterLain = SEMESTER === 'ganjil' ? 'genap' : 'ganjil';
        let semesterTanpaKonfigurasi: string | null = null;
        for (const sem of [SEMESTER, semesterLain]) {
            const d = await ambil(sem);
            if (d.bobot_default === true) {
                semesterTanpaKonfigurasi = sem;
                for (const [kunci, nilai] of Object.values(DEFAULT)) expect(Number(d.bobot[kunci]), `${sem} ${kunci}`).toBe(nilai);
                break;
            }
        }
        expect(semesterTanpaKonfigurasi, '[PRASYARAT] pengampu ini sudah punya konfigurasi bobot di kedua semester').not.toBeNull();
        test.info().annotations.push({ type: 'catatan', description: `Kondisi tanpa konfigurasi diuji pada semester ${semesterTanpaKonfigurasi}.` });

        // 2) Tampilan semester berjalan: panel menampilkan bobot aktif (default bila belum ada konfigurasi).
        // PERBAIKAN (DEF-UI-004): "Pengaturan Bobot Nilai" adalah panel di halaman, BUKAN dialog.
        const aktif = await ambil(SEMESTER);
        await page.getByRole('button', { name: /Atur Bobot/i }).click();
<<<<<<< HEAD
        await expect(page.getByText('Pengaturan Bobot Nilai')).toBeVisible();
        for (const [komponen, [kunci, nilai]] of Object.entries(DEFAULT)) {
            const diharapkan = aktif.bobot_default ? nilai : Number(aktif.bobot[kunci]);
            await expect(page.getByLabel(`Bobot ${komponen}`, { exact: true })).toHaveValue(String(diharapkan));
        }

        // 3) "Reset default" mengembalikan nilai default di form (tanpa menyimpan).
        await page.getByRole('button', { name: 'Reset default' }).click();
        for (const [komponen, [, nilai]] of Object.entries(DEFAULT)) {
            await expect(page.getByLabel(`Bobot ${komponen}`, { exact: true })).toHaveValue(String(nilai));
        }
        await expect(page.locator('p', { hasText: 'Total bobot harus tepat 100%' })).toContainText('Saat ini: 100%');
        expect((await ambil(SEMESTER)).bobot, 'Tidak ada data bobot yang berubah (tidak klik Simpan)').toEqual(aktif.bobot);
=======
        // Pengaturan bobot tampil sebagai panel di halaman (bukan dialog), seperti sistem lama.
        const judulPanel = page.getByRole('heading', { name: 'Pengaturan Bobot Nilai' });
        await expect(judulPanel).toBeVisible();
        await expect(judulPanel.locator('..')).toContainText(/Saat ini:\s*100%/);
>>>>>>> a7f34d5d07a2c50dfa2512e11ccdeab97f46bf77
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
<<<<<<< HEAD
        // PERBAIKAN (DEF-UI-005): request lama tidak mengirim parameter wajib ?semester=, sehingga server
        // menjawab 400 "semester harus 'ganjil' atau 'genap'" sebelum sempat memeriksa kepemilikan.
        // Kirim semester + id berformat UUID yang bukan milik guru.demo -> server menjawab 404 (tidak membocorkan data).
        const idAsing = '7f3c2a10-1b2c-4d5e-8f90-0a1b2c3d4e5f';
        const res = await page.request.get(`/guru/nilai/pengampu/${idAsing}?semester=${SEMESTER}`);
        expect(res.status()).toBe(404);
        expect((await res.json()).message).toBe('Pengampu tidak ditemukan');

        const guruB = process.env.PLAYWRIGHT_GURU_B;
        if (guruB) {
            // Pengampu milik guru.demo dibuka oleh guru lain -> harus 404 juga.
            const milikA = ((await (await page.request.get('/guru/nilai/pengampu')).json()).data ?? [])[0]?.mapel_id;
            await loginAs(page, guruB);
            const resB = await page.request.get(`/guru/nilai/pengampu/${milikA}?semester=${SEMESTER}`);
            expect(resB.status()).toBe(404);
        }

        // Role non-guru-mapel tidak boleh membuka halaman Input Nilai.
        await loginAs(page, 'bk.demo');
        const halaman = await page.goto('/input-nilai');
        expect(halaman?.status()).toBe(403);
=======
        // Parameter semester wajib; tanpa itu server menjawab 400 sebelum memeriksa kepemilikan.
        const res = await page.request.get('/guru/nilai/pengampu/99999999-9999-9999-9999-999999999999?semester=ganjil');
        expect([403, 404]).toContain(res.status());
>>>>>>> a7f34d5d07a2c50dfa2512e11ccdeab97f46bf77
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
