import { test, expect, APIRequestContext, APIResponse } from '@playwright/test';

/*
 * Black-box API test SQA — Sistem Informasi SMKN 1 Sigumpar.
 *
 * Jalankan HANYA ke database demo (PG17 lokal 5432 pkm_smkn1sigumpar), jangan ke data sekolah.
 * Test ini membuat data uji (nilai, penilaian harian, catatan BK, lokasi PKL) lalu sebisa mungkin
 * merapikannya kembali (nilai dikembalikan, harian dihapus, catatan BK ditutup).
 *
 * Semua ID (pengampu, siswa, catatan BK, lokasi PKL) diambil otomatis dari API, karena aplikasi
 * memakai UUID. Validasi input di aplikasi ini menjawab 400 (bukan 422), akses ditolak 403,
 * tidak login 401, data tidak ada 404, dan konflik alur status 409.
 */

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:7101';

// Kredensial dari Environment Variable (PowerShell: $env:NAMA="nilai").
// Bawaan = password akun demo dari DemoUserSeeder (sama dengan test UI).
const DEMO_PASSWORD = process.env.PLAYWRIGHT_DEMO_PASSWORD ?? 'Sigumpar#2026';
const GURU_A_USER = process.env.GURU_A_USER ?? 'guru.demo';
const GURU_A_PASS = process.env.GURU_A_PASS ?? DEMO_PASSWORD;
const GURU_B_USER = process.env.GURU_B_USER ?? 'guru.b';
const GURU_B_PASS = process.env.GURU_B_PASS ?? DEMO_PASSWORD;
const BK_USER = process.env.BK_USER ?? 'bk.demo';
const BK_PASS = process.env.BK_PASS ?? DEMO_PASSWORD;
const KEPSEK_USER = process.env.KEPSEK_USER ?? 'kepsek.demo';
const KEPSEK_PASS = process.env.KEPSEK_PASS ?? DEMO_PASSWORD;
const WAKA_USER = process.env.WAKA_USER ?? 'waka.demo';
const WAKA_PASS = process.env.WAKA_PASS ?? DEMO_PASSWORD;
const WALI_USER = process.env.WALI_USER ?? 'walikelas.demo';
const WALI_PASS = process.env.WALI_PASS ?? DEMO_PASSWORD;
const VOKASI_USER = process.env.VOKASI_USER ?? 'vokasi.demo';
const VOKASI_PASS = process.env.VOKASI_PASS ?? DEMO_PASSWORD;

const SEMESTER = 'ganjil';
const UUID_ACAK = '00000000-0000-4000-8000-000000000000';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PERINTAH_RESET_BK =
  'Semua siswa demo masih punya pengembalian berstatus diajukan/disetujui. Jalankan perintah reset data BK (database demo) lalu ulangi.';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;

type Sesi = { ctx: APIRequestContext; h: Record<string, string> };

// ---------------- HELPER: login & konteks ----------------
const konteksTerbuka: APIRequestContext[] = [];

test.afterEach(async () => {
  while (konteksTerbuka.length > 0) {
    await konteksTerbuka.pop()!.dispose();
  }
});

async function konteksBaru(playwright: { request: { newContext: (o: { baseURL: string }) => Promise<APIRequestContext> } }): Promise<APIRequestContext> {
  const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
  konteksTerbuka.push(ctx);
  return ctx;
}

async function getXsrfToken(request: APIRequestContext): Promise<string> {
  const storageState = await request.storageState();
  const xsrf = storageState.cookies.find((c) => c.name === 'XSRF-TOKEN');
  return xsrf ? decodeURIComponent(xsrf.value) : '';
}

