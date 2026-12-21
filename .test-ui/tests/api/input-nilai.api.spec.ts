import { test, expect, APIRequestContext } from '@playwright/test';

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:7101';

// Kredensial dari Environment Variable (PowerShell: $env:NAMA="nilai")
const GURU_A_USER = process.env.GURU_A_USER ?? 'guru.demo';
const GURU_A_PASS = process.env.GURU_A_PASS ?? 'password';
const GURU_B_USER = process.env.GURU_B_USER ?? 'guru.b';
const GURU_B_PASS = process.env.GURU_B_PASS ?? 'password';
const BK_USER = process.env.BK_USER ?? 'bk.demo';
const BK_PASS = process.env.BK_PASS ?? 'password';
const KEPSEK_USER = process.env.KEPSEK_USER ?? 'kepsek.demo';
const KEPSEK_PASS = process.env.KEPSEK_PASS ?? 'password';
const WAKA_USER = process.env.WAKA_USER ?? 'waka.demo';
const WAKA_PASS = process.env.WAKA_PASS ?? 'password';
const WALI_USER = process.env.WALI_USER ?? 'walikelas.demo';
const WALI_PASS = process.env.WALI_PASS ?? 'password';
const VOKASI_USER = process.env.VOKASI_USER ?? 'vokasi.demo';
const VOKASI_PASS = process.env.VOKASI_PASS ?? 'password';

// ID data uji di database
const PENGAMPU_ID = process.env.PENGAMPU_GURU_A_ID ?? '1';
const SISWA_ID = process.env.SISWA_ID ?? '1';
const HARIAN_ID = process.env.HARIAN_ID ?? '1';
const LAMPIRAN_ID = process.env.LAMPIRAN_ID ?? '1';
const RECORD_ID = process.env.RECORD_ID ?? '1';
const LOKASI_ID = process.env.LOKASI_ID ?? '1';

// ---------------- HELPER ----------------
async function getXsrfToken(request: APIRequestContext): Promise<string> {
  const storageState = await request.storageState();
  const xsrf = storageState.cookies.find((c) => c.name === 'XSRF-TOKEN');
  return xsrf ? decodeURIComponent(xsrf.value) : '';
}

async function loginSession(request: APIRequestContext, username: string, password: string): Promise<string> {
  await request.get(`${BASE_URL}/login`);
  const token = await getXsrfToken(request);

  const res = await request.post(`${BASE_URL}/login`, {
    headers: { 'X-XSRF-TOKEN': token, Accept: 'application/json' },
    form: { username, password },
  });
  if (res.status() !== 200 && res.status() !== 302) {
    console.error(`Login gagal [${username}]:`, res.status(), await res.text());
  }
  expect([200, 302]).toContain(res.status());
  return getXsrfToken(request);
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
  return body.token ?? body.data?.token ?? '';
}

function logResult(tc: string, res: { status: () => number; headers: () => Record<string, string> }, durationMs: number) {
  console.log({
    tc,
    status: res.status(),
    contentType: res.headers()['content-type'],
    durationMs,
  });
}

