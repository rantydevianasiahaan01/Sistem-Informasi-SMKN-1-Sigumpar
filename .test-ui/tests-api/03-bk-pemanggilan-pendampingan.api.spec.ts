import { expect, test } from '@playwright/test';

import { buatPemanggilan, buatPendampingan, daftarSiswaBk, hari, masuk, siswaPertama, unik, type Klien } from './helpers/api';

/** Modul BK: Pemanggilan (BB-API-020 s/d 026) & Pendampingan (BB-API-027 s/d 032) – sesi Laravel, role BK. */

let bk: Klien;

test.beforeAll(async () => {
    bk = await masuk('bk.demo');
});
test.afterAll(async () => bk?.tutup());

const jumlahPemanggilan = async (siswaId: string) => (await bk.get('/bk/api/pemanggilan', { siswa_id: siswaId })).json.ringkasan.total as number;
const jumlahPendampingan = async (siswaId: string) => (await bk.get('/bk/api/pendampingan', { siswa_id: siswaId })).json.ringkasan.total as number;

// ───────────────────────────── Pemanggilan ─────────────────────────────

test('BB-API-020 (AC-01-03): POST pemanggilan menolak field wajib kosong dan orang tua lintas siswa', async () => {
    const daftar = await daftarSiswaBk(bk);
    test.skip(daftar.length < 2, 'Prasyarat belum terpenuhi: butuh minimal 2 siswa aktif');
    const [a, b] = daftar as [(typeof daftar)[0], (typeof daftar)[0]];
    const ortuB = await bk.post(`/bk/api/siswa/${b.siswa_id}/orang-tua`, { nama: unik('Ayah B'), hubungan: 'ayah' });
    expect(ortuB.status).toBe(201);
    const sebelum = await jumlahPemanggilan(a.siswa_id);

    const valid = { siswa_id: a.siswa_id, tanggal_panggilan: hari(1), kategori: 'akademik', alasan: 'Uji validasi SQA' };
    const kasus: [string, Record<string, unknown>, string][] = [
        ['tanpa siswa_id', { ...valid, siswa_id: undefined }, 'siswa_id'],
        ['tanpa tanggal_panggilan', { ...valid, tanggal_panggilan: undefined }, 'tanggal_panggilan'],
        ['tanpa alasan', { ...valid, alasan: '' }, 'alasan'],
        ['kategori tidak valid', { ...valid, kategori: 'bukan-kategori' }, 'kategori'],
        ['jam tidak valid', { ...valid, jam: '25:99' }, 'jam'],
        ['orang tua milik siswa lain', { ...valid, orang_tua_id: ortuB.json.data.id }, 'bukan orang tua siswa ini'],
    ];
    for (const [label, body, kataKunci] of kasus) {
        const r = await bk.post('/bk/api/pemanggilan', body);
        expect(r.status, label).toBe(400);
        expect(r.json?.success).toBe(false);
        expect(String(r.json?.message), label).toContain(kataKunci);
    }
    expect(await jumlahPemanggilan(a.siswa_id), 'Tidak ada pemanggilan yang tersimpan').toBe(sebelum);
});

test('BB-API-021 (AC-01-04): POST pemanggilan berstatus awal Dijadwalkan dan muncul di riwayat', async () => {
    const s = await siswaPertama(bk);
    const r = await buatPemanggilan(bk, s.siswa_id, { kategori: 'kehadiran' });
    expect(r.status).toBe(201);
    expect(r.json.data.status).toBe('dijadwalkan');
    const daftar = await bk.get('/bk/api/pemanggilan', { siswa_id: s.siswa_id, batas: 200 });
    expect((daftar.json.data as any[]).map((p) => p.id)).toContain(r.json.data.id);
});