async function loginSession(request: APIRequestContext, username: string, password: string): Promise<string> {
  await request.get(`${BASE_URL}/login`);
  const token = await getXsrfToken(request);

  // Jangan ikuti redirect: login berhasil maupun gagal sama-sama menjawab 302.
  // Bedanya ada di tujuan redirect: gagal kembali ke /login, berhasil ke halaman lain.
  const res = await request.post(`${BASE_URL}/login`, {
    headers: { 'X-XSRF-TOKEN': token },
    form: { username, password },
    maxRedirects: 0,
  });
  const tujuan = res.headers()['location'] ?? '';
  const berhasil = res.status() === 302 && !/\/login\/?$/.test(tujuan);
  if (!berhasil) {
    console.error(`Login gagal [${username}]: status ${res.status()}, redirect ke "${tujuan}". Cek password (PLAYWRIGHT_DEMO_PASSWORD / *_PASS) dan database uji.`);
  }
  expect(berhasil, `login ${username} harus berhasil`).toBeTruthy();
  return getXsrfToken(request);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function masuk(playwright: any, username: string, password: string): Promise<Sesi> {
  const ctx = await konteksBaru(playwright);
  const xsrf = await loginSession(ctx, username, password);
  return { ctx, h: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' } };
}

async function loginBearer(request: APIRequestContext, username: string, password: string): Promise<string> {
  const res = await request.post(`${BASE_URL}/api/auth/login`, {
    headers: { Accept: 'application/json' },
    data: { username, password },
  });
  if (res.status() !== 200) {
    console.error(`Bearer login gagal [${username}]:`, res.status(), await res.text());
  }
  expect(res.status()).toBe(200);
  const body = await res.json();
  return body.access_token ?? '';
}

function logResult(tc: string, res: { status: () => number; headers: () => Record<string, string> }, durationMs: number) {
  console.log({
    tc,
    status: res.status(),
    contentType: res.headers()['content-type'],
    durationMs,
  });
}

async function json(res: APIResponse): Promise<Json> {
  try {
    return await res.json();
  } catch {
    return {};
  }
}

/** Cek status; bila meleset, tampilkan pesan server supaya mudah dilacak. */
async function harusStatus(res: APIResponse, diharapkan: number | number[], keterangan = ''): Promise<Json> {
  const daftar = Array.isArray(diharapkan) ? diharapkan : [diharapkan];
  const body = await json(res);
  expect(daftar, `${keterangan} ${res.url()} -> ${res.status()} ${JSON.stringify(body?.message ?? body).slice(0, 300)}`).toContain(res.status());
  return body;
}

function kode(): string {
  return `${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`.toUpperCase();
}

// ---------------- HELPER: data Input Nilai ----------------
async function pengampuPertama(guru: Sesi): Promise<Json> {
  const res = await guru.ctx.get('/guru/nilai/pengampu', { headers: guru.h });
  const body = await harusStatus(res, 200, 'daftar pengampu');
  test.skip(!Array.isArray(body.data) || body.data.length === 0, `${GURU_A_USER} belum punya pengampu di tahun ajaran aktif`);
  return body.data[0];
}

async function tabelNilai(guru: Sesi, pengampuId: string): Promise<Json> {
  const res = await guru.ctx.get(`/guru/nilai/pengampu/${pengampuId}?semester=${SEMESTER}`, { headers: guru.h });
  const body = await harusStatus(res, 200, 'tabel nilai');
  return body.data;
}

async function siswaPengampu(guru: Sesi, pengampuId: string): Promise<Json[]> {
  const tabel = await tabelNilai(guru, pengampuId);
  test.skip(!Array.isArray(tabel.siswa) || tabel.siswa.length === 0, 'Kelas pengampu belum punya siswa aktif');
  return tabel.siswa;
}

async function buatHarian(guru: Sesi, pengampuId: string): Promise<Json> {
  const res = await guru.ctx.post(`/guru/nilai/pengampu/${pengampuId}/harian`, {
    headers: guru.h,
    data: { semester: SEMESTER, jenis: 'ulangan_harian', tanggal: '2026-12-18', judul: `API-SQA-Harian-${kode()}` },
  });
  const body = await harusStatus(res, 201, 'buat penilaian harian');
  return body.data;
}

async function hapusHarian(guru: Sesi, harianId: string): Promise<void> {
  await guru.ctx.delete(`/guru/nilai/harian/${harianId}`, { headers: guru.h });
}

// ---------------- HELPER: data BK ----------------
async function daftarSiswaBk(bk: Sesi): Promise<Json[]> {
  const res = await bk.ctx.get('/bk/api/siswa?batas=50', { headers: bk.h });
  const body = await harusStatus(res, 200, 'daftar siswa BK');
  test.skip(!Array.isArray(body.data) || body.data.length === 0, 'Belum ada siswa aktif di tahun ajaran aktif');
  return body.data;
}

async function buatPemanggilan(bk: Sesi, siswaId: string): Promise<Json> {
  const res = await bk.ctx.post('/bk/api/pemanggilan', {
    headers: bk.h,
    data: { siswa_id: siswaId, tanggal_panggilan: '2026-12-28', jam: '09:00', kategori: 'kedisiplinan', alasan: `Uji SQA Pemanggilan ${kode()}` },
  });
  const body = await harusStatus(res, 201, 'buat pemanggilan');
  return body.data;
}

/** Tutup pemanggilan uji (dijadwalkan -> hadir -> selesai) supaya tidak menumpuk di daftar aktif. */
async function tutupPemanggilan(bk: Sesi, id: string): Promise<void> {
  const detail = await json(await bk.ctx.get(`/bk/api/pemanggilan/${id}`, { headers: bk.h }));
  const status = detail?.data?.status;
  if (status === 'dijadwalkan' || status === 'dijadwal_ulang') {
    await bk.ctx.put(`/bk/api/pemanggilan/${id}`, { headers: bk.h, data: { status: 'hadir' } });
  }
  if (status !== 'selesai') {
    await bk.ctx.put(`/bk/api/pemanggilan/${id}`, { headers: bk.h, data: { status: 'selesai', hasil_pertemuan: 'Data uji SQA ditutup otomatis' } });
  }
}

async function buatPendampingan(bk: Sesi, siswaId: string): Promise<Json> {
  const res = await bk.ctx.post('/bk/api/pendampingan', {
    headers: bk.h,
    data: { siswa_id: siswaId, jenis: 'pendampingan', tanggal: '2026-12-20', topik: `Pendampingan SQA ${kode()}` },
  });
  const body = await harusStatus(res, 201, 'buat pendampingan');
  return body.data;
}

async function tutupPendampingan(bk: Sesi, id: string): Promise<void> {
  await bk.ctx.put(`/bk/api/pendampingan/${id}`, { headers: bk.h, data: { status: 'selesai', hasil: 'Data uji SQA ditutup otomatis' } });
}

/** Ajukan pengembalian SEMENTARA pada siswa demo pertama yang belum punya pengajuan aktif. */
async function ajukanPengembalian(bk: Sesi): Promise<Json> {
  for (const s of await daftarSiswaBk(bk)) {
    const res = await bk.ctx.post('/bk/api/pengembalian', {
      headers: bk.h,
      data: {
        siswa_id: s.siswa_id,
        jenis: 'sementara',
        tanggal_mulai: '2026-12-22',
        tanggal_sampai: '2026-12-24',
        alasan: `Pengembalian SQA ${kode()}`,
      },
    });
    if (res.status() === 409) continue; // siswa ini masih punya pengajuan aktif, coba siswa lain
    const body = await harusStatus(res, 201, 'ajukan pengembalian');
    return body.data;
  }
  throw new Error(PERINTAH_RESET_BK);
}

/** Tutup pengajuan uji: masih diajukan -> ditolak Kepsek; sudah disetujui -> diselesaikan BK. */
async function tutupPengembalian(bk: Sesi, kepsek: Sesi, id: string): Promise<void> {
  const detail = await json(await bk.ctx.get(`/bk/api/pengembalian/${id}`, { headers: bk.h }));
  const status = detail?.data?.status;
  if (status === 'diajukan') {
    await kepsek.ctx.post(`/bk/api/pengembalian/${id}/keputusan`, {
      headers: kepsek.h,
      data: { keputusan: 'ditolak', catatan_keputusan: 'Data uji SQA ditutup otomatis' },
    });
  } else if (status === 'disetujui') {
    await bk.ctx.post(`/bk/api/pengembalian/${id}/selesai`, { headers: bk.h });
  }
}

async function terbitkanSurat(bk: Sesi, induk: Record<string, string>, nomor: string): Promise<APIResponse> {
  return bk.ctx.post('/bk/api/surat', {
    headers: bk.h,
    data: { ...induk, tanggal_surat: '2026-12-20', nomor_surat: nomor },
  });
}

// ---------------- HELPER: data PKL ----------------
async function kelasDanSiswaVokasi(vokasi: Sesi): Promise<{ kelasId: string; siswaId: string }> {
  const kelas = await harusStatus(await vokasi.ctx.get('/vokasi/api/kelas', { headers: vokasi.h }), 200, 'daftar kelas vokasi');
  for (const k of kelas.data ?? []) {
    const siswa = await json(await vokasi.ctx.get(`/vokasi/api/siswa?kelas_id=${k.id}`, { headers: vokasi.h }));
    if (Array.isArray(siswa.data) && siswa.data.length > 0) {
      return { kelasId: k.id, siswaId: siswa.data[0].id };
    }
  }
  test.skip(true, 'Belum ada kelas dengan siswa aktif di tahun ajaran aktif');
  throw new Error('tidak terjangkau');
}

async function buatLokasiPkl(vokasi: Sesi): Promise<string> {
  const { kelasId, siswaId } = await kelasDanSiswaVokasi(vokasi);
  const res = await vokasi.ctx.post('/vokasi/api/pkl/lokasi', {
    headers: vokasi.h,
    data: {
      kelas_id: kelasId,
      siswa_id: siswaId,
      nama_perusahaan: `PT SQA Asal ${kode()}`,
      alamat: 'Jl. Uji SQA No. 1, Sigumpar',
      posisi: 'Teknisi',
      tanggal: '2026-07-15',
    },
  });
  const body = await harusStatus(res, 201, 'buat lokasi PKL');
  return body.data.id;
}

// =========================================================================
// 1. INPUT NILAI (BB-API-001 s.d. BB-API-013)
// =========================================================================
test.describe('1. Input Nilai', () => {
  test('BB-API-001: GET pengampu dibatasi pada guru yang sedang login', async ({ playwright }) => {
    const guru = await masuk(playwright, GURU_A_USER, GURU_A_PASS);
    const start = Date.now();
    const res = await guru.ctx.get('/guru/nilai/pengampu', { headers: guru.h });
    logResult('BB-API-001', res, Date.now() - start);
    const body = await harusStatus(res, 200);
    expect(body.success).toBe(true);
    expect(Array.isArray(body.data)).toBe(true);
    for (const p of body.data) {
      expect(p.mapel_id).toMatch(UUID_RE);
    }
  });

  test('BB-API-002: Request tanpa sesi atau role non-Guru Mapel ditolak', async ({ playwright }) => {
    const tamu = await konteksBaru(playwright);
    const start = Date.now();
    const res = await tamu.get('/guru/nilai/pengampu', { headers: { Accept: 'application/json' } });
    logResult('BB-API-002', res, Date.now() - start);
    expect(res.status()).toBe(401);

    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const resBk = await bk.ctx.get('/guru/nilai/pengampu', { headers: bk.h });
    expect(resBk.status()).toBe(403);
  });

  test('BB-API-003: GET tabel pengampu milik guru lain ditolak', async ({ playwright }) => {
    // Seed demo hanya punya satu Guru Mapel; Guru B harus dibuat TU dan diisi lewat env.
    test.skip(!process.env.GURU_B_USER, 'Set GURU_B_USER/GURU_B_PASS (akun Guru Mapel kedua) untuk menjalankan test ini');
    const guruA = await masuk(playwright, GURU_A_USER, GURU_A_PASS);
    const p = await pengampuPertama(guruA);
    const guruB = await masuk(playwright, GURU_B_USER, GURU_B_PASS);
    const start = Date.now();
    const res = await guruB.ctx.get(`/guru/nilai/pengampu/${p.mapel_id}?semester=${SEMESTER}`, { headers: guruB.h });
    logResult('BB-API-003', res, Date.now() - start);
    // Aplikasi sengaja menjawab 404 supaya keberadaan data guru lain tidak bocor.
    expect([403, 404]).toContain(res.status());
  });

  test('BB-API-004: PUT nilai menerima nilai batas 0 dan 100', async ({ playwright }) => {
    const guru = await masuk(playwright, GURU_A_USER, GURU_A_PASS);
    const p = await pengampuPertama(guru);
    const [s] = await siswaPengampu(guru, p.mapel_id);
    try {
      const start = Date.now();
      const res = await guru.ctx.put(`/guru/nilai/pengampu/${p.mapel_id}`, {
        headers: guru.h,
        data: { semester: SEMESTER, nilai: [{ siswa_id: s.siswa_id, tugas: 0, kuis: 100 }] },
      });
      logResult('BB-API-004', res, Date.now() - start);
      const body = await harusStatus(res, 200);
      const baris = body.data.find((b: Json) => b.siswa_id === s.siswa_id);
      expect(baris.tugas).toBe(0);
      expect(baris.kuis).toBe(100);
    } finally {
      // Kembalikan nilai semula supaya data demo tidak berubah.
      await guru.ctx.put(`/guru/nilai/pengampu/${p.mapel_id}`, {
        headers: guru.h,
        data: { semester: SEMESTER, nilai: [{ siswa_id: s.siswa_id, tugas: s.tugas, kuis: s.kuis }] },
      });
    }
  });

  test('BB-API-005: PUT nilai menolak -1/101 dan tidak menyimpan batch sebagian', async ({ playwright }) => {
    const guru = await masuk(playwright, GURU_A_USER, GURU_A_PASS);
    const p = await pengampuPertama(guru);
    const siswa = await siswaPengampu(guru, p.mapel_id);
    const s0 = siswa[0];
    const tugasBaru = s0.tugas === 77 ? 78 : 77;

    const start = Date.now();
    const r101 = await guru.ctx.put(`/guru/nilai/pengampu/${p.mapel_id}`, {
      headers: guru.h,
      data: { semester: SEMESTER, nilai: [{ siswa_id: s0.siswa_id, kuis: 101 }] },
    });
    logResult('BB-API-005', r101, Date.now() - start);
    await harusStatus(r101, 400, 'nilai 101');

    // Batch: baris 1 valid, baris terakhir -1. Seluruh batch harus ditolak, baris 1 tidak tersimpan.
    const batch = [{ siswa_id: s0.siswa_id, tugas: tugasBaru }];
    batch.push({ siswa_id: siswa.length > 1 ? siswa[1].siswa_id : UUID_ACAK, tugas: -1 });
    const rBatch = await guru.ctx.put(`/guru/nilai/pengampu/${p.mapel_id}`, {
      headers: guru.h,
      data: { semester: SEMESTER, nilai: batch },
    });
    await harusStatus(rBatch, 400, 'batch berisi -1');

    const sesudah = await tabelNilai(guru, p.mapel_id);
    const baris = sesudah.siswa.find((b: Json) => b.siswa_id === s0.siswa_id);
    expect(baris.tugas, 'nilai baris valid tidak boleh ikut tersimpan').toBe(s0.tugas);
  });

  test('BB-API-006: PUT nilai mempertahankan komponen kosong sebagai null', async ({ playwright }) => {
    const guru = await masuk(playwright, GURU_A_USER, GURU_A_PASS);
    const p = await pengampuPertama(guru);
    const [s] = await siswaPengampu(guru, p.mapel_id);
    try {
      const start = Date.now();
      const res = await guru.ctx.put(`/guru/nilai/pengampu/${p.mapel_id}`, {
        headers: guru.h,
        data: { semester: SEMESTER, nilai: [{ siswa_id: s.siswa_id, tugas: 85, kuis: null }] },
      });
      logResult('BB-API-006', res, Date.now() - start);
      const body = await harusStatus(res, 200);
      const baris = body.data.find((b: Json) => b.siswa_id === s.siswa_id);
      expect(baris.tugas).toBe(85);
      expect(baris.kuis, 'komponen kosong harus null, bukan 0').toBeNull();
    } finally {
      await guru.ctx.put(`/guru/nilai/pengampu/${p.mapel_id}`, {
        headers: guru.h,
        data: { semester: SEMESTER, nilai: [{ siswa_id: s.siswa_id, tugas: s.tugas, kuis: s.kuis }] },
      });
    }
  });

  test('BB-API-007: PUT bobot menerima total 100 serta menolak 99 dan 101', async ({ playwright }) => {
    const guru = await masuk(playwright, GURU_A_USER, GURU_A_PASS);
    const p = await pengampuPertama(guru);
    const semula = (await tabelNilai(guru, p.mapel_id)).bobot;
    const url = `/guru/nilai/pengampu/${p.mapel_id}/bobot`;
    const bobot = {
      semester: SEMESTER,
      bobot_harian: 10, bobot_tugas: 10, bobot_kuis: 10, bobot_uts: 20, bobot_uas: 25, bobot_praktik: 15, bobot_perilaku: 10,
    };

    try {
      const start = Date.now();
      const rValid = await guru.ctx.put(url, { headers: guru.h, data: bobot });
      logResult('BB-API-007', rValid, Date.now() - start);
      await harusStatus(rValid, 200, 'bobot total 100');
      await harusStatus(await guru.ctx.put(url, { headers: guru.h, data: { ...bobot, bobot_tugas: 9 } }), 400, 'bobot total 99');
      await harusStatus(await guru.ctx.put(url, { headers: guru.h, data: { ...bobot, bobot_tugas: 11 } }), 400, 'bobot total 101');
    } finally {
      await guru.ctx.put(url, { headers: guru.h, data: { semester: SEMESTER, ...semula } });
    }
  });

  test('BB-API-008: GET tabel pengampu tanpa setting menampilkan bobot default', async ({ playwright }) => {
    const guru = await masuk(playwright, GURU_A_USER, GURU_A_PASS);
    const p = await pengampuPertama(guru);
    const start = Date.now();
    const res = await guru.ctx.get(`/guru/nilai/pengampu/${p.mapel_id}?semester=${SEMESTER}`, { headers: guru.h });
    logResult('BB-API-008', res, Date.now() - start);
    const body = await harusStatus(res, 200);
    const b = body.data.bobot;
    const kunci = ['bobot_harian', 'bobot_tugas', 'bobot_kuis', 'bobot_uts', 'bobot_uas', 'bobot_praktik', 'bobot_perilaku'];
    for (const k of kunci) expect(typeof b[k]).toBe('number');
    const total = kunci.reduce((n, k) => n + Number(b[k]), 0);
    expect(Math.round(total)).toBe(100);
    expect(typeof body.data.bobot_default).toBe('boolean');
  });

  test('BB-API-009: PUT konversi perilaku menolak field kosong dan urutan tidak valid', async ({ playwright }) => {
    const guru = await masuk(playwright, GURU_A_USER, GURU_A_PASS);
    const p = await pengampuPertama(guru);
    const url = `/guru/nilai/pengampu/${p.mapel_id}/konversi-perilaku`;
    const start = Date.now();
    const rUrutan = await guru.ctx.put(url, { headers: guru.h, data: { A: 80, B: 85, C: 70, D: 60, E: 50 } });
    logResult('BB-API-009', rUrutan, Date.now() - start);
    await harusStatus(rUrutan, 400, 'B lebih tinggi dari A');
    await harusStatus(await guru.ctx.put(url, { headers: guru.h, data: { A: 90, B: '', C: 70, D: 60, E: 50 } }), 400, 'B kosong');
  });

  test('BB-API-010: POST penilaian harian membuat data dengan nomor otomatis', async ({ playwright }) => {
    const guru = await masuk(playwright, GURU_A_USER, GURU_A_PASS);
    const p = await pengampuPertama(guru);
    const start = Date.now();
    const res = await guru.ctx.post(`/guru/nilai/pengampu/${p.mapel_id}/harian`, {
      headers: guru.h,
      data: { semester: SEMESTER, jenis: 'ulangan_harian', tanggal: '2026-12-18', judul: `API-SQA-Harian-${kode()}` },
    });
    logResult('BB-API-010', res, Date.now() - start);
    const body = await harusStatus(res, 201);
    try {
      expect(body.data.kode).toMatch(/^P\d+$/);
      expect(body.data.kode).toBe(`P${body.data.urutan}`);
    } finally {
      await hapusHarian(guru, body.data.id);
    }
  });

  test('BB-API-011: PUT penilaian harian memperbarui data', async ({ playwright }) => {
    const guru = await masuk(playwright, GURU_A_USER, GURU_A_PASS);
    const p = await pengampuPertama(guru);
    const h = await buatHarian(guru, p.mapel_id);
    try {
      const start = Date.now();
      const res = await guru.ctx.put(`/guru/nilai/harian/${h.id}`, {
        headers: guru.h,
        data: { judul: 'API-SQA-Harian-Updated', jenis: 'kuis', tanggal: '2026-12-19' },
      });
      logResult('BB-API-011', res, Date.now() - start);
      const body = await harusStatus(res, 200);
      expect(body.data.judul).toBe('API-SQA-Harian-Updated');
      expect(body.data.jenis).toBe('kuis');

      await harusStatus(await guru.ctx.put(`/guru/nilai/harian/${h.id}`, { headers: guru.h, data: { jenis: 'UH' } }), 400, 'jenis tidak valid');
    } finally {
      await hapusHarian(guru, h.id);
    }
  });

  test('BB-API-012: DELETE penilaian harian menghapus data', async ({ playwright }) => {
    const guru = await masuk(playwright, GURU_A_USER, GURU_A_PASS);
    const p = await pengampuPertama(guru);
    const h = await buatHarian(guru, p.mapel_id);
    const start = Date.now();
    const res = await guru.ctx.delete(`/guru/nilai/harian/${h.id}`, { headers: guru.h });
    logResult('BB-API-012', res, Date.now() - start);
    await harusStatus(res, 200);
    expect((await guru.ctx.get(`/guru/nilai/harian/${h.id}`, { headers: guru.h })).status()).toBe(404);
  });

  test('BB-API-013: GET riwayat perubahan nilai pengampu', async ({ playwright }) => {
    const guru = await masuk(playwright, GURU_A_USER, GURU_A_PASS);
    const p = await pengampuPertama(guru);
    const start = Date.now();
    const res = await guru.ctx.get(`/guru/nilai/pengampu/${p.mapel_id}/riwayat?semester=${SEMESTER}`, { headers: guru.h });
    logResult('BB-API-013', res, Date.now() - start);
    const body = await harusStatus(res, 200);
    expect(Array.isArray(body.data.siswa)).toBe(true);
    for (const s of body.data.siswa) expect(typeof s.jumlah_perubahan).toBe('number');
  });
});

// =========================================================================
// 2. BK UMUM (BB-API-014 s.d. BB-API-018)
// =========================================================================
test.describe('2. BK Umum', () => {
  test('BB-API-014: POST lampiran oleh role BK', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const [s] = await daftarSiswaBk(bk);
    const panggil = await buatPemanggilan(bk, s.siswa_id);
    try {
      const pdf = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');
      const start = Date.now();
      const res = await bk.ctx.post('/bk/api/lampiran', {
        headers: bk.h,
        multipart: { pemanggilan_id: panggil.id, file: { name: 'lampiran-sqa.pdf', mimeType: 'application/pdf', buffer: pdf } },
      });
      logResult('BB-API-014', res, Date.now() - start);
      const body = await harusStatus(res, 201);
      expect(body.data.pemanggilan_id).toBe(panggil.id);
      expect(body.data.file_mime).toBe('application/pdf');

      const tanpaFile = await bk.ctx.post('/bk/api/lampiran', { headers: bk.h, multipart: { pemanggilan_id: panggil.id } });
      await harusStatus(tanpaFile, 400, 'tanpa file');
    } finally {
      await tutupPemanggilan(bk, panggil.id);
    }
  });

  test('BB-API-015: GET lampiran ditolak untuk guest/role non-BK', async ({ playwright }) => {
    const tamu = await konteksBaru(playwright);
    const start = Date.now();
    const res = await tamu.get(`/bk/api/lampiran/${UUID_ACAK}`, { headers: { Accept: 'application/json' } });
    logResult('BB-API-015', res, Date.now() - start);
    expect(res.status()).toBe(401);

    const wali = await masuk(playwright, WALI_USER, WALI_PASS);
    expect((await wali.ctx.get(`/bk/api/lampiran/${UUID_ACAK}`, { headers: wali.h })).status()).toBe(403);
  });

  test('BB-API-016: Akses baca data BK oleh Kepala Sekolah', async ({ playwright }) => {
    const kepsek = await masuk(playwright, KEPSEK_USER, KEPSEK_PASS);
    const start = Date.now();
    // Kepala Sekolah hanya boleh membaca pengajuan pengembalian, bukan catatan pemanggilan.
    const res = await kepsek.ctx.get('/bk/api/pengembalian', { headers: kepsek.h });
    logResult('BB-API-016', res, Date.now() - start);
    await harusStatus(res, 200, 'kepsek baca pengembalian');
    expect((await kepsek.ctx.get('/bk/api/pemanggilan', { headers: kepsek.h })).status()).toBe(403);
  });

  test('BB-API-017: Akses endpoint BK oleh Wali/Waka dibatasi', async ({ playwright }) => {
    for (const [user, pass] of [[WALI_USER, WALI_PASS], [WAKA_USER, WAKA_PASS]]) {
      const sesi = await masuk(playwright, user, pass);
      const start = Date.now();
      const res = await sesi.ctx.post('/bk/api/pemanggilan', {
        headers: sesi.h,
        data: { siswa_id: UUID_ACAK, tanggal_panggilan: '2026-12-28', kategori: 'lainnya', alasan: 'Uji akses' },
      });
      logResult(`BB-API-017 (${user})`, res, Date.now() - start);
      expect(res.status()).toBe(403);
    }
  });

  test('BB-API-018: GET pemanggilan, pendampingan, dan pengembalian sesuai izin', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const start = Date.now();
    const r1 = await bk.ctx.get('/bk/api/pemanggilan', { headers: bk.h });
    const r2 = await bk.ctx.get('/bk/api/pendampingan', { headers: bk.h });
    const r3 = await bk.ctx.get('/bk/api/pengembalian', { headers: bk.h });
    logResult('BB-API-018', r1, Date.now() - start);
    expect(r1.status()).toBe(200);
    expect(r2.status()).toBe(200);
    expect(r3.status()).toBe(200);
  });
});

