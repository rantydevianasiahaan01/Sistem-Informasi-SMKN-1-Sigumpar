/**
 * PENGAMAN DATA: test API membuat dan mengubah data (nilai, bobot, pemanggilan, pengembalian, surat, PKL).
 * Sebelum test apa pun dijalankan, pastikan aplikasi terhubung ke DATABASE DEMO (sedikit siswa),
 * bukan salinan data sekolah. Bila jumlah siswa aktif melebihi batas, SELURUH test dihentikan.
 */
import { masuk } from './api';

const BATAS_SISWA_DEMO = Number(process.env.PLAYWRIGHT_BATAS_SISWA_DEMO ?? 20);

export default async function globalSetup(): Promise<void> {
    const bk = await masuk('bk.demo');
    try {
        const res = await bk.ctx.get('/bk/api/siswa', { params: { batas: 200 }, headers: { Accept: 'application/json' } });
        if (res.status() !== 200) {
            throw new Error(`[PENGAMAN] Tidak bisa memeriksa database (GET /bk/api/siswa -> HTTP ${res.status()}).`);
        }
        const jumlah = ((await res.json()).data ?? []).length as number;
        if (jumlah > BATAS_SISWA_DEMO) {
            throw new Error(
                `[PENGAMAN] Ada ${jumlah} siswa aktif (batas demo ${BATAS_SISWA_DEMO}). ` +
                    'Aplikasi kemungkinan terhubung ke database data sekolah, bukan database demo. Test API DIHENTIKAN.',
            );
        }
        console.log(`[PENGAMAN] OK: ${jumlah} siswa aktif, database dianggap database demo.`);
    } finally {
        await bk.tutup();
    }
}
