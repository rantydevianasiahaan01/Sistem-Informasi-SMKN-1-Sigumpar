import { expect, test } from '@playwright/test';

import { akunOpsional, hari, masuk, pengampuPertama, SEMESTER, tabelNilai, tamu, unik, type Klien } from './helpers/api';

/**
 * Modul Input Nilai – BB-API-001 s/d BB-API-013 (sesi Laravel, role guru-mapel).
 * Semua nilai yang diubah dikembalikan ke nilai awal, dan penilaian harian uji dihapus lagi.
 * CATATAN URUTAN: BB-API-008 (bobot default) dijalankan SEBELUM BB-API-007 karena BB-API-007 menyimpan bobot.
 */
let guru: Klien;
let idP: string;
let siswa: any[];

test.beforeAll(async () => {
    guru = await masuk('guru.demo');
    idP = (await pengampuPertama(guru)).mapel_id;
    siswa = (await tabelNilai(guru, idP)).siswa;
});
test.afterAll(async () => guru?.tutup());

const urlNilai = () => `/guru/nilai/pengampu/${idP}`;

async function nilaiSiswa(id: string): Promise<any> {
    return ((await tabelNilai(guru, idP)).siswa as any[]).find((s) => s.siswa_id === id);
}

async function kembalikan(s: any): Promise<void> {
    await guru.put(urlNilai(), {
        semester: SEMESTER,
        nilai: [{ siswa_id: s.siswa_id, tugas: s.tugas, kuis: s.kuis, uts: s.uts, uas: s.uas, praktik: s.praktik }],
    });
}

test('BB-API-001 (AC-05-01): GET pengampu dibatasi pada guru yang sedang login', async () => {
    const r = await guru.get('/guru/nilai/pengampu');
    expect(r.status).toBe(200);
    expect(r.contentType).toContain('application/json');
    const milikA = r.json.data as any[];
    expect(milikA.length).toBeGreaterThan(0);
    for (const p of milikA) {
        expect(p).toEqual(expect.objectContaining({ mapel_id: expect.any(String), nama_mapel: expect.any(String), nama_kelas: expect.any(String) }));
        // Setiap pengampu di daftar memang bisa dibuka oleh pemiliknya.
        expect((await guru.get(`/guru/nilai/pengampu/${p.mapel_id}`, { semester: SEMESTER })).status).toBe(200);
    }

    const b = akunOpsional('PLAYWRIGHT_GURU_B');
    if (b) {
        const guruB = await masuk(b.user, b.password);
        try {
            const milikB = ((await guruB.get('/guru/nilai/pengampu')).json.data ?? []) as any[];
            const irisan = milikB.filter((p) => milikA.some((a) => a.mapel_id === p.mapel_id));
            expect(irisan, 'Daftar pengampu guru B tidak boleh memuat pengampu guru A').toEqual([]);
        } finally {
            await guruB.tutup();
        }
    } else {
        test.info().annotations.push({ type: 'catatan', description: 'Pembanding guru B tidak dijalankan (PLAYWRIGHT_GURU_B_USER belum diisi).' });
    }
});

test('BB-API-002 (AC-05-01): Request tanpa sesi atau role non-Guru Mapel ditolak', async () => {
    const g = await tamu();
    const wali = await masuk('walikelas.demo');
    const tu = await masuk('tu.demo');
    try {
        const rGuest = await g.get('/guru/nilai/pengampu');
        expect(rGuest.status).toBe(401);
        expect(rGuest.json?.data).toBeUndefined();
        for (const k of [wali, tu]) {
            const r = await k.get('/guru/nilai/pengampu');
            expect(r.status, k.akun).toBe(403);
            expect(r.json?.data, `${k.akun}: data pengampu tidak boleh bocor`).toBeUndefined();
        }
    } finally {
        await Promise.all([g.tutup(), wali.tutup(), tu.tutup()]);
    }
});

