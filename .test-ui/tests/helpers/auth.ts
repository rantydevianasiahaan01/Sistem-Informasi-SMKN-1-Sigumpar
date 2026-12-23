import { expect, type Page } from '@playwright/test';

export const DEMO_PASSWORD = process.env.PLAYWRIGHT_DEMO_PASSWORD ?? 'Sigumpar#2026';

export interface SiswaBk {
    siswa_id: string;
    nama_lengkap: string;
    nama_kelas: string;
}

/** Semester berjalan, sama dengan aturan aplikasi (Juli–Desember = ganjil). */
export const SEMESTER = new Date().getMonth() >= 6 ? 'ganjil' : 'genap';

/**
 * Login sebagai akun tertentu.
 * PERBAIKAN (DEF-UI-006/007/008/010/013/015/018): cookie sesi lama dihapus dulu.
 * Tanpa ini, akun sebelumnya masih login sehingga /login langsung dialihkan ke "/"
 * dan kolom Username tidak pernah muncul (timeout). Menghapus cookie juga membuang
 * "url.intended" dari request guest sebelumnya, sehingga setelah login aplikasi
 * benar-benar diarahkan ke "/" (DEF-UI-007).
 */
export async function loginAs(page: Page, username: string, password = DEMO_PASSWORD): Promise<void> {
<<<<<<< HEAD
=======
    // Mulai dari sesi bersih: pengguna yang masih login dialihkan dari /login ke dashboard
    // (field Username tidak pernah muncul), dan URL "intended" dari request sebelumnya
    // membuat redirect setelah login tidak ke "/".
>>>>>>> a7f34d5d07a2c50dfa2512e11ccdeab97f46bf77
    await page.context().clearCookies();
    await page.goto('/login');
    await page.getByLabel('Username').fill(username);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Masuk' }).click();
    await page.waitForURL((url) => url.pathname === '/');
    await expect(page.locator('#smk-sidebar')).toBeVisible();
}

export async function logout(page: Page): Promise<void> {
    await page.getByRole('button', { name: 'Logout' }).click();
    await page.waitForURL((url) => url.pathname === '/login');
}

<<<<<<< HEAD
/**
 * Membuka grup sidebar (mis. "Manajemen BK", "Kepala Sekolah") lalu mengembalikan isi teks sidebar.
 * PERBAIKAN (DEF-UI-009/017): submenu hanya dirender saat grupnya terbuka, jadi grup harus dibuka
 * dulu sebelum memeriksa teks menu. Tanpa argumen, SEMUA grup dibuka; ini penting untuk
 * pemeriksaan negatif (not.toContainText) supaya tidak lulus palsu karena menu tersembunyi di grup tertutup.
 */