// =========================================================================
// 3. BK: PEMANGGILAN ORANG TUA (BB-API-019 s.d. BB-API-026)
// =========================================================================
test.describe('3. BK: Pemanggilan Orang Tua', () => {
  test('BB-API-019: GET daftar & detail siswa oleh Guru BK', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const [s] = await daftarSiswaBk(bk);
    const start = Date.now();
    const res = await bk.ctx.get(`/bk/api/siswa/${s.siswa_id}`, { headers: bk.h });
    logResult('BB-API-019', res, Date.now() - start);
    const body = await harusStatus(res, 200);
    expect(body.data.siswa_id).toBe(s.siswa_id);
    expect(body.data.nama_lengkap).toBe(s.nama_lengkap);
  });

  test('BB-API-020: POST pemanggilan orang tua valid', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const [s] = await daftarSiswaBk(bk);
    const start = Date.now();
    const res = await bk.ctx.post('/bk/api/pemanggilan', {
      headers: bk.h,
      data: { siswa_id: s.siswa_id, tanggal_panggilan: '2026-12-28', jam: '09:00', kategori: 'kedisiplinan', alasan: 'Uji SQA Pemanggilan' },
    });
    logResult('BB-API-020', res, Date.now() - start);
    const body = await harusStatus(res, 201);
    try {
      expect(body.data.id).toMatch(UUID_RE);
      expect(body.data.status).toBe('dijadwalkan');
    } finally {
      await tutupPemanggilan(bk, body.data.id);
    }
  });

  test('BB-API-021: POST & GET daftar pemanggilan orang tua', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const [s] = await daftarSiswaBk(bk);
    const panggil = await buatPemanggilan(bk, s.siswa_id);
    try {
      const start = Date.now();
      const res = await bk.ctx.get(`/bk/api/pemanggilan?siswa_id=${s.siswa_id}&batas=200`, { headers: bk.h });
      logResult('BB-API-021', res, Date.now() - start);
      const body = await harusStatus(res, 200);
      expect(body.data.map((p: Json) => p.id)).toContain(panggil.id);
    } finally {
      await tutupPemanggilan(bk, panggil.id);
    }
  });

  test('BB-API-022: PUT update data pemanggilan orang tua', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const [s] = await daftarSiswaBk(bk);
    const panggil = await buatPemanggilan(bk, s.siswa_id);
    try {
      const start = Date.now();
      const rHadir = await bk.ctx.put(`/bk/api/pemanggilan/${panggil.id}`, { headers: bk.h, data: { status: 'hadir', tempat: 'Ruang BK' } });
      logResult('BB-API-022', rHadir, Date.now() - start);
      expect((await harusStatus(rHadir, 200, 'dijadwalkan -> hadir')).data.status).toBe('hadir');

      const rSelesai = await bk.ctx.put(`/bk/api/pemanggilan/${panggil.id}`, {
        headers: bk.h,
        data: { status: 'selesai', hasil_pertemuan: 'Update BB-API-022' },
      });
      expect((await harusStatus(rSelesai, 200, 'hadir -> selesai')).data.status).toBe('selesai');
    } finally {
      await tutupPemanggilan(bk, panggil.id);
    }
  });

  test('BB-API-023: PUT update pemanggilan variasi status', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const [s] = await daftarSiswaBk(bk);
    const panggil = await buatPemanggilan(bk, s.siswa_id);
    try {
      const start = Date.now();
      // Lompat dijadwalkan -> selesai tidak boleh.
      const rLompat = await bk.ctx.put(`/bk/api/pemanggilan/${panggil.id}`, {
        headers: bk.h,
        data: { status: 'selesai', hasil_pertemuan: 'Lompat status' },
      });
      logResult('BB-API-023', rLompat, Date.now() - start);
      await harusStatus(rLompat, 409, 'dijadwalkan -> selesai');

      // Jadwal ulang wajib dengan tanggal baru.
      await harusStatus(await bk.ctx.put(`/bk/api/pemanggilan/${panggil.id}`, { headers: bk.h, data: { status: 'dijadwal_ulang' } }), 400, 'jadwal ulang tanpa tanggal');
      const rUlang = await bk.ctx.put(`/bk/api/pemanggilan/${panggil.id}`, {
        headers: bk.h,
        data: { status: 'dijadwal_ulang', tanggal_panggilan: '2026-12-30' },
      });
      expect((await harusStatus(rUlang, 200, 'jadwal ulang')).data.status).toBe('dijadwal_ulang');
    } finally {
      await tutupPemanggilan(bk, panggil.id);
    }
  });

  test('BB-API-024: PUT pemanggilan payload invalid/negatif', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const [s] = await daftarSiswaBk(bk);
    const panggil = await buatPemanggilan(bk, s.siswa_id);
    try {
      const start = Date.now();
      const res = await bk.ctx.put(`/bk/api/pemanggilan/${panggil.id}`, { headers: bk.h, data: { tanggal_panggilan: 'format-salah' } });
      logResult('BB-API-024', res, Date.now() - start);
      await harusStatus(res, 400, 'tanggal salah');
      await harusStatus(await bk.ctx.put(`/bk/api/pemanggilan/${panggil.id}`, { headers: bk.h, data: { jam: '25:99' } }), 400, 'jam salah');
      await harusStatus(await bk.ctx.put(`/bk/api/pemanggilan/${UUID_ACAK}`, { headers: bk.h, data: { tempat: 'X' } }), 404, 'id tidak ada');
    } finally {
      await tutupPemanggilan(bk, panggil.id);
    }
  });

  test('BB-API-025: GET daftar pemanggilan orang tua', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await bk.ctx.get('/bk/api/pemanggilan', { headers: bk.h });
    logResult('BB-API-025', res, Date.now() - start);
    const body = await harusStatus(res, 200);
    expect(Array.isArray(body.data)).toBe(true);
    expect(body.paging).toBeTruthy();
  });

  test('BB-API-026: POST pemanggilan payload kosong ditolak', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await bk.ctx.post('/bk/api/pemanggilan', { headers: bk.h, data: {} });
    logResult('BB-API-026', res, Date.now() - start);
    await harusStatus(res, 400);
  });
});