test('BB-API-003 (AC-05-18): GET tabel pengampu milik guru lain ditolak', async () => {
    const b = akunOpsional('PLAYWRIGHT_GURU_B');
    test.skip(!b, 'Prasyarat belum terpenuhi: isi PLAYWRIGHT_GURU_B_USER dan PLAYWRIGHT_GURU_B_PASSWORD (akun guru mapel kedua).');
    const guruB = await masuk(b!.user, b!.password);
    try {
        const r = await guruB.get(`/guru/nilai/pengampu/${idP}`, { semester: SEMESTER });
        expect(r.status).toBe(404);
        expect(r.json?.message).toBe('Pengampu tidak ditemukan');
        expect(r.json?.data).toBeUndefined();
    } finally {
        await guruB.tutup();
    }
});

test('BB-API-004 (AC-05-08): PUT nilai menerima nilai batas 0 dan 100', async () => {
    const awal = siswa[0];
    try {
        const r = await guru.put(urlNilai(), { semester: SEMESTER, nilai: [{ siswa_id: awal.siswa_id, tugas: 0, kuis: 100 }] });
        expect(r.status).toBe(200);
        const s = await nilaiSiswa(awal.siswa_id);
        expect(Number(s.tugas)).toBe(0);
        expect(Number(s.kuis)).toBe(100);
    } finally {
        await kembalikan(awal);
    }
});

test('BB-API-005 (AC-05-08): PUT nilai menolak -1/101 dan tidak menyimpan batch sebagian', async () => {
    test.skip(siswa.length < 2, 'Prasyarat belum terpenuhi: kelas guru.demo butuh minimal 2 siswa');
    const [s1, s2] = siswa;
    const nilaiBaris1 = Number(s1.tugas) === 85 ? 86 : 85; // pasti berbeda dari nilai lama
    for (const salah of [101, -1]) {
        const r = await guru.put(urlNilai(), {
            semester: SEMESTER,
            nilai: [{ siswa_id: s1.siswa_id, tugas: nilaiBaris1 }, { siswa_id: s2.siswa_id, tugas: salah }],
        });
        expect(r.status, `tugas = ${salah}`).toBe(400);
        expect(r.json?.message).toBe('Baris 2: tugas harus angka 0 sampai 100');
    }
    expect((await nilaiSiswa(s1.siswa_id)).tugas ?? null, 'Baris 1 tidak boleh tersimpan sebagian').toEqual(s1.tugas ?? null);
    expect((await nilaiSiswa(s2.siswa_id)).tugas ?? null).toEqual(s2.tugas ?? null);
});

test('BB-API-006 (AC-05-09): PUT nilai mempertahankan komponen kosong sebagai null', async () => {
    const awal = siswa[0];
    try {
        const r = await guru.put(urlNilai(), { semester: SEMESTER, nilai: [{ siswa_id: awal.siswa_id, tugas: null, kuis: 77 }] });
        expect(r.status).toBe(200);
        const s = await nilaiSiswa(awal.siswa_id);
        expect(s.tugas, 'Komponen kosong harus null, bukan 0').toBeNull();
        expect(Number(s.kuis)).toBe(77);
    } finally {
        await kembalikan(awal);
    }
});

test('BB-API-008 (AC-05-14): GET tabel untuk pengampu tanpa setting menampilkan bobot default', async () => {
    // Bobot disimpan per pengampu PER SEMESTER. Seed demo sudah membuat baris bobot semester ganjil,
    // jadi kondisi "tanpa setting" diuji pada semester yang belum punya baris bobot. Tidak ada data dihapus.
    const semesterLain = SEMESTER === 'ganjil' ? 'genap' : 'ganjil';
    let data: any = null;
    let semesterUji = '';
    for (const sem of [SEMESTER, semesterLain]) {
        const r = await guru.get(`/guru/nilai/pengampu/${idP}`, { semester: sem });
        expect(r.status).toBe(200);
        if (r.json.data.bobot_default === true) {
            data = r.json.data;
            semesterUji = sem;
            break;
        }
    }
    expect(data, '[PRASYARAT] pengampu sudah punya konfigurasi bobot di kedua semester').not.toBeNull();
    test.info().annotations.push({ type: 'catatan', description: `Diuji pada semester ${semesterUji}.` });
    const bobot = Object.fromEntries(Object.entries(data.bobot as Record<string, unknown>).map(([k, v]) => [k, Number(v)]));
    expect(bobot).toEqual({
        bobot_harian: 10,
        bobot_tugas: 10,
        bobot_kuis: 10,
        bobot_uts: 20,
        bobot_uas: 25,
        bobot_praktik: 15,
        bobot_perilaku: 10,
    });
});

