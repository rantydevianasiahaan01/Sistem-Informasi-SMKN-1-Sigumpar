import { expect, test } from '@playwright/test';

import {
    ajukanBebas,
    akunOpsional,
    bersihkanPengembalian,
    daftarSiswaBk,
    masuk,
    payloadPengembalian,
    putuskan,
    type Klien,
} from './helpers/api';

/**
 * Modul BK: Pengembalian Siswa & Persetujuan Kepala Sekolah – BB-API-033 s/d BB-API-044.
 * Setiap pengajuan uji dibersihkan di akhir test (diajukan -> ditolak, disetujui -> selesai),
 * supaya siswa demo bisa dipakai lagi. Pengembalian PERMANEN yang DISETUJUI ada di file 99 (dijaga env).
 */

let bk: Klien;
let kepsek: Klien;
const dibuat: string[] = [];

test.beforeAll(async () => {
    bk = await masuk('bk.demo');
    kepsek = await masuk('kepsek.demo');
});
test.afterEach(async () => {
    while (dibuat.length) await bersihkanPengembalian(bk, kepsek, dibuat.pop()!);
});
test.afterAll(async () => {
    await bk?.tutup();
    await kepsek?.tutup();
});

async function ajukan(jenis: 'sementara' | 'permanen' = 'sementara', kecuali: string[] = []) {
    const aj = await ajukanBebas(bk, jenis, kecuali);
    dibuat.push(aj.id);
    return aj;
}
const statusDari = async (id: string) => (await bk.get(`/bk/api/pengembalian/${id}`)).json.data.status as string;

test('BB-API-033 (AC-03-02): POST pengembalian menguji cabang Sementara dan Permanen', async () => {
    const siswa = (await daftarSiswaBk(bk))[0]!;
    const dasar = payloadPengembalian(siswa.siswa_id, 'sementara');

    const kasus: [string, Record<string, unknown>, string][] = [
        ['tanpa siswa', { ...dasar, siswa_id: '' }, 'siswa_id'],
        ['tanpa jenis', { ...dasar, jenis: '' }, 'jenis'],
        ['tanpa alasan', { ...dasar, alasan: '' }, 'alasan'],
        ['sementara tanpa tanggal_sampai', { ...dasar, tanggal_sampai: null }, 'Pengembalian sementara wajib mengisi tanggal_mulai dan tanggal_sampai'],
        ['sementara tanpa tanggal_mulai', { ...dasar, tanggal_mulai: null }, 'Pengembalian sementara wajib mengisi tanggal_mulai dan tanggal_sampai'],
    ];
    for (const [label, body, pesan] of kasus) {
        const r = await bk.post('/bk/api/pengembalian', body);
        expect(r.status, label).toBe(400);
        expect(String(r.json?.message), label).toContain(pesan);
    }

    // Permanen boleh tanpa tanggal_sampai.
    const permanen = await ajukan('permanen');
    expect(permanen.hasil.status).toBe(201);
    expect(permanen.hasil.json.data.tanggal_sampai ?? null).toBeNull();

    // Sementara lengkap diterima (siswa lain).
    const sementara = await ajukan('sementara', [permanen.siswa.siswa_id]);
    expect(sementara.hasil.status).toBe(201);
    expect(sementara.hasil.json.data.tanggal_sampai).toBeTruthy();
});

test('BB-API-034 (AC-03-03): POST pengembalian membuat status Diajukan', async () => {
    const aj = await ajukan();
    expect(aj.hasil.status).toBe(201);
    expect(aj.hasil.json.message).toBe('Pengembalian siswa diajukan, menunggu keputusan kepala sekolah');
    expect(await statusDari(aj.id)).toBe('diajukan');
});

test('BB-API-035 (AC-03-04): Pengajuan kedua untuk siswa berstatus aktif ditolak 409', async () => {
    const a = await ajukan(); // siswa A: Diajukan
    const b = await ajukan('sementara', [a.siswa.siswa_id]); // siswa B: akan Disetujui
    expect((await putuskan(kepsek, b.id, 'disetujui', 'Disetujui (uji SQA)')).status).toBe(200);

    for (const [label, s, status] of [
        ['A (diajukan)', a.siswa, 'diajukan'],
        ['B (disetujui)', b.siswa, 'disetujui'],
    ] as const) {
        const r = await bk.post('/bk/api/pengembalian', payloadPengembalian(s.siswa_id, 'sementara'));
        expect(r.status, label).toBe(409);
        expect(r.json?.message).toBe(`Siswa ini masih punya pengembalian berstatus ${status}`);
    }
    // Siswa C tanpa pengajuan aktif tetap bisa diajukan.
    const c = await ajukan('sementara', [a.siswa.siswa_id, b.siswa.siswa_id]);
    expect(c.hasil.status).toBe(201);
});