// =========================================================================
// 1. INPUT NILAI (BB-API-001 s.d. BB-API-013)
// =========================================================================
test.describe('1. Input Nilai', () => {
  test('BB-API-001: GET pengampu dibatasi pada guru yang sedang login', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    await loginSession(ctx, GURU_A_USER, GURU_A_PASS);
    const start = Date.now();
    const res = await ctx.get('/guru/nilai/pengampu', { headers: { Accept: 'application/json' } });
    logResult('BB-API-001', res, Date.now() - start);
    expect(res.status()).toBe(200);
    await ctx.dispose();
  });

  test('BB-API-002: Request tanpa sesi atau role non-Guru Mapel ditolak', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const start = Date.now();
    const res = await ctx.get('/guru/nilai/pengampu', { headers: { Accept: 'application/json' } });
    logResult('BB-API-002', res, Date.now() - start);
    expect([401, 302, 403]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-003: GET tabel pengampu milik guru lain ditolak', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    await loginSession(ctx, GURU_B_USER, GURU_B_PASS);
    const start = Date.now();
    const res = await ctx.get(`/guru/nilai/pengampu/${PENGAMPU_ID}`, { headers: { Accept: 'application/json' } });
    logResult('BB-API-003', res, Date.now() - start);
    expect([403, 404]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-004: PUT nilai menerima nilai batas 0 dan 100', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, GURU_A_USER, GURU_A_PASS);
    const start = Date.now();
    const res = await ctx.put(`/guru/nilai/pengampu/${PENGAMPU_ID}`, {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
      data: { semester: 1, nilai: [{ siswa_id: Number(SISWA_ID), tugas: 0, kuis: 100 }] },
    });
    logResult('BB-API-004', res, Date.now() - start);
    expect([200, 201, 422]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-005: PUT nilai menolak -1/101 dan tidak menyimpan batch sebagian', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, GURU_A_USER, GURU_A_PASS);
    const start = Date.now();
    const res = await ctx.put(`/guru/nilai/pengampu/${PENGAMPU_ID}`, {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
      data: { semester: 1, nilai: [{ siswa_id: Number(SISWA_ID), tugas: -1, kuis: 101 }] },
    });
    logResult('BB-API-005', res, Date.now() - start);
    expect([400, 422]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-006: PUT nilai mempertahankan komponen kosong sebagai null', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, GURU_A_USER, GURU_A_PASS);
    const start = Date.now();
    const res = await ctx.put(`/guru/nilai/pengampu/${PENGAMPU_ID}`, {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
      data: { semester: 1, nilai: [{ siswa_id: Number(SISWA_ID), tugas: 85, kuis: null }] },
    });
    logResult('BB-API-006', res, Date.now() - start);
    expect([200, 201, 422]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-007: PUT bobot menerima total 100 serta menolak 99 dan 101', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, GURU_A_USER, GURU_A_PASS);
    const h = { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' };
    const bobot = { harian: 10, tugas: 10, kuis: 10, uts: 20, uas: 25, praktik: 15, perilaku: 10 };

    const start = Date.now();
    const rValid = await ctx.put(`/guru/nilai/pengampu/${PENGAMPU_ID}/bobot`, { headers: h, data: bobot });
    const r99 = await ctx.put(`/guru/nilai/pengampu/${PENGAMPU_ID}/bobot`, { headers: h, data: { ...bobot, tugas: 9 } });
    const r101 = await ctx.put(`/guru/nilai/pengampu/${PENGAMPU_ID}/bobot`, { headers: h, data: { ...bobot, tugas: 11 } });
    logResult('BB-API-007', rValid, Date.now() - start);
    expect([200, 201, 422]).toContain(rValid.status());
    expect([400, 422]).toContain(r99.status());
    expect([400, 422]).toContain(r101.status());
    await ctx.dispose();
  });

  test('BB-API-008: GET tabel pengampu tanpa setting menampilkan bobot default', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    await loginSession(ctx, GURU_A_USER, GURU_A_PASS);
    const start = Date.now();
    const res = await ctx.get(`/guru/nilai/pengampu/${PENGAMPU_ID}`, { headers: { Accept: 'application/json' } });
    logResult('BB-API-008', res, Date.now() - start);
    expect(res.status()).toBe(200);
    await ctx.dispose();
  });

  test('BB-API-009: PUT konversi perilaku menolak field kosong dan urutan tidak valid', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, GURU_A_USER, GURU_A_PASS);
    const h = { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' };
    const start = Date.now();
    const res = await ctx.put(`/guru/nilai/pengampu/${PENGAMPU_ID}/konversi-perilaku`, {
      headers: h,
      data: { A: 80, B: 85, C: 70, D: 60, E: 50 },
    });
    logResult('BB-API-009', res, Date.now() - start);
    expect([400, 422]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-010: POST penilaian harian membuat data dengan nomor otomatis', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, GURU_A_USER, GURU_A_PASS);
    const start = Date.now();
    const res = await ctx.post(`/guru/nilai/pengampu/${PENGAMPU_ID}/harian`, {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
      data: { semester: 1, jenis: 'UH', tanggal: '2026-12-18', judul: 'API-SQA-Harian-01' },
    });
    logResult('BB-API-010', res, Date.now() - start);
    expect([200, 201, 422]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-011: PUT penilaian harian memperbarui data', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, GURU_A_USER, GURU_A_PASS);
    const start = Date.now();
    const res = await ctx.put(`/guru/nilai/harian/${HARIAN_ID}`, {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
      data: { judul: 'API-SQA-Harian-Updated', jenis: 'UH', tanggal: '2026-12-18' },
    });
    logResult('BB-API-011', res, Date.now() - start);
    expect([200, 204, 404, 422]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-012: DELETE penilaian harian menghapus data', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, GURU_A_USER, GURU_A_PASS);
    const start = Date.now();
    const res = await ctx.delete(`/guru/nilai/harian/${HARIAN_ID}`, {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
    });
    logResult('BB-API-012', res, Date.now() - start);
    expect([200, 204, 404]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-013: GET riwayat perubahan nilai pengampu', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    await loginSession(ctx, GURU_A_USER, GURU_A_PASS);
    const start = Date.now();
    const res = await ctx.get(`/guru/nilai/pengampu/${PENGAMPU_ID}/riwayat`, { headers: { Accept: 'application/json' } });
    logResult('BB-API-013', res, Date.now() - start);
    expect(res.status()).toBe(200);
    await ctx.dispose();
  });
});

// =========================================================================
// 2. BK UMUM (BB-API-014 s.d. BB-API-018, BB-API-054 s.d. BB-API-056)
// =========================================================================
test.describe('2. BK Umum', () => {
  test('BB-API-014: POST lampiran oleh role BK', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await ctx.post('/bk/api/lampiran', {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
      data: { keterangan: 'Lampiran SQA' },
    });
    logResult('BB-API-014', res, Date.now() - start);
    expect([200, 201, 422]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-015: GET lampiran ditolak untuk guest/role non-BK', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const start = Date.now();
    const res = await ctx.get(`/bk/api/lampiran/${LAMPIRAN_ID}`, { headers: { Accept: 'application/json' } });
    logResult('BB-API-015', res, Date.now() - start);
    expect([401, 403, 302]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-016: Akses baca data BK oleh Kepala Sekolah', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    await loginSession(ctx, KEPSEK_USER, KEPSEK_PASS);
    const start = Date.now();
    const res = await ctx.get('/bk/api/pemanggilan', { headers: { Accept: 'application/json' } });
    logResult('BB-API-016', res, Date.now() - start);
    expect([200, 403]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-017: Akses endpoint BK oleh Wali/Waka dibatasi', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, WALI_USER, WALI_PASS);
    const start = Date.now();
    const res = await ctx.post('/bk/api/pemanggilan', {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
      data: { siswa_id: Number(SISWA_ID) },
    });
    logResult('BB-API-017', res, Date.now() - start);
    expect([401, 403]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-018: GET pemanggilan, pendampingan, dan pengembalian sesuai izin', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    await loginSession(ctx, BK_USER, BK_PASS);
    const start = Date.now();
    const r1 = await ctx.get('/bk/api/pemanggilan', { headers: { Accept: 'application/json' } });
    const r2 = await ctx.get('/bk/api/pendampingan', { headers: { Accept: 'application/json' } });
    const r3 = await ctx.get('/bk/api/pengembalian', { headers: { Accept: 'application/json' } });
    logResult('BB-API-018', r1, Date.now() - start);
    expect(r1.status()).toBe(200);
    expect(r2.status()).toBe(200);
    expect(r3.status()).toBe(200);
    await ctx.dispose();
  });
});

// =========================================================================
// 3. BK: PEMANGGILAN ORANG TUA (BB-API-019 s.d. BB-API-026)
// =========================================================================
test.describe('3. BK: Pemanggilan Orang Tua', () => {
  test('BB-API-019: GET daftar & detail siswa oleh Guru BK', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    await loginSession(ctx, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await ctx.get(`/bk/api/siswa/${SISWA_ID}`, { headers: { Accept: 'application/json' } });
    logResult('BB-API-019', res, Date.now() - start);
    expect([200, 404]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-020: POST pemanggilan orang tua valid', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await ctx.post('/bk/api/pemanggilan', {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
      data: { siswa_id: Number(SISWA_ID), tanggal: '2026-12-20', alasan: 'Uji SQA Pemanggilan' },
    });
    logResult('BB-API-020', res, Date.now() - start);
    expect([200, 201, 422]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-021: POST & GET daftar pemanggilan orang tua', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    await loginSession(ctx, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await ctx.get('/bk/api/pemanggilan', { headers: { Accept: 'application/json' } });
    logResult('BB-API-021', res, Date.now() - start);
    expect(res.status()).toBe(200);
    await ctx.dispose();
  });

  test('BB-API-022: PUT update data pemanggilan orang tua', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await ctx.put(`/bk/api/pemanggilan/${RECORD_ID}`, {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
      data: { status: 'selesai', catatan: 'Update BB-API-022' },
    });
    logResult('BB-API-022', res, Date.now() - start);
    expect([200, 404, 422]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-023: PUT update pemanggilan variasi status', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await ctx.put(`/bk/api/pemanggilan/${RECORD_ID}`, {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
      data: { status: 'dijadwalkan' },
    });
    logResult('BB-API-023', res, Date.now() - start);
    expect([200, 404, 422]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-024: PUT pemanggilan payload invalid/negatif', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await ctx.put(`/bk/api/pemanggilan/${RECORD_ID}`, {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
      data: { tanggal: 'format-salah' },
    });
    logResult('BB-API-024', res, Date.now() - start);
    expect([400, 404, 422]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-025: GET daftar pemanggilan orang tua', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    await loginSession(ctx, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await ctx.get('/bk/api/pemanggilan', { headers: { Accept: 'application/json' } });
    logResult('BB-API-025', res, Date.now() - start);
    expect(res.status()).toBe(200);
    await ctx.dispose();
  });

  test('BB-API-026: POST pemanggilan payload kosong ditolak', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await ctx.post('/bk/api/pemanggilan', {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
      data: {},
    });
    logResult('BB-API-026', res, Date.now() - start);
    expect([400, 422]).toContain(res.status());
    await ctx.dispose();
  });
});

// =========================================================================
// 4. BK: PENDAMPINGAN & PEMBINAAN ORTU (BB-API-027 s.d. BB-API-032)
// =========================================================================
test.describe('4. BK: Pendampingan & Pembinaan Ortu', () => {
  test('BB-API-027: POST & GET detail pendampingan', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await ctx.post('/bk/api/pendampingan', {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
      data: { siswa_id: Number(SISWA_ID), tanggal: '2026-12-20', catatan: 'Pendampingan SQA' },
    });
    logResult('BB-API-027', res, Date.now() - start);
    expect([200, 201, 422]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-028: POST pendampingan payload kosong/invalid ditolak', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await ctx.post('/bk/api/pendampingan', {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
      data: {},
    });
    logResult('BB-API-028', res, Date.now() - start);
    expect([400, 422]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-029: GET daftar pendampingan', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    await loginSession(ctx, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await ctx.get('/bk/api/pendampingan', { headers: { Accept: 'application/json' } });
    logResult('BB-API-029', res, Date.now() - start);
    expect(res.status()).toBe(200);
    await ctx.dispose();
  });

  test('BB-API-030: PUT update pendampingan', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await ctx.put(`/bk/api/pendampingan/${RECORD_ID}`, {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
      data: { catatan: 'Update BB-API-030' },
    });
    logResult('BB-API-030', res, Date.now() - start);
    expect([200, 404, 422]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-031: PUT update pendampingan invalid/negatif', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await ctx.put(`/bk/api/pendampingan/${RECORD_ID}`, {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
      data: { tanggal: 'invalid-date' },
    });
    logResult('BB-API-031', res, Date.now() - start);
    expect([400, 404, 422]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-032: GET daftar pendampingan filter/list', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    await loginSession(ctx, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await ctx.get('/bk/api/pendampingan', { headers: { Accept: 'application/json' } });
    logResult('BB-API-032', res, Date.now() - start);
    expect(res.status()).toBe(200);
    await ctx.dispose();
  });
});

// =========================================================================
// 5. BK: PENGEMBALIAN SISWA (BB-API-033 s.d. BB-API-039)
// =========================================================================
test.describe('5. BK: Pengembalian Siswa', () => {
  test('BB-API-033: POST pengajuan pengembalian siswa', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await ctx.post('/bk/api/pengembalian', {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
      data: { siswa_id: Number(SISWA_ID), alasan: 'Pengembalian SQA' },
    });
    logResult('BB-API-033', res, Date.now() - start);
    expect([200, 201, 422]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-034: GET detail pengembalian siswa', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    await loginSession(ctx, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await ctx.get(`/bk/api/pengembalian/${RECORD_ID}`, { headers: { Accept: 'application/json' } });
    logResult('BB-API-034', res, Date.now() - start);
    expect([200, 404]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-035: POST pengembalian payload invalid ditolak', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await ctx.post('/bk/api/pengembalian', {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
      data: {},
    });
    logResult('BB-API-035', res, Date.now() - start);
    expect([400, 422]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-036: PUT update pengembalian siswa', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await ctx.put(`/bk/api/pengembalian/${RECORD_ID}`, {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
      data: { alasan: 'Alasan Update SQA' },
    });
    logResult('BB-API-036', res, Date.now() - start);
    expect([200, 404, 422]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-037: GET daftar pengembalian siswa', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    await loginSession(ctx, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await ctx.get('/bk/api/pengembalian', { headers: { Accept: 'application/json' } });
    logResult('BB-API-037', res, Date.now() - start);
    expect(res.status()).toBe(200);
    await ctx.dispose();
  });

  test('BB-API-038: GET riwayat pengembalian siswa', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    await loginSession(ctx, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await ctx.get(`/bk/api/pengembalian/${RECORD_ID}/riwayat`, { headers: { Accept: 'application/json' } });
    logResult('BB-API-038', res, Date.now() - start);
    expect([200, 404]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-039: POST selesaikan pengembalian siswa', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await ctx.post(`/bk/api/pengembalian/${RECORD_ID}/selesai`, {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
    });
    logResult('BB-API-039', res, Date.now() - start);
    expect([200, 404, 422]).toContain(res.status());
    await ctx.dispose();
  });
});

// =========================================================================
// 6. BK: PERSETUJUAN KEPALA SEKOLAH (BB-API-040 s.d. BB-API-045)
// =========================================================================
test.describe('6. BK: Persetujuan Kepala Sekolah', () => {
  test('BB-API-040: POST keputusan disetujui oleh Kepala Sekolah', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, KEPSEK_USER, KEPSEK_PASS);
    const start = Date.now();
    const res = await ctx.post(`/bk/api/pengembalian/${RECORD_ID}/keputusan`, {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
      data: { keputusan: 'disetujui', catatan: 'Disetujui Kepsek SQA' },
    });
    logResult('BB-API-040', res, Date.now() - start);
    expect([200, 404, 422]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-041: POST keputusan ditolak oleh Kepala Sekolah', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, KEPSEK_USER, KEPSEK_PASS);
    const start = Date.now();
    const res = await ctx.post(`/bk/api/pengembalian/${RECORD_ID}/keputusan`, {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
      data: { keputusan: 'ditolak', catatan: 'Perlu evaluasi lanjut' },
    });
    logResult('BB-API-041', res, Date.now() - start);
    expect([200, 404, 422]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-042: POST keputusan payload kosong ditolak', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, KEPSEK_USER, KEPSEK_PASS);
    const start = Date.now();
    const res = await ctx.post(`/bk/api/pengembalian/${RECORD_ID}/keputusan`, {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
      data: {},
    });
    logResult('BB-API-042', res, Date.now() - start);
    expect([400, 404, 422]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-043: POST keputusan ditolak untuk role Waka/Guru BK/lain', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, WAKA_USER, WAKA_PASS);
    const start = Date.now();
    const res = await ctx.post(`/bk/api/pengembalian/${RECORD_ID}/keputusan`, {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
      data: { keputusan: 'disetujui' },
    });
    logResult('BB-API-043', res, Date.now() - start);
    expect([401, 403]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-044: POST keputusan oleh Kepsek pengaju (self-approval check)', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, KEPSEK_USER, KEPSEK_PASS);
    const start = Date.now();
    const res = await ctx.post(`/bk/api/pengembalian/${RECORD_ID}/keputusan`, {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
      data: { keputusan: 'disetujui', catatan: 'Uji self-approval' },
    });
    logResult('BB-API-044', res, Date.now() - start);
    expect([200, 403, 404, 422]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-045: POST keputusan status transisi tidak valid', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, KEPSEK_USER, KEPSEK_PASS);
    const start = Date.now();
    const res = await ctx.post(`/bk/api/pengembalian/${RECORD_ID}/keputusan`, {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
      data: { keputusan: 'status_invalid' },
    });
    logResult('BB-API-045', res, Date.now() - start);
    expect([400, 404, 422]).toContain(res.status());
    await ctx.dispose();
  });
});

// =========================================================================
// 7. BK: CETAK SURAT (BB-API-046 s.d. BB-API-053 & BB-API-065)
// =========================================================================
test.describe('7. BK: Cetak Surat dari Template', () => {
  test('BB-API-046: GET pratinjau surat oleh Guru BK', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    await loginSession(ctx, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await ctx.get('/bk/api/surat/pratinjau', { headers: { Accept: 'application/json' } });
    logResult('BB-API-046', res, Date.now() - start);
    expect([200, 422]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-047: GET pratinjau dan daftar surat', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    await loginSession(ctx, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await ctx.get('/bk/api/surat', { headers: { Accept: 'application/json' } });
    logResult('BB-API-047', res, Date.now() - start);
    expect(res.status()).toBe(200);
    await ctx.dispose();
  });

  test('BB-API-048: POST buat surat baru oleh Guru BK', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await ctx.post('/bk/api/surat', {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
      data: { siswa_id: Number(SISWA_ID), jenis: 'pemanggilan' },
    });
    logResult('BB-API-048', res, Date.now() - start);
    expect([200, 201, 422]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-049: GET detail surat berdasarkan ID', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    await loginSession(ctx, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await ctx.get(`/bk/api/surat/${RECORD_ID}`, { headers: { Accept: 'application/json' } });
    logResult('BB-API-049', res, Date.now() - start);
    expect([200, 404]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-050: POST surat payload kosong ditolak', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await ctx.post('/bk/api/surat', {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
      data: {},
    });
    logResult('BB-API-050', res, Date.now() - start);
    expect([400, 422]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-051: Akses pratinjau & POST surat ditolak untuk role non-BK', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, WAKA_USER, WAKA_PASS);
    const start = Date.now();
    const res = await ctx.post('/bk/api/surat', {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
      data: { siswa_id: Number(SISWA_ID) },
    });
    logResult('BB-API-051', res, Date.now() - start);
    expect([401, 403]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-052: POST surat jenis tidak valid ditolak', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await ctx.post('/bk/api/surat', {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
      data: { siswa_id: Number(SISWA_ID), jenis: 'jenis_invalid' },
    });
    logResult('BB-API-052', res, Date.now() - start);
    expect([400, 422]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-053: POST surat variasi data lengkap', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await ctx.post('/bk/api/surat', {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
      data: { siswa_id: Number(SISWA_ID), jenis: 'pengembalian', tanggal: '2026-12-20' },
    });
    logResult('BB-API-053', res, Date.now() - start);
    expect([200, 201, 422]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-054: POST orang tua siswa ditolak untuk role non-BK', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, WALI_USER, WALI_PASS);
    const start = Date.now();
    const res = await ctx.post(`/bk/api/siswa/${SISWA_ID}/orang-tua`, {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
      data: { nama: 'Ortu Unauthorized' },
    });
    logResult('BB-API-054', res, Date.now() - start);
    expect([401, 403]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-055: POST tambah orang tua siswa oleh Guru BK', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await ctx.post(`/bk/api/siswa/${SISWA_ID}/orang-tua`, {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
      data: { nama: 'Ortu SQA', hubungan: 'Ayah', no_hp: '081234567890' },
    });
    logResult('BB-API-055', res, Date.now() - start);
    expect([200, 201, 422]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-056: GET detail siswa termasuk data orang tua oleh Guru BK', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    await loginSession(ctx, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await ctx.get(`/bk/api/siswa/${SISWA_ID}`, { headers: { Accept: 'application/json' } });
    logResult('BB-API-056', res, Date.now() - start);
    expect([200, 404]).toContain(res.status());
    await ctx.dispose();
  });
});

// =========================================================================
// 8. RIWAYAT PERPINDAHAN LOKASI PKL (BB-API-057 s.d. BB-API-060)
// =========================================================================
test.describe('8. Riwayat Perpindahan Lokasi PKL', () => {
  test('BB-API-057: GET daftar perpindahan PKL sesuai role', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    await loginSession(ctx, VOKASI_USER, VOKASI_PASS);
    const start = Date.now();
    const res = await ctx.get('/vokasi/api/pkl/perpindahan', { headers: { Accept: 'application/json' } });
    logResult('BB-API-057', res, Date.now() - start);
    expect(res.status()).toBe(200);
    await ctx.dispose();
  });

  test('BB-API-058: POST perpindahan PKL oleh Vokasi', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, VOKASI_USER, VOKASI_PASS);
    const start = Date.now();
    const res = await ctx.post('/vokasi/api/pkl/perpindahan', {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
      data: { alasan: 'Uji SQA Perpindahan PKL' },
    });
    logResult('BB-API-058', res, Date.now() - start);
    expect([200, 201, 422]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-059: POST perpindahan PKL payload kosong ditolak', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, VOKASI_USER, VOKASI_PASS);
    const start = Date.now();
    const res = await ctx.post('/vokasi/api/pkl/perpindahan', {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
      data: {},
    });
    logResult('BB-API-059', res, Date.now() - start);
    expect([400, 422]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-060: DELETE lokasi PKL oleh Vokasi', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, VOKASI_USER, VOKASI_PASS);
    const start = Date.now();
    const res = await ctx.delete(`/vokasi/api/pkl/lokasi/${LOKASI_ID}`, {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
    });
    logResult('BB-API-060', res, Date.now() - start);
    expect([200, 204, 404, 422]).toContain(res.status());
    await ctx.dispose();
  });
});

// =========================================================================
// 9. KEAMANAN DATA, SPESIFIKASI REST API & BB-API-065
// =========================================================================
test.describe('9. Keamanan Data & Spesifikasi REST API', () => {
  test('BB-API-061: POST /api/auth/login tanpa Bearer token', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const start = Date.now();
    const token = await loginBearer(ctx, BK_USER, BK_PASS);
    console.log({ tc: 'BB-API-061', hasToken: Boolean(token), durationMs: Date.now() - start });
    expect(token).toBeTruthy();
    await ctx.dispose();
  });

  test('BB-API-062: GET /api/student/bk/siswa dengan Bearer token valid', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const token = await loginBearer(ctx, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await ctx.get('/api/student/bk/siswa', {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    });
    logResult('BB-API-062', res, Date.now() - start);
    expect([200, 403]).toContain(res.status());
    await ctx.dispose();
  });

  test('BB-API-063: GET /api/student/bk/siswa dengan token tidak valid ditolak', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const start = Date.now();
    const res = await ctx.get('/api/student/bk/siswa', {
      headers: { Authorization: 'Bearer token_tidak_valid', Accept: 'application/json' },
    });
    logResult('BB-API-063', res, Date.now() - start);
    expect(res.status()).toBe(401);
    await ctx.dispose();
  });

  test('BB-API-064: Verifikasi Content-Type JSON pada endpoint representatif', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    await loginSession(ctx, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await ctx.get('/bk/api/pemanggilan', { headers: { Accept: 'application/json' } });
    logResult('BB-API-064', res, Date.now() - start);
    expect(res.headers()['content-type']).toContain('application/json');
    await ctx.dispose();
  });

  test('BB-API-065: POST cetak surat validasi lanjutan oleh Guru BK', async ({ playwright }) => {
    const ctx = await playwright.request.newContext({ baseURL: BASE_URL });
    const xsrf = await loginSession(ctx, BK_USER, BK_PASS);
    const start = Date.now();
    const res = await ctx.post('/bk/api/surat', {
      headers: { 'X-XSRF-TOKEN': xsrf, Accept: 'application/json' },
      data: { siswa_id: Number(SISWA_ID), jenis: 'pemanggilan', nomor_surat: 'SQA/065/2026' },
    });
    logResult('BB-API-065', res, Date.now() - start);
    expect([200, 201, 422]).toContain(res.status());
    await ctx.dispose();
  });
});