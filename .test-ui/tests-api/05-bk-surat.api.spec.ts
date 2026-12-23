import { expect, test } from '@playwright/test';

import {
    ajukanBebas,
    bersihkanPengembalian,
    buatPemanggilan,
    buatPendampingan,
    hari,
    masuk,
    putuskan,
    siswaPertama,
    unik,
    type Klien,
} from './helpers/api';

/** Modul BK: Cetak Surat dari Template – BB-API-046 s/d BB-API-053 dan BB-API-065 (sesi Laravel, role BK). */

let bk: Klien;
let kepsek: Klien;

test.beforeAll(async () => {
    bk = await masuk('bk.demo');
    kepsek = await masuk('kepsek.demo');
});
test.afterAll(async () => {
    await bk?.tutup();
    await kepsek?.tutup();
});

async function pemanggilanBaru(tambahan: Record<string, unknown> = {}) {
    const s = await siswaPertama(bk);
    const r = await buatPemanggilan(bk, s.siswa_id, tambahan);
    expect(r.status).toBe(201);
    return r.json.data as any;
}
const jumlahArsip = async (kolom: string, id: string) => ((await bk.get('/bk/api/surat', { [kolom]: id })).json.data as unknown[]).length;
const terbitkan = (sumber: Record<string, string>, nomor: string | null) =>
    bk.post('/bk/api/surat', { ...sumber, tanggal_surat: hari(0), nomor_surat: nomor });

test('BB-API-046 (AC-08-01): GET pratinjau surat mengembalikan field dari data BK sumber', async () => {
    const pg = await pemanggilanBaru({ tempat: 'Ruang BK Uji' });
    const r = await bk.get('/bk/api/surat/pratinjau', { pemanggilan_id: pg.id });
    expect(r.status).toBe(200);
    const surat = r.json.data;
    expect(surat.jenis_surat).toBe('pemanggilan_ortu');
    expect(surat.siswa.siswa_id).toBe(pg.siswa_id);
    expect(surat.siswa.nisn ?? null).toBe(pg.nisn ?? null);
    expect(surat.siswa.nama_lengkap).toBe(pg.nama_siswa);
    expect(surat.catatan.id).toBe(pg.id);
    expect(surat.catatan.tempat).toBe('Ruang BK Uji');
});

test('BB-API-047 (AC-08-02): GET pratinjau tidak membuat arsip sebelum POST penerbitan', async () => {
    const pg = await pemanggilanBaru();
    const sebelum = await jumlahArsip('pemanggilan_id', pg.id);
    for (let i = 0; i < 2; i++) expect((await bk.get('/bk/api/surat/pratinjau', { pemanggilan_id: pg.id })).status).toBe(200);
    expect(await jumlahArsip('pemanggilan_id', pg.id), 'Jumlah arsip tidak berubah setelah pratinjau').toBe(sebelum);
});

test('BB-API-048 (AC-08-03): POST surat membuat arsip read-only (tanpa operasi ubah/hapus)', async () => {
    const pg = await pemanggilanBaru();
    const nomor = unik('SRT');
    const r = await terbitkan({ pemanggilan_id: pg.id }, nomor);
    expect(r.status).toBe(201);
    expect(r.json.data.baru).toBe(true);
    const id = r.json.data.id as string;

    const detail = await bk.get(`/bk/api/surat/${id}`);
    expect(detail.status).toBe(200);
    expect(detail.json.data.nomor_surat).toBe(nomor);

    for (const metode of ['PUT', 'DELETE'] as const) {
        const coba = await bk.kirim(metode, `/bk/api/surat/${id}`, metode === 'PUT' ? { data: { nomor_surat: 'UBAH' } } : {});
        expect([404, 405], `${metode} arsip surat`).toContain(coba.status);
    }
    const lagi = await bk.get(`/bk/api/surat/${id}`);
    expect(lagi.json.data.nomor_surat, 'Arsip tetap sama').toBe(nomor);
    expect(lagi.json.data.data_surat).toEqual(detail.json.data.data_surat);
});

test('BB-API-049 (AC-08-04): Arsip mempertahankan snapshot walau data sumber BK berubah', async () => {
    const pg = await pemanggilanBaru({ tempat: 'Ruang BK' });
    const r = await terbitkan({ pemanggilan_id: pg.id }, unik('SNAP'));
    expect(r.status).toBe(201);
    const id = r.json.data.id as string;
    const snapshot = (await bk.get(`/bk/api/surat/${id}`)).json.data.data_surat;
    expect(snapshot.catatan.tempat).toBe('Ruang BK');

    expect((await bk.put(`/bk/api/pemanggilan/${pg.id}`, { tempat: 'Aula Sekolah' })).status, 'Sumber diubah').toBe(200);
    const sesudah = (await bk.get(`/bk/api/surat/${id}`)).json.data.data_surat;
    expect(sesudah, 'data_surat arsip tidak ikut berubah').toEqual(snapshot);
    expect(sesudah.catatan.tempat).toBe('Ruang BK');
});