test('BB-API-022 (AC-01-05): PUT pemanggilan menerima transisi valid dan menolak transisi di luar alur', async () => {
    const s = await siswaPertama(bk);
    const status = async (id: string) => (await bk.get(`/bk/api/pemanggilan/${id}`)).json.data.status as string;

    // Jalur 1: Dijadwalkan -> Selesai (tidak sah) ditolak; Dijadwalkan -> Hadir -> Selesai diterima.
    const r1 = (await buatPemanggilan(bk, s.siswa_id)).json.data.id as string;
    const lompat = await bk.put(`/bk/api/pemanggilan/${r1}`, { status: 'selesai', hasil_pertemuan: 'x' });
    expect(lompat.status).toBe(409);
    expect(lompat.json?.message).toBe('Status tidak bisa berubah dari dijadwalkan ke selesai');
    expect(await status(r1), 'Status tidak berubah setelah transisi ditolak').toBe('dijadwalkan');
    expect((await bk.put(`/bk/api/pemanggilan/${r1}`, { status: 'hadir' })).status).toBe(200);
    expect((await bk.put(`/bk/api/pemanggilan/${r1}`, { status: 'selesai', hasil_pertemuan: 'Sepakat membina siswa' })).status).toBe(200);

    // Jalur 2: Dijadwalkan -> Tidak Hadir -> Dijadwal Ulang -> Hadir.
    const r2 = (await buatPemanggilan(bk, s.siswa_id)).json.data.id as string;
    expect((await bk.put(`/bk/api/pemanggilan/${r2}`, { status: 'tidak_hadir' })).status).toBe(200);
    expect((await bk.put(`/bk/api/pemanggilan/${r2}`, { status: 'dijadwal_ulang', tanggal_panggilan: hari(3) })).status).toBe(200);
    expect((await bk.put(`/bk/api/pemanggilan/${r2}`, { status: 'hadir' })).status).toBe(200);

    // Jalur 3: Hadir -> Tidak Hadir (tidak sah) ditolak.
    const mundur = await bk.put(`/bk/api/pemanggilan/${r2}`, { status: 'tidak_hadir' });
    expect(mundur.status).toBe(409);
    expect(mundur.json?.message).toBe('Status tidak bisa berubah dari hadir ke tidak_hadir');
    expect(await status(r2)).toBe('hadir');
});

test('BB-API-023 (AC-01-06): PUT Dijadwal Ulang dan Selesai memvalidasi field pendamping', async () => {
    const s = await siswaPertama(bk);
    const id = (await buatPemanggilan(bk, s.siswa_id)).json.data.id as string;
    const put = (data: Record<string, unknown>) => bk.put(`/bk/api/pemanggilan/${id}`, data);

    const ulangTanpaTanggal = await put({ status: 'dijadwal_ulang' });
    expect(ulangTanpaTanggal.status).toBe(400);
    expect(ulangTanpaTanggal.json?.message).toBe('Jadwal ulang wajib disertai tanggal_panggilan yang baru');
    const ulang = await put({ status: 'dijadwal_ulang', tanggal_panggilan: hari(4) });
    expect(ulang.status).toBe(200);
    expect(ulang.json.data.tanggal_panggilan).toBe(hari(4));

    expect((await put({ status: 'hadir' })).status).toBe(200);
    const tanpaHasil = await put({ status: 'selesai', hasil_pertemuan: '' });
    expect(tanpaHasil.status).toBe(400);
    expect(tanpaHasil.json?.message).toBe('hasil_pertemuan wajib diisi sebelum pemanggilan ditandai selesai');
    const selesai = await put({ status: 'selesai', hasil_pertemuan: 'Orang tua hadir dan sepakat (uji SQA)' });
    expect(selesai.status).toBe(200);
    expect(selesai.json.data.status).toBe('selesai');
});

test('BB-API-024 (AC-01-07): PUT perubahan pada pemanggilan Selesai ditolak', async () => {
    const s = await siswaPertama(bk);
    const id = (await buatPemanggilan(bk, s.siswa_id, { tempat: 'Ruang BK' })).json.data.id as string;
    await bk.put(`/bk/api/pemanggilan/${id}`, { status: 'hadir' });
    expect((await bk.put(`/bk/api/pemanggilan/${id}`, { status: 'selesai', hasil_pertemuan: 'Selesai (uji SQA)' })).status).toBe(200);

    const ubah = await bk.put(`/bk/api/pemanggilan/${id}`, { tempat: 'Aula' });
    expect(ubah.status).toBe(409);
    expect(ubah.json?.message).toBe('Pemanggilan yang sudah selesai tidak dapat diubah');
    const detail = (await bk.get(`/bk/api/pemanggilan/${id}`)).json.data;
    expect(detail.tempat, 'Data tidak berubah').toBe('Ruang BK');
    expect(detail.status).toBe('selesai');
});

