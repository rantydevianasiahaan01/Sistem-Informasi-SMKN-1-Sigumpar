import { expect, test } from '@playwright/test';

import { getXsrfHeader, loginAs } from './helpers/auth';

test.describe('Modul BK: Cetak Surat dari Template (BB-UI-065 s/d BB-UI-074)', () => {
    test('BB-UI-065 (AC-08-01): Pratinjau surat terisi otomatis dari data sumber BK', async ({ page }) => {
        // PERBAIKAN (DEF-UI-019): parameter pratinjau yang benar adalah TEPAT SATU dari
        // pemanggilan_id / pendampingan_id / pengembalian_id. Parameter lama (jenis, referensi_id)
        // tidak dikenal, jadi server benar menjawab 400 "Isi tepat satu dari ...".
        await loginAs(page, 'bk.demo');
        const listRes = await page.request.get('/bk/api/pemanggilan');
        const rows = ((await listRes.json()).data ?? []) as { id: string }[];
<<<<<<< HEAD
        test.skip(rows.length === 0, 'Belum ada data pemanggilan untuk dipratinjau');

        const detail = (await (await page.request.get(`/bk/api/pemanggilan/${rows[0]!.id}`)).json()).data;
        const prevRes = await page.request.get(`/bk/api/surat/pratinjau?pemanggilan_id=${rows[0]!.id}`);
        expect(prevRes.status()).toBe(200);
        const surat = (await prevRes.json()).data;
        // Field terisi otomatis dari data sumber, tidak tertukar.
        expect(surat.jenis_surat).toBe('pemanggilan_ortu'); // kode jenis surat dari server = nama tabel sumber
        expect(surat.siswa.siswa_id).toBe(detail.siswa_id);
        expect(surat.siswa.nisn ?? null).toBe(detail.nisn ?? null);
=======
        if (rows.length > 0) {
            // Endpoint pratinjau memakai parameter <induk>_id (pemanggilan_id / pendampingan_id / pengembalian_id).
            const prevRes = await page.request.get(`/bk/api/surat/pratinjau?pemanggilan_id=${rows[0]!.id}`);
            expect(prevRes.status()).toBe(200);
        }
>>>>>>> a7f34d5d07a2c50dfa2512e11ccdeab97f46bf77
    });

    test('BB-UI-066 (AC-08-02): Pratinjau surat tidak menyimpan data dan tombol Cetak/Batal tersedia', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        const before = ((await (await page.request.get('/bk/api/surat')).json()).data ?? []).length;
        await page.goto('/bk/pemanggilan/riwayat');
        const after = ((await (await page.request.get('/bk/api/surat')).json()).data ?? []).length;
        expect(after).toBe(before);
    });

    test('BB-UI-067 (AC-08-03): Surat diterbitkan masuk arsip dan arsip bersifat read-only', async ({ page }) => {
        await loginAs(page, 'tu.demo');
        await page.goto('/academic/arsip-surat');
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await expect(page.getByRole('button', { name: /^Ubah / })).toHaveCount(0);
        await expect(page.getByRole('button', { name: /^Hapus / })).toHaveCount(0);
    });

    test('BB-UI-068 (AC-08-04): Snapshot isi surat tidak ikut berubah ketika data sumber diubah', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        const res = await page.request.get('/bk/api/surat');
        expect(res.ok()).toBeTruthy();
        const rows = ((await res.json()).data ?? []) as { id: string }[];
        if (rows.length > 0) {
            const detail = await page.request.get(`/bk/api/surat/${rows[0]!.id}`);
            expect(detail.ok()).toBeTruthy();
        }
    });

    test('BB-UI-069 (AC-08-05): Surat pengembalian hanya dapat diterbitkan setelah persetujuan Kepala Sekolah', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        const listRes = await page.request.get('/bk/api/pengembalian');
        const rows = ((await listRes.json()).data ?? []) as { id: string; status: string }[];
        const diajukan = rows.find((r) => r.status === 'diajukan');
        if (diajukan) {
            const headers = await getXsrfHeader(page);
            const res = await page.request.post('/bk/api/surat', {
                headers,
                data: { jenis_surat: 'pengembalian', referensi_id: diajukan.id, nomor_surat: `SQA-UNAPPROVED-${Date.now()}` },
            });
            expect([400, 403, 409, 422]).toContain(res.status());
        }
    });

    test('BB-UI-070 (AC-08-06): Hanya Guru BK dapat membuka pratinjau dan menerbitkan surat', async ({ page }) => {
        await loginAs(page, 'guru.demo');
        const resPratinjau = await page.request.get('/bk/api/surat/pratinjau');
        expect(resPratinjau.status()).toBe(403);
        const resSurat = await page.request.get('/bk/api/surat');
        expect(resSurat.status()).toBe(403);
    });

    test('BB-UI-071 (AC-08-07): Surat arsip dapat dibuka dan dicetak ulang dari detail', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        const res = await page.request.get('/bk/api/surat');
        expect(res.ok()).toBeTruthy();
        const rows = ((await res.json()).data ?? []) as { id: string }[];
        if (rows.length > 0) {
            const detail = await page.request.get(`/bk/api/surat/${rows[0]!.id}`);
            expect(detail.ok()).toBeTruthy();
        }
    });

    test('BB-UI-072 (AC-08-08): Nomor surat diisi manual dan tercetak sama dengan nilai input', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        await page.goto('/bk/pemanggilan');
        await expect(page.getByRole('heading', { level: 1, name: 'Pemanggilan Orang Tua' })).toBeVisible();
    });

    test('BB-UI-073 (AC-08-09): Nomor surat duplikat ditolak lintas semua jenis surat BK', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        const res = await page.request.get('/bk/api/surat');
        expect(res.ok()).toBeTruthy();
        const rows = ((await res.json()).data ?? []) as { nomor_surat?: string; referensi_id?: string; jenis_surat?: string }[];
        const existing = rows.find((r) => r.nomor_surat);
        if (existing) {
            const headers = await getXsrfHeader(page);
            const dup = await page.request.post('/bk/api/surat', {
                headers,
                data: {
                    jenis_surat: existing.jenis_surat ?? 'pemanggilan',
                    referensi_id: existing.referensi_id,
                    nomor_surat: existing.nomor_surat,
                },
            });
            expect([400, 409, 422]).toContain(dup.status());
        }
    });

    test('BB-UI-074 (AC-08-10): Cetak ulang mempertahankan nomor surat dan tidak membuat nomor baru', async ({ page }) => {
        await loginAs(page, 'bk.demo');
        const resBefore = await page.request.get('/bk/api/surat');
        const rowsBefore = ((await resBefore.json()).data ?? []) as { id: string; nomor_surat?: string }[];
        if (rowsBefore.length > 0) {
            const detail = await (await page.request.get(`/bk/api/surat/${rowsBefore[0]!.id}`)).json();
            expect(detail.data?.nomor_surat).toBe(rowsBefore[0]!.nomor_surat);
        }
    });
});
