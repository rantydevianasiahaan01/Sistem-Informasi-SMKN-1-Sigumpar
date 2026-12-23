import { expect, test } from '@playwright/test';

import { ajukanBebas, bersihkanPengembalian, daftarSiswaBk, masuk, putuskan } from './helpers/api';

/**
 * BB-API-045 (AC-09-08) – dijalankan PALING AKHIR dan HANYA bila PLAYWRIGHT_IZINKAN_DATA_PERMANEN=ya.
 * Persetujuan pengembalian PERMANEN mengeluarkan satu siswa dari daftar aktif secara permanen
 * (tidak bisa dibatalkan lewat aplikasi). Jalankan hanya di database DEMO.
 */
test('BB-API-045 (AC-09-08): Keputusan membedakan efek pengembalian Permanen dan Sementara', async () => {
    test.skip(
        (process.env.PLAYWRIGHT_IZINKAN_DATA_PERMANEN ?? '').toLowerCase() !== 'ya',
        'Membuat data permanen: isi PLAYWRIGHT_IZINKAN_DATA_PERMANEN=ya (HANYA di database demo).',
    );
    const bk = await masuk('bk.demo');
    const kepsek = await masuk('kepsek.demo');
    try {
        test.skip((await daftarSiswaBk(bk)).length < 2, 'Prasyarat belum terpenuhi: butuh minimal 2 siswa aktif');
        const aktif = async (siswaId: string) => (await daftarSiswaBk(bk)).some((s) => s.siswa_id === siswaId);

        // Sementara: status siswa TIDAK berubah.
        const sementara = await ajukanBebas(bk, 'sementara');
        try {
            expect((await putuskan(kepsek, sementara.id, 'disetujui', 'Disetujui sementara (uji SQA)')).status).toBe(200);
            expect(await aktif(sementara.siswa.siswa_id), 'Sementara: siswa tetap aktif').toBe(true);
        } finally {
            await bersihkanPengembalian(bk, kepsek, sementara.id);
        }

        // Permanen: siswa menjadi Dikembalikan (keluar dari daftar aktif), riwayat tetap bisa dibuka.
        const permanen = await ajukanBebas(bk, 'permanen', [sementara.siswa.siswa_id]);
        expect((await putuskan(kepsek, permanen.id, 'disetujui', 'Disetujui permanen (uji SQA)')).status).toBe(200);
        expect(await aktif(permanen.siswa.siswa_id), 'Permanen: siswa keluar dari daftar aktif').toBe(false);
        const profil = await bk.get(`/bk/api/siswa/${permanen.siswa.siswa_id}`);
        expect(profil.status, 'Riwayat BK siswa tetap dapat dibuka').toBe(200);
        expect((profil.json.data.pengembalian as any[]).map((p) => p.id)).toContain(permanen.id);
    } finally {
        await bk.tutup();
        await kepsek.tutup();
    }
});
