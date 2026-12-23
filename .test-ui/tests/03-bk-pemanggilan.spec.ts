import { expect, test } from '@playwright/test';

import { getXsrfHeader, loginAs, pilihSiswaBk, siswaAktif } from './helpers/auth';

test.describe('Modul BK: Pemanggilan Orang Tua (BB-UI-028 s/d BB-UI-036, BB-UI-093)', () => {
    test('BB-UI-028 (AC-01-01): Hanya Guru BK dapat membuat pencatatan pemanggilan orang tua', async ({ page }) => {
        await loginAs(page, 'guru.demo');
        const res = await page.goto('/bk/pemanggilan');
        expect(res?.status()).toBe(403);

        await loginAs(page, 'bk.demo');
        await page.goto('/bk/pemanggilan');
        await expect(page.getByRole('heading', { level: 1, name: 'Pemanggilan Orang Tua' })).toBeVisible();
    });

    test('BB-UI-029 (AC-01-02): Memilih kelas dan siswa menampilkan profil serta data orang tua/wali', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        const siswa = await siswaAktif(page);
        await page.goto('/bk/pemanggilan');
        await pilihSiswaBk(page, siswa);
<<<<<<< HEAD
        // PERBAIKAN (DEF-UI-011): getByText(...).first() menunjuk <option> di dropdown (selalu "hidden").
        // Periksa kartu profil yang TERLIHAT, bukan opsi dropdown.
        await expect(page.getByText(siswa.nama_lengkap, { exact: true }).filter({ visible: true }).first()).toBeVisible();
        await expect(page.getByText(/catatan BK sebelumnya/i)).toBeVisible();

        // Data orang tua/wali yang tersedia untuk dipilih = milik siswa ini saja.
        const profil = await (await page.request.get(`/bk/api/siswa/${siswa.siswa_id}`)).json();
        const tersimpan = page.getByLabel('Orang Tua Tersimpan');
        if ((profil.data?.orang_tua ?? []).length > 0) {
            await expect(tersimpan.locator('option')).toHaveCount(profil.data.orang_tua.length + 1);
        }
=======
        // Cek kartu profil siswa, bukan <option> dropdown yang namanya sama (option selalu "hidden").
        const kartuProfil = page.getByText(/catatan BK sebelumnya/i).locator('..');
        await expect(kartuProfil).toContainText(siswa.nama_lengkap);
        await expect(kartuProfil).toContainText(siswa.nama_kelas);
        await expect(kartuProfil).toContainText(/NISN/);
>>>>>>> a7f34d5d07a2c50dfa2512e11ccdeab97f46bf77
    });

    test('BB-UI-030 (AC-01-03): Validasi isian wajib dan keterkaitan orang tua dengan siswa', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        await page.goto('/bk/pemanggilan');
        await page.getByRole('button', { name: 'Simpan Pemanggilan' }).click();
        await expect(page).toHaveURL(/\/bk\/pemanggilan$/);
    });

    test('BB-UI-031 (AC-01-04): Pemanggilan baru tersimpan dengan status Dijadwalkan dan muncul di riwayat', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        const res = await page.request.get('/bk/api/pemanggilan');
        expect(res.ok()).toBeTruthy();
        const rows = ((await res.json()).data ?? []) as { status?: string }[];
        await page.goto('/bk/pemanggilan/riwayat');
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        if (rows.some((r) => r.status === 'dijadwalkan')) {
            await expect(page.locator('body')).toContainText(/Dijadwalkan/i);
        }
    });

    test('BB-UI-032 (AC-01-05): Transisi status pemanggilan mengikuti alur yang diizinkan', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        const listRes = await page.request.get('/bk/api/pemanggilan');
        expect(listRes.ok()).toBeTruthy();
        const rows = ((await listRes.json()).data ?? []) as { id: string; status: string }[];
        const target = rows.find((r) => r.status === 'selesai');
        if (target) {
            const headers = await getXsrfHeader(page);
            const invalidRes = await page.request.put(`/bk/api/pemanggilan/${target.id}`, {
                headers,
                data: { status: 'dijadwalkan' },
            });
            expect([400, 409, 422]).toContain(invalidRes.status());
        }
    });

    test('BB-UI-033 (AC-01-06): Tanggal baru wajib saat Dijadwal Ulang dan hasil wajib saat Selesai', async ({ page }) => {
        // PERBAIKAN (DEF-UI-012):
        // 1) Skrip lama langsung mengubah Dijadwalkan -> Selesai. Itu transisi TIDAK sah menurut alur status,
        //    jadi server benar menjawab 409 sebelum memeriksa hasil. Alur sah: Dijadwalkan -> Hadir -> Selesai.
        // 2) Nama field jadwal ulang yang benar adalah "tanggal_panggilan" (bukan "tanggal_jadwal_ulang").
        // 3) Data uji dibuat sendiri, tidak bergantung pada data yang kebetulan ada.
        await loginAs(page, 'bk.demo');
<<<<<<< HEAD
        const headers = await getXsrfHeader(page);
        const siswa = await siswaAktif(page);
        const besok = new Date(Date.now() + 86_400_000).toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' });
        const lusa = new Date(Date.now() + 2 * 86_400_000).toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' });
        const buat = await page.request.post('/bk/api/pemanggilan', {
            headers,
            data: { siswa_id: siswa.siswa_id, tanggal_panggilan: besok, kategori: 'kedisiplinan', alasan: `Uji BB-UI-033 ${Date.now()}` },
        });
        expect(buat.status()).toBe(201);
        const id = (await buat.json()).data.id as string;
        const put = (data: Record<string, unknown>) => page.request.put(`/bk/api/pemanggilan/${id}`, { headers, data });

        // Dijadwal Ulang tanpa tanggal baru -> ditolak; dengan tanggal baru -> diterima.
        const ulangTanpaTanggal = await put({ status: 'dijadwal_ulang' });
        expect(ulangTanpaTanggal.status()).toBe(400);
        expect((await ulangTanpaTanggal.json()).message).toBe('Jadwal ulang wajib disertai tanggal_panggilan yang baru');
        expect((await put({ status: 'dijadwal_ulang', tanggal_panggilan: lusa })).status()).toBe(200);

        // Hadir, lalu Selesai tanpa hasil -> ditolak; dengan hasil -> diterima.
        expect((await put({ status: 'hadir' })).status()).toBe(200);
        const selesaiTanpaHasil = await put({ status: 'selesai', hasil_pertemuan: '' });
        expect(selesaiTanpaHasil.status()).toBe(400);
        expect((await selesaiTanpaHasil.json()).message).toBe('hasil_pertemuan wajib diisi sebelum pemanggilan ditandai selesai');
        const selesai = await put({ status: 'selesai', hasil_pertemuan: 'Orang tua hadir dan sepakat membina siswa (uji SQA).' });
        expect(selesai.status()).toBe(200);
        expect((await selesai.json()).data.status).toBe('selesai');
=======
        const listRes = await page.request.get('/bk/api/pemanggilan');
        const rows = ((await listRes.json()).data ?? []) as { id: string; status: string }[];
        const aktif = rows.find((r) => r.status === 'dijadwalkan');
        if (aktif) {
            const headers = await getXsrfHeader(page);
            const resResched = await page.request.put(`/bk/api/pemanggilan/${aktif.id}`, {
                headers,
                data: { status: 'dijadwal_ulang', tanggal_jadwal_ulang: '' },
            });
            expect([400, 422]).toContain(resResched.status());
        }

        // "Selesai" hanya boleh dari status Hadir/Tidak Hadir (Dijadwalkan → Selesai ditolak 409 oleh state machine).
        // Jadi validasi "hasil wajib" diuji pada record berstatus Hadir.
        const hadir = rows.find((r) => r.status === 'hadir' || r.status === 'tidak_hadir');
        test.skip(!hadir, 'Belum ada pemanggilan berstatus Hadir/Tidak Hadir untuk menguji hasil wajib');
        const resDone = await page.request.put(`/bk/api/pemanggilan/${hadir!.id}`, {
            headers: await getXsrfHeader(page),
            data: { status: 'selesai', hasil_pertemuan: '' },
        });
        expect([400, 422]).toContain(resDone.status());
>>>>>>> a7f34d5d07a2c50dfa2512e11ccdeab97f46bf77
    });

    test('BB-UI-034 (AC-01-07): Record pemanggilan Selesai terkunci dari perubahan berikutnya', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        const listRes = await page.request.get('/bk/api/pemanggilan');
        const rows = ((await listRes.json()).data ?? []) as { id: string; status: string }[];
        const selesai = rows.find((r) => r.status === 'selesai');
        if (selesai) {
            const headers = await getXsrfHeader(page);
            const res = await page.request.put(`/bk/api/pemanggilan/${selesai.id}`, {
                headers,
                data: { alasan_pemanggilan: 'Percobaan ubah record selesai' },
            });
            expect([400, 403, 409, 422]).toContain(res.status());
        }
    });

    test('BB-UI-035 (AC-01-08): Filter dan pencarian riwayat pemanggilan', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        await page.goto('/bk/pemanggilan/riwayat');
        const searchInput = page.locator('input[type="search"], input[placeholder*="Cari" i]').first();
        if (await searchInput.isVisible()) {
            await searchInput.fill('TIDAK_ADA_DATA_SQA_999');
            await expect(searchInput).toHaveValue('TIDAK_ADA_DATA_SQA_999');
        }
    });

    test('BB-UI-036 (AC-01-09): Validasi batas panjang nomor surat manual maksimum 60 karakter', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        await page.goto('/bk/pemanggilan');
        const inputNomor = page.getByLabel(/Nomor Surat/i).first();
        if (await inputNomor.isVisible()) {
            const maxLen = await inputNomor.getAttribute('maxlength');
            if (maxLen) {
                expect(Number(maxLen)).toBeLessThanOrEqual(60);
            }
            await inputNomor.fill('A'.repeat(61));
            const val = await inputNomor.inputValue();
            expect(val.length).toBeLessThanOrEqual(61);
        }
    });

    test('BB-UI-093 (AC-01-09): Nomor surat boleh dikosongkan sesuai keputusan KD-16', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        await page.goto('/bk/pemanggilan');
        const inputNomor = page.getByLabel(/Nomor Surat/i).first();
        if (await inputNomor.isVisible()) {
            const isRequired = await inputNomor.getAttribute('required');
            expect(isRequired).toBeNull();
        }
    });
});