// =========================================================================
// 4. BK: PENDAMPINGAN & PEMBINAAN ORTU (BB-API-027 s.d. BB-API-032)
// =========================================================================
test.describe('4. BK: Pendampingan & Pembinaan Ortu', () => {
  test('BB-API-027: POST & GET detail pendampingan', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const [s] = await daftarSiswaBk(bk);
    const start = Date.now();
    const res = await bk.ctx.post('/bk/api/pendampingan', {
      headers: bk.h,
      data: { siswa_id: s.siswa_id, jenis: 'pendampingan', tanggal: '2026-12-20', topik: 'Pendampingan SQA' },
    });
    logResult('BB-API-027', res, Date.now() - start);
    const body = await harusStatus(res, 201);
    try {
      expect(body.data.status).toBe('masih_berjalan');
      const detail = await harusStatus(await bk.ctx.get(`/bk/api/pendampingan/${body.data.id}`, { headers: bk.h }), 200, 'detail');
      expect(detail.data.id).toBe(body.data.id);
    } finally {
      await tutupPendampingan(bk, body.data.id);
    }
  });

  test('BB-API-028: POST pendampingan payload kosong/invalid ditolak', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const [s] = await daftarSiswaBk(bk);
    const start = Date.now();
    const res = await bk.ctx.post('/bk/api/pendampingan', { headers: bk.h, data: {} });
    logResult('BB-API-028', res, Date.now() - start);
    await harusStatus(res, 400, 'payload kosong');
    const rJenis = await bk.ctx.post('/bk/api/pendampingan', {
      headers: bk.h,
      data: { siswa_id: s.siswa_id, jenis: 'konseling', tanggal: '2026-12-20', topik: 'Jenis salah' },
    });
    await harusStatus(rJenis, 400, 'jenis tidak valid');
  });

  test('BB-API-029: GET daftar pendampingan', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await bk.ctx.get('/bk/api/pendampingan', { headers: bk.h });
    logResult('BB-API-029', res, Date.now() - start);
    const body = await harusStatus(res, 200);
    expect(Array.isArray(body.data)).toBe(true);
  });

  test('BB-API-030: PUT update pendampingan', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const [s] = await daftarSiswaBk(bk);
    const d = await buatPendampingan(bk, s.siswa_id);
    try {
      const start = Date.now();
      const res = await bk.ctx.put(`/bk/api/pendampingan/${d.id}`, { headers: bk.h, data: { topik: 'Update BB-API-030' } });
      logResult('BB-API-030', res, Date.now() - start);
      expect((await harusStatus(res, 200)).data.topik).toBe('Update BB-API-030');

      await harusStatus(await bk.ctx.put(`/bk/api/pendampingan/${d.id}`, { headers: bk.h, data: { status: 'selesai' } }), 400, 'selesai tanpa hasil');
      const rSelesai = await bk.ctx.put(`/bk/api/pendampingan/${d.id}`, { headers: bk.h, data: { status: 'selesai', hasil: 'Siswa membaik' } });
      expect((await harusStatus(rSelesai, 200, 'selesai dengan hasil')).data.status).toBe('selesai');
    } finally {
      await tutupPendampingan(bk, d.id);
    }
  });

  test('BB-API-031: PUT update pendampingan invalid/negatif', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const [s] = await daftarSiswaBk(bk);
    const d = await buatPendampingan(bk, s.siswa_id);
    try {
      const start = Date.now();
      const res = await bk.ctx.put(`/bk/api/pendampingan/${d.id}`, { headers: bk.h, data: { tanggal: 'invalid-date' } });
      logResult('BB-API-031', res, Date.now() - start);
      await harusStatus(res, 400, 'tanggal salah');
      await harusStatus(await bk.ctx.put(`/bk/api/pendampingan/${d.id}`, { headers: bk.h, data: { sesi_ke: -1 } }), 400, 'sesi_ke negatif');
    } finally {
      await tutupPendampingan(bk, d.id);
    }
  });

  test('BB-API-032: GET daftar pendampingan filter/list', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await bk.ctx.get('/bk/api/pendampingan?status=masih_berjalan&jenis=pendampingan', { headers: bk.h });
    logResult('BB-API-032', res, Date.now() - start);
    const body = await harusStatus(res, 200);
    for (const d of body.data) expect(d.status).toBe('masih_berjalan');
    await harusStatus(await bk.ctx.get('/bk/api/pendampingan?status=ngawur', { headers: bk.h }), 400, 'filter status salah');
  });
});