test('BB-API-025 (AC-01-08): GET riwayat pemanggilan mendukung filter yang ditetapkan', async () => {
    const s = await siswaPertama(bk);
    const akademik = (await buatPemanggilan(bk, s.siswa_id, { kategori: 'akademik', tanggal_panggilan: hari(10) })).json.data.id;
    const perilaku = (await buatPemanggilan(bk, s.siswa_id, { kategori: 'perilaku', tanggal_panggilan: hari(20) })).json.data.id;

    const perKategori = (await bk.get('/bk/api/pemanggilan', { siswa_id: s.siswa_id, kategori: 'akademik', batas: 200 })).json.data as any[];
    expect(perKategori.every((p) => p.kategori === 'akademik' && p.siswa_id === s.siswa_id)).toBe(true);
    expect(perKategori.map((p) => p.id)).toContain(akademik);
    expect(perKategori.map((p) => p.id)).not.toContain(perilaku);

    const perTanggal = (await bk.get('/bk/api/pemanggilan', { siswa_id: s.siswa_id, dari: hari(15), sampai: hari(25), batas: 200 })).json.data as any[];
    expect(perTanggal.every((p) => p.tanggal_panggilan >= hari(15) && p.tanggal_panggilan <= hari(25))).toBe(true);
    expect(perTanggal.map((p) => p.id)).toContain(perilaku);
    expect(perTanggal.map((p) => p.id)).not.toContain(akademik);

    const kosong = await bk.get('/bk/api/pemanggilan', { siswa_id: s.siswa_id, dari: '2099-01-01', sampai: '2099-01-31' });
    expect(kosong.status).toBe(200);
    expect(kosong.json.success).toBe(true);
    expect(kosong.json.data).toEqual([]);
});

test('BB-API-026 (AC-01-09): POST pemanggilan memvalidasi panjang nomor surat 60 karakter', async () => {
    const s = await siswaPertama(bk);
    const awalan = `${unik('PG')}/`;
    const nomor = (n: number) => awalan.padEnd(n, 'X');
    for (const n of [59, 60]) {
        const r = await buatPemanggilan(bk, s.siswa_id, { nomor_surat: nomor(n) });
        expect(r.status, `${n} karakter`).toBe(201);
        expect(r.json.data.nomor_surat).toBe(nomor(n));
    }
    const r61 = await buatPemanggilan(bk, s.siswa_id, { nomor_surat: `${nomor(60)}Y` });
    expect(r61.status).toBe(400);
    expect(r61.json?.message).toBe('nomor_surat paling panjang 60 karakter');

    // KD-16: nomor surat boleh dikosongkan.
    const kosong = await buatPemanggilan(bk, s.siswa_id, { nomor_surat: '' });
    expect(kosong.status).toBe(201);
    expect(kosong.json.data.nomor_surat ?? null).toBeNull();
});

// ───────────────────────────── Pendampingan ─────────────────────────────

test('BB-API-027 (AC-02-02): POST pendampingan menyimpan seluruh atribut dan GET detail mengembalikannya', async () => {
    const s = await siswaPertama(bk);
    const ortu = await bk.post(`/bk/api/siswa/${s.siswa_id}/orang-tua`, { nama: unik('Ibu'), hubungan: 'ibu' });
    const isi = {
        siswa_id: s.siswa_id,
        orang_tua_id: ortu.json.data.id,
        jenis: 'pembinaan',
        tanggal: hari(0),
        topik: unik('Topik'),
        permasalahan: unik('Masalah'),
        uraian_kegiatan: unik('Uraian'),
        rencana_tindak_lanjut: unik('RTL'),
    };
    const r = await bk.post('/bk/api/pendampingan', isi);
    expect(r.status).toBe(201);
    const detail = await bk.get(`/bk/api/pendampingan/${r.json.data.id}`);
    expect(detail.status).toBe(200);
    expect(detail.json.data).toEqual(expect.objectContaining(isi));
    expect(detail.json.data.sesi_ke).toBeGreaterThanOrEqual(1);
});

test('BB-API-028 (AC-02-03): POST pendampingan menolak setiap field wajib yang kosong', async () => {
    const s = await siswaPertama(bk);
    const sebelum = await jumlahPendampingan(s.siswa_id);
    const valid = { siswa_id: s.siswa_id, jenis: 'pendampingan', tanggal: hari(0), topik: 'Topik uji' };
    for (const field of ['siswa_id', 'jenis', 'tanggal', 'topik'] as const) {
        const r = await bk.post('/bk/api/pendampingan', { ...valid, [field]: '' });
        expect(r.status, `tanpa ${field}`).toBe(400);
        expect(String(r.json?.message), `tanpa ${field}`).toContain(field);
    }
    expect(await jumlahPendampingan(s.siswa_id), 'Tidak ada record yang terbuat').toBe(sebelum);
});