test('BB-API-007 (AC-05-13): PUT bobot menerima total 100 serta menolak 99 dan 101', async () => {
    const dasar = { semester: SEMESTER, bobot_harian: 10, bobot_tugas: 10, bobot_kuis: 10, bobot_uts: 20, bobot_uas: 25, bobot_praktik: 15 };
    const ok = await guru.put(`${urlNilai()}/bobot`, { ...dasar, bobot_perilaku: 10 });
    expect(ok.status).toBe(200);

    for (const [perilaku, total] of [[9, 99], [11, 101]] as const) {
        const r = await guru.put(`${urlNilai()}/bobot`, { ...dasar, bobot_perilaku: perilaku });
        expect(r.status, `total ${total}`).toBe(400);
        expect(r.json?.message).toBe(`Total bobot harus 100, sekarang ${total}`);
    }
    const data = await tabelNilai(guru, idP);
    expect(data.bobot_default).toBe(false);
    expect(Number(data.bobot.bobot_perilaku), 'Konfigurasi valid sebelumnya tetap tersimpan').toBe(10);
});

test('BB-API-009 (AC-05-12): PUT konversi perilaku menolak field kosong dan urutan tidak valid', async () => {
    const sebelum = ((await tabelNilai(guru, idP)).konversi_perilaku ?? []) as { predikat: string; nilai_angka: number }[];
    const url = `${urlNilai()}/konversi-perilaku`;
    try {
        const valid = await guru.put(url, { A: 80, B: 80, C: 70, D: 60, E: 50 });
        expect(valid.status).toBe(200);

        const tidakUrut = await guru.put(url, { A: 80, B: 85, C: 70, D: 60, E: 50 });
        expect(tidakUrut.status).toBe(400);
        expect(tidakUrut.json?.message).toBe('Nilai predikat B tidak boleh lebih tinggi dari A');

        const tanpaE = await guru.put(url, { A: 80, B: 80, C: 70, D: 60 });
        expect(tanpaE.status).toBe(400);
        expect(tanpaE.json?.message).toContain('Nilai predikat E');

        const sesudah = ((await tabelNilai(guru, idP)).konversi_perilaku ?? []) as { predikat: string; nilai_angka: number }[];
        const peta = Object.fromEntries(sesudah.map((k) => [k.predikat, Number(k.nilai_angka)]));
        expect(peta, 'Konfigurasi valid tidak berubah oleh request yang ditolak').toEqual({ A: 80, B: 80, C: 70, D: 60, E: 50 });
    } finally {
        if (sebelum.length === 5) {
            await guru.put(url, Object.fromEntries(sebelum.map((k) => [k.predikat, Number(k.nilai_angka)])));
        }
    }
});

test('BB-API-010 (AC-05-03): POST penilaian harian membuat data dengan nomor otomatis', async () => {
    const dibuat: string[] = [];
    try {
        const hasil = [];
        for (const judul of [unik('API-SQA-Harian-01'), unik('API-SQA-Harian-02')]) {
            const r = await guru.post(`${urlNilai()}/harian`, { semester: SEMESTER, judul, jenis: 'tugas_harian', tanggal: hari(0) });
            expect(r.status).toBe(201);
            dibuat.push(r.json.data.id);
            hasil.push(r.json.data);
        }
        expect(hasil[1].urutan).toBe(hasil[0].urutan + 1);
        expect(hasil[0].kode).toBe(`P${hasil[0].urutan}`);
        expect(hasil[1].kode).toBe(`P${hasil[1].urutan}`);
    } finally {
        for (const id of dibuat) await guru.hapus(`/guru/nilai/harian/${id}`);
    }
});