test('BB-API-036 (AC-03-05): PUT pengembalian hanya diizinkan untuk status Diajukan', async () => {
    const diajukan = await ajukan();
    const ubah = await bk.put(`/bk/api/pengembalian/${diajukan.id}`, { alasan: 'Alasan diperbarui (uji SQA)' });
    expect(ubah.status).toBe(200);
    expect(ubah.json.data.alasan).toBe('Alasan diperbarui (uji SQA)');

    // Disetujui -> tidak bisa diubah.
    expect((await putuskan(kepsek, diajukan.id, 'disetujui', 'Disetujui (uji SQA)')).status).toBe(200);
    const ubahDisetujui = await bk.put(`/bk/api/pengembalian/${diajukan.id}`, { alasan: 'Tidak boleh' });
    expect(ubahDisetujui.status).toBe(409);
    expect(ubahDisetujui.json?.message).toBe('Pengajuan yang sudah disetujui tidak dapat diubah');

    // Ditolak -> tidak bisa diubah.
    const kedua = await ajukan('sementara', [diajukan.siswa.siswa_id]);
    expect((await putuskan(kepsek, kedua.id, 'ditolak', 'Ditolak (uji SQA)')).status).toBe(200);
    const ubahDitolak = await bk.put(`/bk/api/pengembalian/${kedua.id}`, { alasan: 'Tidak boleh' });
    expect(ubahDitolak.status).toBe(409);
    expect(ubahDitolak.json?.message).toBe('Pengajuan yang sudah ditolak tidak dapat diubah');
    expect((await bk.get(`/bk/api/pengembalian/${kedua.id}`)).json.data.alasan, 'Data final tidak berubah').not.toBe('Tidak boleh');
});

test('BB-API-037 (AC-03-07): GET riwayat pengembalian mendukung filter dan jumlah per status', async () => {
    const semua = await bk.get('/bk/api/pengembalian', { batas: 200 });
    expect(semua.status).toBe(200);
    const ringkasan = semua.json.ringkasan as Record<string, number>;
    for (const st of ['diajukan', 'disetujui', 'ditolak', 'selesai']) {
        expect(ringkasan, `ringkasan memuat ${st}`).toHaveProperty(st);
    }
    expect(ringkasan.total).toBe(ringkasan.diajukan! + ringkasan.disetujui! + ringkasan.ditolak! + ringkasan.selesai!);

    for (const st of ['diajukan', 'disetujui', 'ditolak', 'selesai']) {
        const r = await bk.get('/bk/api/pengembalian', { status: st, batas: 200 });
        expect((r.json.data as any[]).every((p) => p.status === st), `filter ${st}`).toBe(true);
        expect(r.json.paging.total, `jumlah ${st}`).toBe(ringkasan[st]);
    }
});

test('BB-API-038 (AC-03-09): GET riwayat pengajuan mengembalikan kronologi, pelaku dan waktu', async () => {
    const aj = await ajukan();
    await bk.put(`/bk/api/pengembalian/${aj.id}`, { alasan: 'Alasan revisi (uji SQA)' });
    expect((await putuskan(kepsek, aj.id, 'ditolak', 'Ditolak (uji SQA)')).status).toBe(200);

    const r = await bk.get(`/bk/api/pengembalian/${aj.id}/riwayat`);
    expect(r.status).toBe(200);
    const riwayat = r.json.data as { aksi: string; waktu: string; pelaku_id: string; nama_pelaku: string }[];
    expect(riwayat.map((x) => x.aksi)).toEqual(expect.arrayContaining(['ajukan_pengembalian', 'ubah_pengembalian', 'pengembalian_ditolak']));
    for (const x of riwayat) {
        expect(x.waktu).toBeTruthy();
        expect(x.nama_pelaku).toBeTruthy();
    }
    const waktu = riwayat.map((x) => new Date(x.waktu).getTime());
    expect([...waktu].sort((p, q) => p - q), 'Urut kronologis').toEqual(waktu);
    const pengaju = riwayat.find((x) => x.aksi === 'ajukan_pengembalian')!;
    const pemutus = riwayat.find((x) => x.aksi === 'pengembalian_ditolak')!;
    expect(pemutus.pelaku_id, 'Pelaku keputusan = akun kepala sekolah, bukan pengaju').not.toBe(pengaju.pelaku_id);
});

test('BB-API-039 (AC-03-10): POST selesai hanya menerima pengajuan Disetujui', async () => {
    const diajukan = await ajukan();
    const r1 = await bk.post(`/bk/api/pengembalian/${diajukan.id}/selesai`, {});
    expect(r1.status).toBe(409);
    expect(r1.json?.message).toBe('Hanya pengembalian yang disetujui yang bisa diselesaikan (sekarang diajukan)');

    expect((await putuskan(kepsek, diajukan.id, 'ditolak', 'Ditolak (uji SQA)')).status).toBe(200);
    const r2 = await bk.post(`/bk/api/pengembalian/${diajukan.id}/selesai`, {});
    expect(r2.status).toBe(409);
    expect(r2.json?.message).toBe('Hanya pengembalian yang disetujui yang bisa diselesaikan (sekarang ditolak)');

    const disetujui = await ajukan();
    expect((await putuskan(kepsek, disetujui.id, 'disetujui', 'Disetujui (uji SQA)')).status).toBe(200);
    const r3 = await bk.post(`/bk/api/pengembalian/${disetujui.id}/selesai`, {});
    expect(r3.status).toBe(200);
    expect(r3.json.data.status).toBe('selesai');
});

