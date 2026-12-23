import { expect, test } from '@playwright/test';

import {
    ajukanBebas,
    berkasJpg,
    berkasPdf,
    berkasPng,
    berkasTeks,
    bersihkanPengembalian,
    buatPemanggilan,
    buatPendampingan,
    daftarSiswaBk,
    masuk,
    siswaPertama,
    tamu,
    unik,
    type Klien,
} from './helpers/api';

/** Modul BK umum – BB-API-014 s/d BB-API-019, BB-API-054 s/d BB-API-056 (sesi Laravel). */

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

const MB = 1024 * 1024;

test('BB-API-014 (AC-BK-02): Upload lampiran menerima tipe yang diizinkan dan batas ukuran', async () => {
    const s = await siswaPertama(bk);
    const induk = await buatPemanggilan(bk, s.siswa_id);
    expect(induk.status).toBe(201);
    const idPg = induk.json.data.id as string;
    const unggah = (file: unknown) => bk.unggah('/bk/api/lampiran', { pemanggilan_id: idPg, file });

    // Diterima: PDF/JPG/PNG dalam batas, termasuk tepat 5 MB.
    const diterima = [
        ['PDF 100 KB', berkasPdf('kecil.pdf', 100 * 1024)],
        ['JPG kecil', berkasJpg()],
        ['PNG kecil', berkasPng()],
        ['PDF tepat 5 MB', berkasPdf('tepat-5mb.pdf', 5 * MB)],
    ] as const;
    for (const [label, file] of diterima) {
        const r = await unggah(file);
        expect(r.status, `${label}: ${r.json?.message ?? ''}`).toBe(201);
    }

    // Ditolak: lebih dari 5 MB, TXT, dan EXE.
    const lebih = await unggah(berkasPdf('lebih-5mb.pdf', 5 * MB + 1024));
    expect(lebih.status).toBe(400);
    expect(lebih.json?.message, 'Bila pesannya "file wajib diunggah", kemungkinan batas upload PHP < 5 MB (temuan konfigurasi)').toBe(
        'Ukuran file maksimal 5 MB',
    );
    for (const [label, file] of [
        ['TXT', berkasTeks('catatan.txt', 'text/plain')],
        ['EXE', berkasTeks('script.exe', 'application/x-msdownload', 'MZ')],
    ] as const) {
        const r = await unggah(file);
        expect(r.status, label).toBe(400);
        expect(r.json?.message).toBe('File harus PDF, JPG, atau PNG');
    }

    // File yang ditolak tidak terdaftar.
    const daftar = await bk.get('/bk/api/lampiran', { pemanggilan_id: idPg });
    expect(daftar.status).toBe(200);
    expect((daftar.json.data as unknown[]).length).toBe(diterima.length);
});

test('BB-API-015 (AC-BK-03): GET lampiran mensyaratkan autentikasi dan role yang berhak', async () => {
    const s = await siswaPertama(bk);
    const induk = await buatPemanggilan(bk, s.siswa_id);
    const up = await bk.unggah('/bk/api/lampiran', { pemanggilan_id: induk.json.data.id, file: berkasPdf('bukti.pdf', 10 * 1024) });
    expect(up.status).toBe(201);
    const url = `/bk/api/lampiran/${up.json.data.id}`;

    const olehBk = await bk.get(url);
    expect(olehBk.status).toBe(200);
    expect(olehBk.contentType).toContain('application/pdf');

    const g = await tamu();
    const guru = await masuk('guru.demo');
    try {
        expect((await g.get(url)).status, 'guest').toBe(401);
        expect((await guru.get(url)).status, 'guru.demo (role tidak berhak)').toBe(403);
        const rKepsek = await kepsek.get(url);
        expect(rKepsek.status, 'kepsek.demo: lampiran pemanggilan bukan konteks pengembalian').toBe(403);
        for (const r of [rKepsek]) expect(r.contentType).not.toContain('application/pdf');
    } finally {
        await Promise.all([g.tutup(), guru.tutup()]);
    }
});