// =========================================================================
// 5. BK: PENGEMBALIAN SISWA (BB-API-033 s.d. BB-API-039)
// =========================================================================
test.describe('5. BK: Pengembalian Siswa', () => {
  test('BB-API-033: POST pengajuan pengembalian siswa', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const kepsek = await masuk(playwright, KEPSEK_USER, KEPSEK_PASS);
    const start = Date.now();
    const p = await ajukanPengembalian(bk);
    console.log({ tc: 'BB-API-033', id: p.id, durationMs: Date.now() - start });
    try {
      expect(p.status).toBe('diajukan');
      expect(p.jenis).toBe('sementara');
    } finally {
      await tutupPengembalian(bk, kepsek, p.id);
    }
  });

  test('BB-API-034: GET detail pengembalian siswa', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const kepsek = await masuk(playwright, KEPSEK_USER, KEPSEK_PASS);
    const p = await ajukanPengembalian(bk);
    try {
      const start = Date.now();
      const res = await bk.ctx.get(`/bk/api/pengembalian/${p.id}`, { headers: bk.h });
      logResult('BB-API-034', res, Date.now() - start);
      expect((await harusStatus(res, 200)).data.id).toBe(p.id);
      await harusStatus(await bk.ctx.get(`/bk/api/pengembalian/${UUID_ACAK}`, { headers: bk.h }), 404, 'id tidak ada');
    } finally {
      await tutupPengembalian(bk, kepsek, p.id);
    }
  });

  test('BB-API-035: POST pengembalian payload invalid ditolak', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const [s] = await daftarSiswaBk(bk);
    const start = Date.now();
    const res = await bk.ctx.post('/bk/api/pengembalian', { headers: bk.h, data: {} });
    logResult('BB-API-035', res, Date.now() - start);
    await harusStatus(res, 400, 'payload kosong');
    const rTanpaTanggal = await bk.ctx.post('/bk/api/pengembalian', {
      headers: bk.h,
      data: { siswa_id: s.siswa_id, jenis: 'sementara', alasan: 'Tanpa periode' },
    });
    await harusStatus(rTanpaTanggal, 400, 'sementara tanpa tanggal');
  });

  test('BB-API-036: PUT update pengembalian siswa', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const kepsek = await masuk(playwright, KEPSEK_USER, KEPSEK_PASS);
    const p = await ajukanPengembalian(bk);
    try {
      const start = Date.now();
      const res = await bk.ctx.put(`/bk/api/pengembalian/${p.id}`, { headers: bk.h, data: { alasan: 'Alasan Update SQA' } });
      logResult('BB-API-036', res, Date.now() - start);
      expect((await harusStatus(res, 200)).data.alasan).toBe('Alasan Update SQA');
    } finally {
      await tutupPengembalian(bk, kepsek, p.id);
    }
  });

  test('BB-API-037: GET daftar pengembalian siswa', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await bk.ctx.get('/bk/api/pengembalian', { headers: bk.h });
    logResult('BB-API-037', res, Date.now() - start);
    const body = await harusStatus(res, 200);
    expect(Array.isArray(body.data)).toBe(true);
  });

  test('BB-API-038: GET riwayat pengembalian siswa', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const kepsek = await masuk(playwright, KEPSEK_USER, KEPSEK_PASS);
    const p = await ajukanPengembalian(bk);
    try {
      const start = Date.now();
      const res = await bk.ctx.get(`/bk/api/pengembalian/${p.id}/riwayat`, { headers: bk.h });
      logResult('BB-API-038', res, Date.now() - start);
      const body = await harusStatus(res, 200);
      expect(Array.isArray(body.data)).toBe(true);
      expect(body.data.length, 'pengajuan baru harus tercatat di riwayat').toBeGreaterThan(0);
    } finally {
      await tutupPengembalian(bk, kepsek, p.id);
    }
  });

  test('BB-API-039: POST selesaikan pengembalian siswa', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const kepsek = await masuk(playwright, KEPSEK_USER, KEPSEK_PASS);
    const p = await ajukanPengembalian(bk);
    try {
      // Belum disetujui -> belum boleh diselesaikan.
      await harusStatus(await bk.ctx.post(`/bk/api/pengembalian/${p.id}/selesai`, { headers: bk.h }), 409, 'selesai saat masih diajukan');

      const setuju = await kepsek.ctx.post(`/bk/api/pengembalian/${p.id}/keputusan`, {
        headers: kepsek.h,
        data: { keputusan: 'disetujui', catatan_keputusan: 'Disetujui untuk uji BB-API-039' },
      });
      await harusStatus(setuju, 200, 'kepsek setuju');

      const start = Date.now();
      const res = await bk.ctx.post(`/bk/api/pengembalian/${p.id}/selesai`, { headers: bk.h });
      logResult('BB-API-039', res, Date.now() - start);
      expect((await harusStatus(res, 200)).data.status).toBe('selesai');
    } finally {
      await tutupPengembalian(bk, kepsek, p.id);
    }
  });
});

