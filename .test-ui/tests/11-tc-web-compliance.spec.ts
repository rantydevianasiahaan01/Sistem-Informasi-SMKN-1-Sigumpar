import { expect, type Page, test } from '@playwright/test';

import { loginAs, logout } from './helpers/auth';

interface SiswaBk {
    siswa_id: string;
    nama_lengkap: string;
    nama_kelas: string;
}

/** Siswa aktif dari API BK (sesi peramban yang sama dengan halaman). */
async function siswaAktif(page: Page): Promise<SiswaBk> {
    const res = await page.request.get('/bk/api/siswa?batas=200');
    const daftar = (await res.json()).data as SiswaBk[];
    expect(daftar.length).toBeGreaterThan(0);
    return daftar[0]!;
}

async function siswaTanpaPengajuanAktif(page: Page): Promise<SiswaBk> {
    const daftar = ((await (await page.request.get('/bk/api/siswa?batas=200')).json()).data as SiswaBk[]);
    for (const s of daftar) {
        const profil = await (await page.request.get(`/bk/api/siswa/${s.siswa_id}`)).json();
        const aktif = (profil.data.pengembalian as { status: string }[]).some((p) => ['diajukan', 'disetujui'].includes(p.status));
        if (!aktif) return s;
    }
    throw new Error('Tidak ada siswa tanpa pengajuan pengembalian aktif');
}

/** Pilih kelas lalu siswa di bagian "Data Siswa" form BK, tunggu profilnya termuat. */
async function pilihSiswaBk(page: Page, siswa: SiswaBk): Promise<void> {
    await page.getByLabel(/^Kelas/).selectOption({ label: siswa.nama_kelas });
    await page.getByLabel(/^Siswa/).selectOption(siswa.siswa_id);
    await expect(page.getByText(/catatan BK sebelumnya/)).toBeVisible();
}

async function ajukanPengembalian(page: Page, siswa: SiswaBk, alasan: string): Promise<void> {
    await page.goto('/bk/pengembalian');
    await expect(page.getByRole('heading', { level: 1, name: 'Pengembalian Siswa ke Orang Tua' })).toBeVisible();
    await pilihSiswaBk(page, siswa);
    await page.getByLabel(/Tanggal Pengajuan/).fill('2026-12-14');
    await page.getByLabel(/Jenis Pengembalian/).selectOption('sementara');
    await page.getByLabel(/^Mulai/).fill('2026-12-15');
    await page.getByLabel(/^Sampai/).fill('2026-12-20');
    await page.getByLabel(/Alasan Pengembalian/).fill(alasan);
    const [res] = await Promise.all([
        page.waitForResponse((r) => r.url().endsWith('/bk/api/pengembalian') && r.request().method() === 'POST'),
        page.getByRole('button', { name: 'Ajukan ke Kepala Sekolah' }).click(),
    ]);
    expect(res.status()).toBe(201);
    await page.waitForURL(/\/bk\/pengembalian\/riwayat/);
}

test.describe('TS-11: Kepatuhan TC_Web (testing-plans.xlsx)', () => {
    test('TC-05-19a: Rekap nilai Wali Kelas menampilkan kolom Harian, Perilaku, dan nilai akhir', async ({ page }) => {
        await loginAs(page, 'walikelas.demo');
        await page.goto('/wali/rekap-nilai');
        await expect(page.getByRole('heading', { level: 1, name: /Rekap Nilai/i })).toBeVisible();
        await expect(page.getByRole('columnheader', { name: 'Harian', exact: true })).toBeVisible();
        await expect(page.getByRole('columnheader', { name: 'Perilaku', exact: true })).toBeVisible();
        await expect(page.getByRole('columnheader', { name: 'Akhir', exact: true })).toBeVisible();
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
        await page.getByLabel(/Alasan Pemanggilan/).fill(`Uji E2E orang tua ${Date.now()}`);

        const [simpanOrtu, simpanPanggilan] = await Promise.all([
            page.waitForResponse((r) => r.url().includes('/orang-tua') && r.request().method() === 'POST'),
            page.waitForResponse((r) => r.url().endsWith('/bk/api/pemanggilan') && r.request().method() === 'POST'),
            page.getByRole('button', { name: 'Simpan Pemanggilan' }).click(),
        ]);
        expect(simpanOrtu.status()).toBe(201);
        expect(simpanPanggilan.status()).toBe(201);

        // Setelah tersimpan, form beralih ke mode ubah dan dropdown hanya berisi orang tua siswa ini.
        await page.waitForURL(/\/bk\/pemanggilan\?id=/);
        await expect(page.getByLabel('Orang Tua Tersimpan')).toContainText(namaOrtu);
        const profil = await (await page.request.get(`/bk/api/siswa/${siswa.siswa_id}`)).json();
        await expect(page.getByLabel('Orang Tua Tersimpan').locator('option')).toHaveCount(profil.data.orang_tua.length + 1);
    });

    test('TC-09-03a, TC-09-04a, TC-09-05a, TC-09-09a: Alur Pengajuan Pengembalian BK hingga Persetujuan/Penolakan Kepsek', async ({ page }) => {
        test.setTimeout(90_000);
        const ts = Date.now();
        const alasanTolak = `Bukti belum lengkap ${ts}`;
        const alasanSetuju = `Pembinaan lanjutan ${ts}`;

        // Kepala sekolah meninjau pengajuan di halaman Tinjau lalu memutuskan.
        const putuskan = async (alasan: string, tombol: 'Tolak Pengajuan' | 'Setujui Pengembalian', catatan: string) => {
            await page.goto('/kepsek/persetujuan-pengembalian');
            await expect(page.getByRole('heading', { name: 'Persetujuan Pengembalian Siswa' })).toBeVisible();
            await page.locator('tr', { hasText: alasan }).getByRole('button', { name: 'Tinjau' }).click();
            await expect(page.getByRole('heading', { name: 'Tinjau Pengajuan Pengembalian Siswa' })).toBeVisible();
            await expect(page.getByText(alasan)).toBeVisible();
            await page.getByRole('button', { name: tombol }).click();
            const dialog = page.getByRole('dialog');
            await dialog.getByRole('textbox').fill(catatan);
            const [res] = await Promise.all([
                page.waitForResponse((r) => r.url().includes('/bk/api/pengembalian/') && r.url().endsWith('/keputusan')),
                dialog.getByRole('button', { name: tombol === 'Tolak Pengajuan' ? 'Tolak Pengajuan' : 'Ya, Setujui' }).click(),
            ]);
            expect(res.status()).toBe(200);
            await page.waitForURL(/\/kepsek\/persetujuan-pengembalian$/);
            await page.getByLabel('Status').selectOption('');
            await page.getByLabel('Dari tanggal').fill('');
        };

        // Guru BK mengajukan untuk siswa yang tidak punya pengajuan aktif.
        await loginAs(page, 'bk.demo');
        const siswa = await siswaTanpaPengajuanAktif(page);
        await ajukanPengembalian(page, siswa, alasanTolak);

        await logout(page);
        await loginAs(page, 'kepsek.demo');
        await putuskan(alasanTolak, 'Tolak Pengajuan', 'Lengkapi bukti pelanggaran');
        await expect(page.locator('tr', { hasText: alasanTolak })).toContainText(/ditolak/i);

        await logout(page);
        await loginAs(page, 'bk.demo');
        await ajukanPengembalian(page, siswa, alasanSetuju);

        await logout(page);
        await loginAs(page, 'kepsek.demo');
        await putuskan(alasanSetuju, 'Setujui Pengembalian', 'Orang tua melapor tiap minggu');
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