test('BB-API-016 (AC-BK-05): Endpoint data BK membatasi Kepala Sekolah ke konteks pengembalian', async () => {
    const aj = await ajukanBebas(bk);
    try {
        for (const url of ['/bk/api/siswa', '/bk/api/pemanggilan', '/bk/api/pendampingan', '/bk/api/surat']) {
            const r = await kepsek.get(url);
            expect(r.status, url).toBe(403);
            expect(r.json?.message).toBe('Data BK hanya dapat diakses oleh Guru BK');
        }
        expect((await kepsek.get('/bk/api/pengembalian')).status).toBe(200);
        expect((await kepsek.get(`/bk/api/pengembalian/${aj.id}`)).status).toBe(200);
        expect((await kepsek.get(`/bk/api/siswa/${aj.siswa.siswa_id}`)).status, 'Profil siswa terkait pengajuan').toBe(200);
    } finally {
        await bersihkanPengembalian(bk, kepsek, aj.id);
    }
});

test('BB-API-017 (AC-BK-06): Endpoint BK menolak sesi Wali Kelas dan Waka', async () => {
    const s = await siswaPertama(bk);
    const penanda = unik('TIDAK-BOLEH-ADA');
    for (const akun of ['walikelas.demo', 'waka.demo']) {
        const k = await masuk(akun);
        try {
            expect((await k.get('/bk/api/siswa')).status, `${akun} GET siswa`).toBe(403);
            expect((await k.get('/bk/api/pemanggilan')).status, `${akun} GET pemanggilan`).toBe(403);
            const post = await k.post('/bk/api/pemanggilan', { siswa_id: s.siswa_id, tanggal_panggilan: '2026-12-30', kategori: 'lainnya', alasan: penanda });
            expect(post.status, `${akun} POST pemanggilan`).toBe(403);
        } finally {
            await k.tutup();
        }
    }
    const daftar = await bk.get('/bk/api/pemanggilan', { siswa_id: s.siswa_id, batas: 200 });
    expect((daftar.json.data as any[]).some((p) => p.alasan === penanda), 'Tidak ada record BK yang terbuat').toBe(false);
});

test('BB-API-018 (AC-BK-08): Jumlah status di ringkasan mengikuti filter request', async () => {
    const s = await siswaPertama(bk);
    // Data campuran: satu pemanggilan Hadir, satu Dijadwalkan; satu pendampingan Masih Berjalan.
    const p1 = await buatPemanggilan(bk, s.siswa_id);
    await buatPemanggilan(bk, s.siswa_id);
    expect((await bk.put(`/bk/api/pemanggilan/${p1.json.data.id}`, { status: 'hadir' })).status).toBe(200);
    await buatPendampingan(bk, s.siswa_id);

    for (const [url, statusUji] of [
        ['/bk/api/pemanggilan', 'hadir'],
        ['/bk/api/pendampingan', 'masih_berjalan'],
        ['/bk/api/pengembalian', 'diajukan'],
    ] as const) {
        const semua = await bk.get(url, { siswa_id: s.siswa_id, batas: 200 });
        expect(semua.status, url).toBe(200);
        const ringkasan = semua.json.ringkasan as Record<string, number>;
        const data = semua.json.data as { status: string }[];
        // Ringkasan dihitung dari server dan sama dengan isi data yang terfilter (bukan angka statis).
        for (const [status, jumlah] of Object.entries(ringkasan)) {
            if (status === 'total') continue;
            expect(jumlah, `${url} ringkasan.${status}`).toBe(data.filter((d) => d.status === status).length);
        }
        expect(ringkasan.total).toBe(data.length);

        const tersaring = await bk.get(url, { siswa_id: s.siswa_id, status: statusUji, batas: 200 });
        expect((tersaring.json.data as { status: string }[]).every((d) => d.status === statusUji), `${url} filter status`).toBe(true);
        expect(tersaring.json.paging.total).toBe(ringkasan[statusUji]);
    }
});