// =========================================================================
// 6. BK: PERSETUJUAN KEPALA SEKOLAH (BB-API-040 s.d. BB-API-045)
// =========================================================================
test.describe('6. BK: Persetujuan Kepala Sekolah', () => {
  test('BB-API-040: POST keputusan disetujui oleh Kepala Sekolah', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const kepsek = await masuk(playwright, KEPSEK_USER, KEPSEK_PASS);
    const p = await ajukanPengembalian(bk);
    try {
      const start = Date.now();
      const res = await kepsek.ctx.post(`/bk/api/pengembalian/${p.id}/keputusan`, {
        headers: kepsek.h,
        data: { keputusan: 'disetujui', catatan_keputusan: 'Disetujui Kepsek SQA' },
      });
      logResult('BB-API-040', res, Date.now() - start);
      expect((await harusStatus(res, 200)).data.status).toBe('disetujui');
    } finally {
      await tutupPengembalian(bk, kepsek, p.id);
    }
  });

  test('BB-API-041: POST keputusan ditolak oleh Kepala Sekolah', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const kepsek = await masuk(playwright, KEPSEK_USER, KEPSEK_PASS);
    const p = await ajukanPengembalian(bk);
    try {
      const url = `/bk/api/pengembalian/${p.id}/keputusan`;
      // Penolakan wajib disertai catatan.
      await harusStatus(await kepsek.ctx.post(url, { headers: kepsek.h, data: { keputusan: 'ditolak' } }), 400, 'ditolak tanpa catatan');
      const start = Date.now();
      const res = await kepsek.ctx.post(url, { headers: kepsek.h, data: { keputusan: 'ditolak', catatan_keputusan: 'Perlu evaluasi lanjut' } });
      logResult('BB-API-041', res, Date.now() - start);
      expect((await harusStatus(res, 200)).data.status).toBe('ditolak');
    } finally {
      await tutupPengembalian(bk, kepsek, p.id);
    }
  });

  test('BB-API-042: POST keputusan payload kosong ditolak', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const kepsek = await masuk(playwright, KEPSEK_USER, KEPSEK_PASS);
    const p = await ajukanPengembalian(bk);
    try {
      const start = Date.now();
      const res = await kepsek.ctx.post(`/bk/api/pengembalian/${p.id}/keputusan`, { headers: kepsek.h, data: {} });
      logResult('BB-API-042', res, Date.now() - start);
      await harusStatus(res, 400);
    } finally {
      await tutupPengembalian(bk, kepsek, p.id);
    }
  });

  test('BB-API-043: POST keputusan ditolak untuk role Waka/Guru BK/lain', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const kepsek = await masuk(playwright, KEPSEK_USER, KEPSEK_PASS);
    const waka = await masuk(playwright, WAKA_USER, WAKA_PASS);
    const p = await ajukanPengembalian(bk);
    try {
      const url = `/bk/api/pengembalian/${p.id}/keputusan`;
      const data = { keputusan: 'disetujui', catatan_keputusan: 'Bukan kepsek' };
      const start = Date.now();
      const rWaka = await waka.ctx.post(url, { headers: waka.h, data });
      logResult('BB-API-043', rWaka, Date.now() - start);
      expect(rWaka.status(), 'Waka').toBe(403);
      expect((await bk.ctx.post(url, { headers: bk.h, data })).status(), 'Guru BK').toBe(403);
    } finally {
      await tutupPengembalian(bk, kepsek, p.id);
    }
  });

  test('BB-API-044: POST keputusan oleh Kepsek pengaju (self-approval check)', async ({ playwright }) => {
    // Butuh satu akun yang punya peran BK sekaligus Kepala Sekolah (tidak ada di seed demo).
    test.skip(!process.env.KEPSEK_BK_USER, 'Set KEPSEK_BK_USER/KEPSEK_BK_PASS (akun ber-peran BK + Kepala Sekolah) untuk menjalankan test ini');
    const sesi = await masuk(playwright, process.env.KEPSEK_BK_USER!, process.env.KEPSEK_BK_PASS ?? DEMO_PASSWORD);
    const kepsek = await masuk(playwright, KEPSEK_USER, KEPSEK_PASS);
    const p = await ajukanPengembalian(sesi);
    try {
      const start = Date.now();
      const res = await sesi.ctx.post(`/bk/api/pengembalian/${p.id}/keputusan`, {
        headers: sesi.h,
        data: { keputusan: 'disetujui', catatan_keputusan: 'Uji self-approval' },
      });
      logResult('BB-API-044', res, Date.now() - start);
      expect(res.status()).toBe(403);
    } finally {
      await tutupPengembalian(sesi, kepsek, p.id);
    }
  });

  test('BB-API-045: POST keputusan status transisi tidak valid', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const kepsek = await masuk(playwright, KEPSEK_USER, KEPSEK_PASS);
    const p = await ajukanPengembalian(bk);
    try {
      const url = `/bk/api/pengembalian/${p.id}/keputusan`;
      const start = Date.now();
      const rNgawur = await kepsek.ctx.post(url, { headers: kepsek.h, data: { keputusan: 'status_invalid' } });
      logResult('BB-API-045', rNgawur, Date.now() - start);
      await harusStatus(rNgawur, 400, 'keputusan tidak dikenal');

      await harusStatus(await kepsek.ctx.post(url, { headers: kepsek.h, data: { keputusan: 'ditolak', catatan_keputusan: 'Tolak dulu' } }), 200, 'tolak');
      // Sudah ditolak -> tidak bisa diputuskan ulang.
      await harusStatus(await kepsek.ctx.post(url, { headers: kepsek.h, data: { keputusan: 'disetujui' } }), 409, 'putuskan ulang');
    } finally {
      await tutupPengembalian(bk, kepsek, p.id);
    }
  });
});