export async function bukaGrupSidebar(page: Page, judulGrup?: RegExp | string): Promise<string> {
    const sidebar = page.locator('#smk-sidebar');
    await expect(sidebar).toBeVisible();
    for (let putaran = 0; putaran < 3; putaran++) {
        const tombol = sidebar.locator('.smk-nav-group button').filter({ hasText: judulGrup ?? /.+/ });
        const n = await tombol.count();
        let dibuka = 0;
        for (let i = 0; i < n; i++) {
            const t = tombol.nth(i);
            // Grup utama: smk-nav-parent--open, sub-grup: smk-nav-subparent--open
            if (!((await t.getAttribute('class')) ?? '').includes('--open')) {
                await t.click();
                dibuka++;
            }
        }
        if (dibuka === 0) break; // sub-grup (mis. Vokasi > PKL) ikut terbuka di putaran berikutnya
    }
    return sidebar.innerText();
=======
/** Buka grup menu sidebar (mis. 'BK', 'Kepala Sekolah'); submenu tidak dirender saat grup tertutup. */
export async function bukaGrupMenu(page: Page, judul: string, submenu: RegExp): Promise<void> {
    const sidebar = page.locator('#smk-sidebar');
    if (!(await sidebar.getByText(submenu).first().isVisible())) {
        await sidebar.getByRole('button', { name: judul, exact: true }).click();
    }
    await expect(sidebar.getByText(submenu).first()).toBeVisible();
>>>>>>> a7f34d5d07a2c50dfa2512e11ccdeab97f46bf77
}

export async function getXsrfHeader(page: Page): Promise<Record<string, string>> {
    const cookies = await page.context().cookies();
    const xsrf = cookies.find((c) => c.name === 'XSRF-TOKEN');
    return xsrf ? { 'X-XSRF-TOKEN': decodeURIComponent(xsrf.value), Accept: 'application/json' } : { Accept: 'application/json' };
}

export async function bukaMapelPertama(page: Page): Promise<boolean> {
    await page.goto('/input-nilai');
    await expect(page.getByRole('heading', { level: 1, name: /Input & Kelola Nilai/i })).toBeVisible();
    const pilihan = page.getByLabel('Mapel & Kelas');
    const opsi = pilihan.locator('option:not([value=""])');
    if ((await opsi.count()) === 0) {
        return false;
    }
    await pilihan.selectOption((await opsi.first().getAttribute('value'))!);
    await page.getByRole('button', { name: 'CARI', exact: true }).click();
    await expect(page.getByRole('button', { name: /Penilaian Harian/i }).first()).toBeVisible();
    return true;
}

export async function siswaAktif(page: Page): Promise<SiswaBk> {
    const res = await page.request.get('/bk/api/siswa?batas=200');
    expect(res.ok()).toBeTruthy();
    const daftar = (await res.json()).data as SiswaBk[];
    expect(daftar.length).toBeGreaterThan(0);
    return daftar[0]!;
}

export async function siswaTanpaPengajuanAktif(page: Page): Promise<SiswaBk> {
    const res = await page.request.get('/bk/api/siswa?batas=200');
    expect(res.ok()).toBeTruthy();
    const daftar = (await res.json()).data as SiswaBk[];
    for (const s of daftar) {
        const profil = await (await page.request.get(`/bk/api/siswa/${s.siswa_id}`)).json();
        const aktif = ((profil.data?.pengembalian ?? []) as { status: string }[]).some((p) =>
            ['diajukan', 'disetujui'].includes(p.status),
        );
        if (!aktif) return s;
    }
    throw new Error('Tidak ada siswa tanpa pengajuan pengembalian aktif');
}

export async function pilihSiswaBk(page: Page, siswa: SiswaBk): Promise<void> {
    await page.getByLabel(/^Kelas/).selectOption({ label: siswa.nama_kelas });
    await page.getByLabel(/^Siswa/).selectOption(siswa.siswa_id);
    await expect(page.getByText(/catatan BK sebelumnya/i)).toBeVisible();
}

export async function ajukanPengembalian(
    page: Page,
    siswa: SiswaBk,
    alasan: string,
    jenis: 'sementara' | 'permanen' = 'sementara',
): Promise<string | null> {
    await page.goto('/bk/pengembalian');
    await expect(page.getByRole('heading', { level: 1, name: /Pengembalian Siswa/i })).toBeVisible();
    await pilihSiswaBk(page, siswa);
    await page.getByLabel(/Tanggal Pengajuan/i).fill('2026-12-14');
    await page.getByLabel(/Jenis Pengembalian/i).selectOption(jenis);
    if (jenis === 'sementara') {
        await page.getByLabel(/^Mulai/i).fill('2026-12-15');
        await page.getByLabel(/^Sampai/i).fill('2026-12-20');
    }
    await page.getByLabel(/Alasan Pengembalian/i).fill(alasan);
    const [res] = await Promise.all([
        page.waitForResponse((r) => r.url().endsWith('/bk/api/pengembalian') && r.request().method() === 'POST'),
        page.getByRole('button', { name: 'Ajukan ke Kepala Sekolah' }).click(),
    ]);
    expect(res.status()).toBe(201);
    const body = await res.json().catch(() => ({}));
    await page.waitForURL(/\/bk\/pengembalian\/riwayat/);
    return body?.data?.id ?? null;
}