test('BB-API-029 (AC-02-04): Nomor sesi otomatis bertambah per siswa dan jenis kegiatan', async () => {
    const s = await siswaPertama(bk);
    const sesiTerakhir = async (jenis: string) =>
        Math.max(0, ...((await bk.get('/bk/api/pendampingan', { siswa_id: s.siswa_id, jenis, batas: 200 })).json.data as any[]).map((p) => p.sesi_ke ?? 0));
    const awalPendampingan = await sesiTerakhir('pendampingan');
    const awalPembinaan = await sesiTerakhir('pembinaan');

    const x1 = await buatPendampingan(bk, s.siswa_id, { jenis: 'pendampingan' });
    const x2 = await buatPendampingan(bk, s.siswa_id, { jenis: 'pendampingan' });
    const y1 = await buatPendampingan(bk, s.siswa_id, { jenis: 'pembinaan' });
    expect(x1.json.data.sesi_ke).toBe(awalPendampingan + 1);
    expect(x2.json.data.sesi_ke).toBe(awalPendampingan + 2);
    expect(y1.json.data.sesi_ke, 'Jenis berbeda punya urutan sendiri').toBe(awalPembinaan + 1);
});

test('BB-API-030 (AC-02-05): Status awal Masih Berjalan; Selesai menolak hasil kosong dan menerima hasil terisi', async () => {
    const s = await siswaPertama(bk);
    const buat = await buatPendampingan(bk, s.siswa_id);
    expect(buat.status).toBe(201);
    expect(buat.json.data.status).toBe('masih_berjalan');
    const id = buat.json.data.id as string;

    const tanpaHasil = await bk.put(`/bk/api/pendampingan/${id}`, { status: 'selesai', hasil: '' });
    expect(tanpaHasil.status).toBe(400);
    expect(tanpaHasil.json?.message).toBe('hasil wajib diisi sebelum pendampingan ditandai selesai');
    const denganHasil = await bk.put(`/bk/api/pendampingan/${id}`, { status: 'selesai', hasil: 'Orang tua berkomitmen (uji SQA)' });
    expect(denganHasil.status).toBe(200);
    expect(denganHasil.json.data.status).toBe('selesai');
});

test('BB-API-031 (AC-02-06): PUT catatan pendampingan berstatus Selesai ditolak', async () => {
    const s = await siswaPertama(bk);
    const id = (await buatPendampingan(bk, s.siswa_id, { topik: 'Topik awal SQA' })).json.data.id as string;
    expect((await bk.put(`/bk/api/pendampingan/${id}`, { status: 'selesai', hasil: 'Selesai (uji SQA)' })).status).toBe(200);

    const ubah = await bk.put(`/bk/api/pendampingan/${id}`, { topik: 'Topik diubah' });
    expect(ubah.status).toBe(409);
    expect(ubah.json?.message).toBe('Pendampingan yang sudah selesai tidak dapat diubah');
    expect((await bk.get(`/bk/api/pendampingan/${id}`)).json.data.topik, 'Data tetap sama').toBe('Topik awal SQA');
});

test('BB-API-032 (AC-02-07): GET pendampingan memfilter status dan siswa', async () => {
    const daftar = await daftarSiswaBk(bk);
    const a = daftar[0]!;
    const selesai = (await buatPendampingan(bk, a.siswa_id)).json.data.id as string;
    await bk.put(`/bk/api/pendampingan/${selesai}`, { status: 'selesai', hasil: 'Selesai (uji SQA)' });
    const berjalan = (await buatPendampingan(bk, a.siswa_id)).json.data.id as string;

    const hasilSelesai = (await bk.get('/bk/api/pendampingan', { siswa_id: a.siswa_id, status: 'selesai', batas: 200 })).json.data as any[];
    expect(hasilSelesai.every((p) => p.status === 'selesai' && p.siswa_id === a.siswa_id)).toBe(true);
    expect(hasilSelesai.map((p) => p.id)).toContain(selesai);
    expect(hasilSelesai.map((p) => p.id)).not.toContain(berjalan);

    const hasilBerjalan = (await bk.get('/bk/api/pendampingan', { siswa_id: a.siswa_id, status: 'masih_berjalan', batas: 200 })).json.data as any[];
    expect(hasilBerjalan.every((p) => p.status === 'masih_berjalan')).toBe(true);
    expect(hasilBerjalan.map((p) => p.id)).toContain(berjalan);

    if (daftar[1]) {
        const lain = (await bk.get('/bk/api/pendampingan', { siswa_id: daftar[1].siswa_id, batas: 200 })).json.data as any[];
        expect(lain.every((p) => p.siswa_id === daftar[1]!.siswa_id), 'Record siswa lain tidak bocor').toBe(true);
    }
});