// =========================================================================
// 7. BK: CETAK SURAT (BB-API-046 s.d. BB-API-056 & BB-API-065)
// =========================================================================
test.describe('7. BK: Cetak Surat dari Template', () => {
  test('BB-API-046: GET pratinjau surat oleh Guru BK', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const [s] = await daftarSiswaBk(bk);
    const panggil = await buatPemanggilan(bk, s.siswa_id);
    try {
      const start = Date.now();
      const res = await bk.ctx.get(`/bk/api/surat/pratinjau?pemanggilan_id=${panggil.id}`, { headers: bk.h });
      logResult('BB-API-046', res, Date.now() - start);
      const body = await harusStatus(res, 200);
      expect(body.data.siswa.siswa_id).toBe(s.siswa_id);
      await harusStatus(await bk.ctx.get('/bk/api/surat/pratinjau', { headers: bk.h }), 400, 'tanpa induk');
    } finally {
      await tutupPemanggilan(bk, panggil.id);
    }
  });

  test('BB-API-047: GET pratinjau dan daftar surat', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await bk.ctx.get('/bk/api/surat', { headers: bk.h });
    logResult('BB-API-047', res, Date.now() - start);
    const body = await harusStatus(res, 200);
    expect(Array.isArray(body.data)).toBe(true);
  });

  test('BB-API-048: POST buat surat baru oleh Guru BK', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const [s] = await daftarSiswaBk(bk);
    const panggil = await buatPemanggilan(bk, s.siswa_id);
    try {
      const start = Date.now();
      const res = await terbitkanSurat(bk, { pemanggilan_id: panggil.id }, `SQA/048/${kode()}`);
      logResult('BB-API-048', res, Date.now() - start);
      const body = await harusStatus(res, 201);
      expect(body.data.baru).toBe(true);
      expect(body.data.pemanggilan_id).toBe(panggil.id);
    } finally {
      await tutupPemanggilan(bk, panggil.id);
    }
  });

  test('BB-API-049: GET detail surat berdasarkan ID', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const [s] = await daftarSiswaBk(bk);
    const panggil = await buatPemanggilan(bk, s.siswa_id);
    try {
      const surat = await harusStatus(await terbitkanSurat(bk, { pemanggilan_id: panggil.id }, `SQA/049/${kode()}`), 201, 'terbitkan');
      const start = Date.now();
      const res = await bk.ctx.get(`/bk/api/surat/${surat.data.id}`, { headers: bk.h });
      logResult('BB-API-049', res, Date.now() - start);
      await harusStatus(res, 200);
      await harusStatus(await bk.ctx.get(`/bk/api/surat/${UUID_ACAK}`, { headers: bk.h }), 404, 'id tidak ada');
    } finally {
      await tutupPemanggilan(bk, panggil.id);
    }
  });

  test('BB-API-050: POST surat payload kosong ditolak', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await bk.ctx.post('/bk/api/surat', { headers: bk.h, data: {} });
    logResult('BB-API-050', res, Date.now() - start);
    await harusStatus(res, 400);
  });

  test('BB-API-051: Akses pratinjau & POST surat ditolak untuk role non-BK', async ({ playwright }) => {
    const waka = await masuk(playwright, WAKA_USER, WAKA_PASS);
    const start = Date.now();
    const res = await waka.ctx.post('/bk/api/surat', {
      headers: waka.h,
      data: { pemanggilan_id: UUID_ACAK, tanggal_surat: '2026-12-20', nomor_surat: 'SQA/051' },
    });
    logResult('BB-API-051', res, Date.now() - start);
    expect(res.status()).toBe(403);
    expect((await waka.ctx.get(`/bk/api/surat/pratinjau?pemanggilan_id=${UUID_ACAK}`, { headers: waka.h })).status()).toBe(403);
  });

  test('BB-API-052: POST surat jenis tidak valid ditolak', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const [s] = await daftarSiswaBk(bk);
    const panggil = await buatPemanggilan(bk, s.siswa_id);
    try {
      // Jenis surat ditentukan oleh induknya; dua induk sekaligus atau ID asal-asalan harus ditolak.
      const start = Date.now();
      const rDua = await terbitkanSurat(bk, { pemanggilan_id: panggil.id, pendampingan_id: panggil.id }, `SQA/052/${kode()}`);
      logResult('BB-API-052', rDua, Date.now() - start);
      await harusStatus(rDua, 400, 'dua induk');
      await harusStatus(await terbitkanSurat(bk, { pemanggilan_id: 'bukan-uuid' }, `SQA/052/${kode()}`), 400, 'id induk salah');
    } finally {
      await tutupPemanggilan(bk, panggil.id);
    }
  });

  test('BB-API-053: POST surat variasi data lengkap', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const [s] = await daftarSiswaBk(bk);
    const d = await buatPendampingan(bk, s.siswa_id);
    try {
      const start = Date.now();
      const res = await terbitkanSurat(bk, { pendampingan_id: d.id }, `SQA/053/${kode()}`);
      logResult('BB-API-053', res, Date.now() - start);
      const body = await harusStatus(res, 201);
      expect(body.data.pendampingan_id).toBe(d.id);
    } finally {
      await tutupPendampingan(bk, d.id);
    }
  });

  test('BB-API-054: POST orang tua siswa ditolak untuk role non-BK', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const [s] = await daftarSiswaBk(bk);
    const wali = await masuk(playwright, WALI_USER, WALI_PASS);
    const start = Date.now();
    const res = await wali.ctx.post(`/bk/api/siswa/${s.siswa_id}/orang-tua`, {
      headers: wali.h,
      data: { nama: 'Ortu Unauthorized', hubungan: 'ayah' },
    });
    logResult('BB-API-054', res, Date.now() - start);
    expect(res.status()).toBe(403);
  });

  test('BB-API-055: POST tambah orang tua siswa oleh Guru BK', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const [s] = await daftarSiswaBk(bk);
    const start = Date.now();
    const res = await bk.ctx.post(`/bk/api/siswa/${s.siswa_id}/orang-tua`, {
      headers: bk.h,
      data: { nama: 'Ortu SQA', hubungan: 'ayah', no_hp: '081234567890' },
    });
    logResult('BB-API-055', res, Date.now() - start);
    // 201 = baru dibuat, 200 = orang tua dengan nama & hubungan sama sudah ada.
    const body = await harusStatus(res, [200, 201]);
    expect(body.data.nama).toBe('Ortu SQA');
    const rHubungan = await bk.ctx.post(`/bk/api/siswa/${s.siswa_id}/orang-tua`, {
      headers: bk.h,
      data: { nama: 'Ortu SQA', hubungan: 'Paman' },
    });
    await harusStatus(rHubungan, 400, 'hubungan tidak valid');
  });

  test('BB-API-056: GET detail siswa termasuk data orang tua oleh Guru BK', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const [s] = await daftarSiswaBk(bk);
    const start = Date.now();
    const res = await bk.ctx.get(`/bk/api/siswa/${s.siswa_id}`, { headers: bk.h });
    logResult('BB-API-056', res, Date.now() - start);
    const body = await harusStatus(res, 200);
    expect(Array.isArray(body.data.orang_tua)).toBe(true);
    for (const o of body.data.orang_tua) expect(['ayah', 'ibu', 'wali']).toContain(o.hubungan);
  });
});