test('BB-API-011 (AC-05-06): PUT detail penilaian harian memperbarui metadata dan nilai', async () => {
    const buat = await guru.post(`${urlNilai()}/harian`, { semester: SEMESTER, judul: unik('API-SQA-Ubah'), jenis: 'kuis', tanggal: hari(0) });
    expect(buat.status).toBe(201);
    const awal = buat.json.data;
    try {
        const judulBaru = `${awal.judul} (revisi)`;
        const r = await guru.put(`/guru/nilai/harian/${awal.id}`, { judul: judulBaru, nilai: [{ siswa_id: siswa[0].siswa_id, nilai: 88 }] });
        expect(r.status).toBe(200);

        const detail = await guru.get(`/guru/nilai/harian/${awal.id}`);
        expect(detail.status).toBe(200);
        expect(detail.json.data.judul).toBe(judulBaru);
        expect(detail.json.data.jenis, 'Field yang tidak dikirim tidak berubah').toBe(awal.jenis);
        expect(detail.json.data.tanggal).toBe(awal.tanggal);
        const n = (detail.json.data.siswa as any[]).find((s) => s.siswa_id === siswa[0].siswa_id);
        expect(Number(n.nilai)).toBe(88);
    } finally {
        await guru.hapus(`/guru/nilai/harian/${awal.id}`);
    }
});

test('BB-API-012 (AC-05-07): DELETE satu penilaian harian menghapus target saja', async () => {
    const ids: string[] = [];
    try {
        for (let i = 1; i <= 3; i++) {
            const r = await guru.post(`${urlNilai()}/harian`, { semester: SEMESTER, judul: unik(`API-SQA-Hapus-${i}`), jenis: 'lisan', tanggal: hari(0) });
            expect(r.status).toBe(201);
            ids.push(r.json.data.id);
        }
        const daftar = async () => ((await guru.get(`${urlNilai()}/harian`, { semester: SEMESTER })).json.data ?? []) as any[];
        const sebelum = await daftar();
        const target = ids[1]!;

        const hapus = await guru.hapus(`/guru/nilai/harian/${target}`);
        expect(hapus.status).toBe(200);
        const sesudah = await daftar();
        expect(sesudah.map((h) => h.id)).not.toContain(target);
        const lainSebelum = sebelum.filter((h) => h.id !== target).map((h) => `${h.id}:${h.kode}`);
        expect(sesudah.map((h) => `${h.id}:${h.kode}`), 'Record lain dan nomornya tidak bergeser').toEqual(lainSebelum);

        expect((await guru.hapus(`/guru/nilai/harian/${target}`)).status, 'Hapus ulang target yang sudah tidak ada').toBe(404);
    } finally {
        for (const id of ids) await guru.hapus(`/guru/nilai/harian/${id}`);
    }
});

test('BB-API-013 (AC-05-17): GET riwayat mengembalikan ringkasan jumlah perubahan dan waktu terakhir', async () => {
    const awal = siswa[0];
    const ringkas = async () => ((await guru.get(`${urlNilai()}/riwayat`, { semester: SEMESTER })).json.data.siswa as any[]).find((s) => s.siswa_id === awal.siswa_id);
    const sebelum = await ringkas();
    try {
        const n1 = Number(awal.uts) === 61 ? 62 : 61;
        const n2 = n1 + 2;
        expect((await guru.put(urlNilai(), { semester: SEMESTER, nilai: [{ siswa_id: awal.siswa_id, uts: n1 }] })).status).toBe(200);
        expect((await guru.put(urlNilai(), { semester: SEMESTER, nilai: [{ siswa_id: awal.siswa_id, uts: n2 }] })).status).toBe(200);

        const sesudah = await ringkas();
        expect(sesudah.jumlah_perubahan).toBe(sebelum.jumlah_perubahan + 2);
        expect(sesudah.terakhir_diubah).toBeTruthy();
        if (sebelum.terakhir_diubah) {
            expect(new Date(sesudah.terakhir_diubah).getTime()).toBeGreaterThanOrEqual(new Date(sebelum.terakhir_diubah).getTime());
        }
    } finally {
        await kembalikan(awal);
    }
});