test('BB-API-019 (AC-01-02): Pencarian siswa dan profil mengembalikan data siswa serta orang tua yang sesuai', async () => {
    const daftar = await daftarSiswaBk(bk);
    test.skip(daftar.length < 2, 'Prasyarat belum terpenuhi: butuh minimal 2 siswa aktif');
    const [a, b] = daftar as [(typeof daftar)[0], (typeof daftar)[0]];
    const ortuA = unik('Ayah A');
    const ortuB = unik('Ayah B');
    expect((await bk.post(`/bk/api/siswa/${a.siswa_id}/orang-tua`, { nama: ortuA, hubungan: 'ayah' })).status).toBe(201);
    expect((await bk.post(`/bk/api/siswa/${b.siswa_id}/orang-tua`, { nama: ortuB, hubungan: 'ayah' })).status).toBe(201);

    const cari = await bk.get('/bk/api/siswa', { cari: a.nama_lengkap, batas: 50 });
    expect((cari.json.data as any[]).some((s) => s.siswa_id === a.siswa_id)).toBe(true);

    const profil = await bk.get(`/bk/api/siswa/${a.siswa_id}`);
    expect(profil.status).toBe(200);
    expect(profil.json.data.siswa_id).toBe(a.siswa_id);
    expect(profil.json.data.nama_lengkap).toBe(a.nama_lengkap);
    const namaOrtu = (profil.json.data.orang_tua as any[]).map((o) => o.nama);
    expect(namaOrtu).toContain(ortuA);
    expect(namaOrtu, 'Orang tua siswa lain tidak boleh tercampur').not.toContain(ortuB);
});

test('BB-API-054 (AC-BK-09): POST orang tua hanya dapat dilakukan role BK', async () => {
    const s = await siswaPertama(bk);
    const ok = await bk.post(`/bk/api/siswa/${s.siswa_id}/orang-tua`, { nama: unik('Wali BK'), hubungan: 'wali', no_hp: '081200000000' });
    expect(ok.status).toBe(201);

    for (const akun of ['guru.demo', 'walikelas.demo']) {
        const k = await masuk(akun);
        try {
            expect((await k.post(`/bk/api/siswa/${s.siswa_id}/orang-tua`, { nama: unik('Ditolak'), hubungan: 'wali' })).status, akun).toBe(403);
        } finally {
            await k.tutup();
        }
    }
    const olehKepsek = await kepsek.post(`/bk/api/siswa/${s.siswa_id}/orang-tua`, { nama: unik('Ditolak'), hubungan: 'wali' });
    expect(olehKepsek.status, 'kepsek.demo').toBe(403);
});

test('BB-API-055 (AC-BK-10): POST orang tua kedua untuk siswa sama tidak saling menimpa', async () => {
    const s = await siswaPertama(bk);
    const ayah = unik('Ayah');
    const ibu = unik('Ibu');
    expect((await bk.post(`/bk/api/siswa/${s.siswa_id}/orang-tua`, { nama: ayah, hubungan: 'ayah' })).status).toBe(201);
    expect((await bk.post(`/bk/api/siswa/${s.siswa_id}/orang-tua`, { nama: ibu, hubungan: 'ibu' })).status).toBe(201);
    const ortu = ((await bk.get(`/bk/api/siswa/${s.siswa_id}`)).json.data.orang_tua as any[]).map((o) => `${o.hubungan}:${o.nama}`);
    expect(ortu).toEqual(expect.arrayContaining([`ayah:${ayah}`, `ibu:${ibu}`]));
});

test('BB-API-056 (AC-BK-12): GET profil siswa mengembalikan orang tua milik siswa itu saja', async () => {
    const daftar = await daftarSiswaBk(bk);
    test.skip(daftar.length < 2, 'Prasyarat belum terpenuhi: butuh minimal 2 siswa aktif');
    const [a, b] = daftar as [(typeof daftar)[0], (typeof daftar)[0]];
    const ibuA = unik('Ibu A');
    const ibuB = unik('Ibu B');
    await bk.post(`/bk/api/siswa/${a.siswa_id}/orang-tua`, { nama: ibuA, hubungan: 'ibu' });
    await bk.post(`/bk/api/siswa/${b.siswa_id}/orang-tua`, { nama: ibuB, hubungan: 'ibu' });

    const profilA = ((await bk.get(`/bk/api/siswa/${a.siswa_id}`)).json.data.orang_tua as any[]).map((o) => o.nama);
    const profilB = ((await bk.get(`/bk/api/siswa/${b.siswa_id}`)).json.data.orang_tua as any[]).map((o) => o.nama);
    expect(profilA).toContain(ibuA);
    expect(profilA).not.toContain(ibuB);
    expect(profilB).toContain(ibuB);
    expect(profilB).not.toContain(ibuA);
});