test('BB-API-050 (AC-08-05): POST surat pengembalian ditolak bila pengajuan belum disetujui', async () => {
    const pesan = 'Surat pengembalian baru bisa diterbitkan setelah disetujui kepala sekolah';
    const aj = await ajukanBebas(bk);
    try {
        const diajukan = await terbitkan({ pengembalian_id: aj.id }, unik('PGB'));
        expect(diajukan.status, 'status Diajukan').toBe(409);
        expect(diajukan.json?.message).toBe(pesan);

        await putuskan(kepsek, aj.id, 'ditolak', 'Ditolak (uji SQA)');
        const ditolak = await terbitkan({ pengembalian_id: aj.id }, unik('PGB'));
        expect(ditolak.status, 'status Ditolak').toBe(409);
        expect(ditolak.json?.message).toBe(pesan);
        expect(await jumlahArsip('pengembalian_id', aj.id)).toBe(0);
    } finally {
        await bersihkanPengembalian(bk, kepsek, aj.id);
    }

    const aj2 = await ajukanBebas(bk);
    try {
        expect((await putuskan(kepsek, aj2.id, 'disetujui', 'Disetujui (uji SQA)')).status).toBe(200);
        const disetujui = await terbitkan({ pengembalian_id: aj2.id }, unik('PGB'));
        expect(disetujui.status, 'status Disetujui').toBe(201);
        expect(await jumlahArsip('pengembalian_id', aj2.id), 'Hanya satu arsip valid').toBe(1);
    } finally {
        await bersihkanPengembalian(bk, kepsek, aj2.id);
    }
});

test('BB-API-051 (AC-08-06): Role non-BK tidak dapat pratinjau atau menerbitkan surat', async () => {
    const pg = await pemanggilanBaru();
    const sebelum = await jumlahArsip('pemanggilan_id', pg.id);
    for (const akun of ['walikelas.demo', 'waka.demo', 'tu.demo', 'kepsek.demo']) {
        const k = akun === 'kepsek.demo' ? kepsek : await masuk(akun);
        try {
            const pratinjau = await k.get('/bk/api/surat/pratinjau', { pemanggilan_id: pg.id });
            expect(pratinjau.status, `${akun} pratinjau`).toBe(403);
            const post = await k.post('/bk/api/surat', { pemanggilan_id: pg.id, tanggal_surat: hari(0), nomor_surat: unik('TOLAK') });
            expect(post.status, `${akun} terbitkan`).toBe(403);
        } finally {
            if (k !== kepsek) await k.tutup();
        }
    }
    expect(await jumlahArsip('pemanggilan_id', pg.id), 'Tidak ada arsip baru').toBe(sebelum);
});

test('BB-API-052 (AC-08-08): POST surat menerima nomor manual dan membatasi 60 karakter', async () => {
    const awalan = `${unik('NO')}/`;
    for (const n of [59, 60]) {
        const nomor = awalan.padEnd(n, 'X');
        const pg = await pemanggilanBaru();
        const r = await terbitkan({ pemanggilan_id: pg.id }, nomor);
        expect(r.status, `${n} karakter`).toBe(201);
        expect(r.json.data.nomor_surat, 'Tersimpan sama persis').toBe(nomor);
        expect((await bk.get(`/bk/api/surat/${r.json.data.id}`)).json.data.data_surat.nomor_surat).toBe(nomor);
    }
    const pg = await pemanggilanBaru();
    const r61 = await terbitkan({ pemanggilan_id: pg.id }, `${awalan.padEnd(60, 'X')}Y`);
    expect(r61.status).toBe(400);
    expect(r61.json?.message).toBe('nomor_surat paling panjang 60 karakter');
    expect(await jumlahArsip('pemanggilan_id', pg.id)).toBe(0);
});

test('BB-API-053 (AC-08-09): POST surat menolak nomor yang telah digunakan lintas jenis surat', async () => {
    const nomor = unik('DUP');
    const pg = await pemanggilanBaru();
    expect((await terbitkan({ pemanggilan_id: pg.id }, nomor)).status).toBe(201);

    const pd = await buatPendampingan(bk, pg.siswa_id);
    expect(pd.status).toBe(201);
    const dup = await terbitkan({ pendampingan_id: pd.json.data.id }, nomor);
    expect(dup.status).toBe(409);
    expect(dup.json?.message).toBe('Nomor surat sudah dipakai');
    expect(await jumlahArsip('pendampingan_id', pd.json.data.id), 'Arsip duplikat tidak dibuat').toBe(0);
});

test('BB-API-065 (AC-08-08 / KD-16): POST surat menerima nomor kosong dan memakai placeholder', async () => {
    const pg = await pemanggilanBaru();
    const r = await terbitkan({ pemanggilan_id: pg.id }, '');
    // Sesuai KD-16, nomor boleh kosong. Bila server menjawab 400 "Nomor surat wajib diisi...", ini GAP terhadap KD-16 (catat sebagai defect).
    expect(r.status, String(r.json?.message ?? '')).toBe(201);
    const detail = (await bk.get(`/bk/api/surat/${r.json.data.id}`)).json.data;
    expect(detail.nomor_surat ?? null).toBeNull();
});