// =========================================================================
// 8. RIWAYAT PERPINDAHAN LOKASI PKL (BB-API-057 s.d. BB-API-060)
// =========================================================================
test.describe('8. Riwayat Perpindahan Lokasi PKL', () => {
  test('BB-API-057: GET daftar perpindahan PKL sesuai role', async ({ playwright }) => {
    const vokasi = await masuk(playwright, VOKASI_USER, VOKASI_PASS);
    const start = Date.now();
    const res = await vokasi.ctx.get('/vokasi/api/pkl/perpindahan', { headers: vokasi.h });
    logResult('BB-API-057', res, Date.now() - start);
    const body = await harusStatus(res, 200);
    expect(Array.isArray(body.data)).toBe(true);

    const bk = await masuk(playwright, BK_USER, BK_PASS);
    expect((await bk.ctx.get('/vokasi/api/pkl/perpindahan', { headers: bk.h })).status(), 'role non-vokasi').toBe(403);
  });

  test('BB-API-058: POST perpindahan PKL oleh Vokasi', async ({ playwright }) => {
    const vokasi = await masuk(playwright, VOKASI_USER, VOKASI_PASS);
    const asalId = await buatLokasiPkl(vokasi);
    const start = Date.now();
    const res = await vokasi.ctx.post('/vokasi/api/pkl/perpindahan', {
      headers: vokasi.h,
      data: {
        lokasi_asal_id: asalId,
        nama_perusahaan: `PT SQA Tujuan ${kode()}`,
        posisi: 'Teknisi Jaringan',
        alamat: 'Jl. Uji SQA No. 2, Balige',
        tanggal_pindah: '2026-08-01',
        disetujui_oleh: 'koordinator_pkl',
        alasan: 'Uji SQA Perpindahan PKL',
      },
    });
    logResult('BB-API-058', res, Date.now() - start);
    const body = await harusStatus(res, 201);
    expect(body.data.id).toMatch(UUID_RE);
  });

  test('BB-API-059: POST perpindahan PKL payload kosong ditolak', async ({ playwright }) => {
    const vokasi = await masuk(playwright, VOKASI_USER, VOKASI_PASS);
    const start = Date.now();
    const res = await vokasi.ctx.post('/vokasi/api/pkl/perpindahan', { headers: vokasi.h, data: {} });
    logResult('BB-API-059', res, Date.now() - start);
    await harusStatus(res, 400);
  });

  test('BB-API-060: DELETE lokasi PKL oleh Vokasi', async ({ playwright }) => {
    const vokasi = await masuk(playwright, VOKASI_USER, VOKASI_PASS);
    const lokasiId = await buatLokasiPkl(vokasi);
    const start = Date.now();
    const res = await vokasi.ctx.delete(`/vokasi/api/pkl/lokasi/${lokasiId}`, { headers: vokasi.h });
    logResult('BB-API-060', res, Date.now() - start);
    await harusStatus(res, 200);
    await harusStatus(await vokasi.ctx.delete(`/vokasi/api/pkl/lokasi/${lokasiId}`, { headers: vokasi.h }), 404, 'hapus ulang');
  });
});

// =========================================================================
// 9. KEAMANAN DATA, SPESIFIKASI REST API & BB-API-065
// =========================================================================
test.describe('9. Keamanan Data & Spesifikasi REST API', () => {
  test('BB-API-061: POST /api/auth/login tanpa Bearer token', async ({ playwright }) => {
    const ctx = await konteksBaru(playwright);
    const start = Date.now();
    const token = await loginBearer(ctx, BK_USER, BK_PASS);
    console.log({ tc: 'BB-API-061', hasToken: Boolean(token), durationMs: Date.now() - start });
    expect(token).toBeTruthy();

    const salah = await ctx.post('/api/auth/login', { headers: { Accept: 'application/json' }, data: { username: BK_USER, password: 'password-salah' } });
    expect(salah.status(), 'password salah').toBe(401);
  });

  test('BB-API-062: GET /api/student/bk/siswa dengan Bearer token valid', async ({ playwright }) => {
    const ctx = await konteksBaru(playwright);
    const token = await loginBearer(ctx, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await ctx.get('/api/student/bk/siswa', {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    });
    logResult('BB-API-062', res, Date.now() - start);
    const body = await harusStatus(res, 200);
    expect(Array.isArray(body.data)).toBe(true);
  });

  test('BB-API-063: GET /api/student/bk/siswa dengan token tidak valid ditolak', async ({ playwright }) => {
    const ctx = await konteksBaru(playwright);
    const start = Date.now();
    const res = await ctx.get('/api/student/bk/siswa', {
      headers: { Authorization: 'Bearer token_tidak_valid', Accept: 'application/json' },
    });
    logResult('BB-API-063', res, Date.now() - start);
    expect(res.status()).toBe(401);
    expect((await ctx.get('/api/student/bk/siswa', { headers: { Accept: 'application/json' } })).status(), 'tanpa token').toBe(401);
  });

  test('BB-API-064: Verifikasi Content-Type JSON pada endpoint representatif', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await bk.ctx.get('/bk/api/pemanggilan', { headers: bk.h });
    logResult('BB-API-064', res, Date.now() - start);
    expect(res.headers()['content-type']).toContain('application/json');
    const salah = await bk.ctx.post('/bk/api/pemanggilan', { headers: bk.h, data: {} });
    expect(salah.headers()['content-type'], 'jawaban error juga JSON').toContain('application/json');
  });

  test('BB-API-065: POST cetak surat validasi lanjutan oleh Guru BK', async ({ playwright }) => {
    const bk = await masuk(playwright, BK_USER, BK_PASS);
    const [s] = await daftarSiswaBk(bk);
    const a = await buatPemanggilan(bk, s.siswa_id);
    const b = await buatPemanggilan(bk, s.siswa_id);
    try {
      const nomor = `SQA/065/${kode()}`;
      await harusStatus(await terbitkanSurat(bk, { pemanggilan_id: a.id }, nomor), 201, 'surat pertama');

      // Surat yang sama diterbitkan ulang -> tidak diarsipkan dua kali.
      const ulang = await harusStatus(await terbitkanSurat(bk, { pemanggilan_id: a.id }, nomor), 200, 'terbit ulang');
      expect(ulang.data.baru).toBe(false);

      // Nomor yang sama untuk surat lain -> ditolak.
      const start = Date.now();
      const res = await terbitkanSurat(bk, { pemanggilan_id: b.id }, nomor);
      logResult('BB-API-065', res, Date.now() - start);
      await harusStatus(res, 409, 'nomor dipakai surat lain');

      // Tanpa nomor surat -> ditolak.
      const tanpaNomor = await bk.ctx.post('/bk/api/surat', { headers: bk.h, data: { pemanggilan_id: b.id, tanggal_surat: '2026-12-20' } });
      await harusStatus(tanpaNomor, 400, 'tanpa nomor');
    } finally {
      await tutupPemanggilan(bk, a.id);
      await tutupPemanggilan(bk, b.id);
    }
  });
});