test('BB-API-040 (AC-09-04): POST keputusan menyetujui pengajuan dan mencatat pemutus serta waktu', async () => {
    const aj = await ajukan();
    const r = await putuskan(kepsek, aj.id, 'disetujui', 'Disetujui untuk pengujian SQA');
    expect(r.status).toBe(200);
    const d = (await bk.get(`/bk/api/pengembalian/${aj.id}`)).json.data;
    expect(d.status).toBe('disetujui');
    expect(d.diputuskan_oleh).toBeTruthy();
    expect(d.diputuskan_oleh, 'Pemutus bukan pengaju').not.toBe(d.diajukan_oleh);
    expect(d.nama_pemutus).toBeTruthy();
    expect(d.tanggal_keputusan).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
    expect(d.catatan_keputusan).toBe('Disetujui untuk pengujian SQA');
});

test('BB-API-041 (AC-09-05): POST keputusan tolak tanpa catatan ditolak, dengan catatan diterima', async () => {
    const aj = await ajukan();
    for (const catatan of ['', null]) {
        const r = await putuskan(kepsek, aj.id, 'ditolak', catatan);
        expect(r.status, `catatan ${JSON.stringify(catatan)}`).toBe(400);
        expect(r.json?.message).toBe('catatan_keputusan wajib diisi');
    }
    expect(await statusDari(aj.id), 'Status tidak berubah').toBe('diajukan');

    const ok = await putuskan(kepsek, aj.id, 'ditolak', 'Dokumen pendukung belum lengkap (uji SQA)');
    expect(ok.status).toBe(200);
    const d = (await bk.get(`/bk/api/pengembalian/${aj.id}`)).json.data;
    expect(d.status).toBe('ditolak');
    expect(d.catatan_keputusan).toBe('Dokumen pendukung belum lengkap (uji SQA)');
});

test('BB-API-042 (AC-09-06): POST keputusan kedua pada pengajuan final ditolak', async () => {
    const disetujui = await ajukan();
    await putuskan(kepsek, disetujui.id, 'disetujui', 'Disetujui (uji SQA)');
    const ulang1 = await putuskan(kepsek, disetujui.id, 'ditolak', 'Coba ubah keputusan');
    expect(ulang1.status).toBe(409);
    expect(ulang1.json?.message).toBe('Pengajuan ini sudah disetujui');
    expect(await statusDari(disetujui.id)).toBe('disetujui');

    const ditolak = await ajukan('sementara', [disetujui.siswa.siswa_id]);
    await putuskan(kepsek, ditolak.id, 'ditolak', 'Ditolak (uji SQA)');
    const ulang2 = await putuskan(kepsek, ditolak.id, 'disetujui', 'Coba ubah keputusan');
    expect(ulang2.status).toBe(409);
    expect(ulang2.json?.message).toBe('Pengajuan ini sudah ditolak');
    const d = (await bk.get(`/bk/api/pengembalian/${ditolak.id}`)).json.data;
    expect(d.status).toBe('ditolak');
    expect(d.catatan_keputusan, 'Keputusan awal tetap').toBe('Ditolak (uji SQA)');
});

test('BB-API-043 (AC-09-07): Role bukan Kepala Sekolah tidak dapat mengirim keputusan', async () => {
    const aj = await ajukan();
    const olehBk = await putuskan(bk, aj.id, 'disetujui', 'Tidak berhak');
    expect(olehBk.status, 'bk.demo').toBe(403);
    expect(olehBk.json?.message).toBe('Hanya kepala sekolah yang dapat memutuskan pengembalian siswa');
    for (const akun of ['waka.demo', 'guru.demo', 'walikelas.demo']) {
        const k = await masuk(akun);
        try {
            expect((await putuskan(k, aj.id, 'disetujui', 'Tidak berhak')).status, akun).toBe(403);
        } finally {
            await k.tutup();
        }
    }
    expect(await statusDari(aj.id), 'Status pengajuan tidak berubah').toBe('diajukan');
});

test('BB-API-044 (AC-09-11): Akun pengaju (BK sekaligus Kepala Sekolah) tidak dapat memutuskan pengajuannya sendiri', async () => {
    const akun = akunOpsional('PLAYWRIGHT_BK_KEPSEK');
    test.skip(!akun, 'Prasyarat belum terpenuhi: isi PLAYWRIGHT_BK_KEPSEK_USER dan PLAYWRIGHT_BK_KEPSEK_PASSWORD (akun ber-peran BK dan Kepala Sekolah, mis. admin di DB demo).');
    const ganda = await masuk(akun!.user, akun!.password);
    try {
        const aj = await ajukanBebas(ganda);
        dibuat.push(aj.id);
        const r = await putuskan(ganda, aj.id, 'disetujui', 'Memutuskan pengajuan sendiri');
        expect(r.status).toBe(403);
        expect(r.json?.message).toBe('Pengajuan tidak dapat diputuskan oleh akun yang mengajukannya');
        expect(await statusDari(aj.id)).toBe('diajukan');
    } finally {
        await ganda.tutup();
    }
});
