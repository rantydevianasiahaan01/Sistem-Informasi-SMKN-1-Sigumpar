/**
 * Helper test API (Playwright APIRequestContext) – Sistem Informasi SMKN 1 Sigumpar.
 *
 * - Sesi Laravel : login lewat POST /login (cookie sesi) + header X-XSRF-TOKEN untuk POST/PUT/DELETE.
 * - Bearer API   : POST /api/auth/login -> access_token, dikirim sebagai Authorization: Bearer.
 * Setiap request otomatis dilampirkan ke laporan HTML (status, content-type, waktu respons, body)
 * dengan password/token DISAMARKAN, sehingga laporan bisa langsung dipakai sebagai evidence.
 */
import { expect, request as pwRequest, test, type APIRequestContext } from '@playwright/test';

export const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:7101';
export const DEMO_PASSWORD = process.env.PLAYWRIGHT_DEMO_PASSWORD ?? 'Sigumpar#2026';

/** Semester berjalan, sama dengan aturan aplikasi (Juli–Desember = ganjil). */
export const SEMESTER = new Date().getMonth() >= 6 ? 'ganjil' : 'genap';

/** Tanggal WIB (YYYY-MM-DD), digeser n hari. */
export function hari(n = 0): string {
    return new Date(Date.now() + n * 86_400_000).toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' });
}

/** Penanda unik untuk data uji (judul, nomor surat, nama). */
export function unik(awalan = 'SQA'): string {
    return `${awalan}-${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`.toUpperCase();
}

export type Hasil = {
    status: number;
    json: any;
    contentType: string;
    ms: number;
    headers: Record<string, string>;
};

type Opsi = { data?: unknown; multipart?: Record<string, any>; params?: Record<string, string | number> };

const RAHASIA = /^(password|pass|access_token|token|authorization)$/i;

function samarkan(nilai: unknown): unknown {
    if (Array.isArray(nilai)) return nilai.map(samarkan);
    if (nilai && typeof nilai === 'object') {
        return Object.fromEntries(
            Object.entries(nilai as Record<string, unknown>).map(([k, v]) => [k, RAHASIA.test(k) && typeof v === 'string' ? '***' : samarkan(v)]),
        );
    }
    return nilai;
}

export class Klien {
    constructor(
        readonly ctx: APIRequestContext,
        readonly akun: string,
        private readonly token: string | null = null,
    ) {}

    private async header(): Promise<Record<string, string>> {
        const h: Record<string, string> = { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' };
        if (this.token !== null) h.Authorization = `Bearer ${this.token}`;
        const xsrf = (await this.ctx.storageState()).cookies.find((c) => c.name === 'XSRF-TOKEN');
        if (xsrf) h['X-XSRF-TOKEN'] = decodeURIComponent(xsrf.value);
        return h;
    }

    async kirim(metode: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, opsi: Opsi = {}): Promise<Hasil> {
        const mulai = Date.now();
        const res = await this.ctx.fetch(url, {
            method: metode,
            headers: await this.header(),
            data: opsi.data as any,
            multipart: opsi.multipart,
            params: opsi.params,
            maxRedirects: 0,
            failOnStatusCode: false,
        });
        const ms = Date.now() - mulai;
        const contentType = res.headers()['content-type'] ?? '';
        let json: any = null;
        if (contentType.includes('json')) {
            json = await res.json().catch(() => null);
        }
        const hasil: Hasil = { status: res.status(), json, contentType, ms, headers: res.headers() };

        const kirimData = opsi.multipart
            ? Object.fromEntries(
                  Object.entries(opsi.multipart).map(([k, v]) =>
                      v && typeof v === 'object' && 'buffer' in v ? [k, `<berkas ${v.name}, ${v.mimeType}, ${v.buffer.length} byte>`] : [k, v],
                  ),
              )
            : opsi.data;
        try {
            await test.info().attach(`${this.akun} ${metode} ${url} -> ${hasil.status}`, {
                contentType: 'application/json',
                body: JSON.stringify(
                    {
                        akun: this.akun,
                        request: { metode, url, params: opsi.params, body: samarkan(kirimData) },
                        response: { status: hasil.status, contentType, waktu_ms: ms, body: samarkan(json) },
                    },
                    null,
                    2,
                ),
            });
        } catch {
            /* di luar test (mis. global setup): tidak dilampirkan */
        }
        return hasil;
    }

    get(url: string, params?: Record<string, string | number>) {
        return this.kirim('GET', url, { params });
    }
    post(url: string, data?: unknown) {
        return this.kirim('POST', url, { data });
    }
    put(url: string, data?: unknown) {
        return this.kirim('PUT', url, { data });
    }
    hapus(url: string) {
        return this.kirim('DELETE', url);
    }
    unggah(url: string, multipart: Record<string, any>) {
        return this.kirim('POST', url, { multipart });
    }
    tutup() {
        return this.ctx.dispose();
    }
}

/** Login sesi Laravel tanpa browser. Gagal login = masalah SETUP (password/akun), bukan bug aplikasi. */
export async function masuk(username: string, password = DEMO_PASSWORD): Promise<Klien> {
    const ctx = await pwRequest.newContext({ baseURL: BASE_URL });
    await ctx.get('/login');
    const xsrf = (await ctx.storageState()).cookies.find((c) => c.name === 'XSRF-TOKEN');
    if (!xsrf) throw new Error('Cookie XSRF-TOKEN tidak didapat dari GET /login. Apakah aplikasi menyala?');
    const res = await ctx.post('/login', {
        form: { username, password },
        headers: { 'X-XSRF-TOKEN': decodeURIComponent(xsrf.value), Accept: 'text/html' },
        maxRedirects: 0,
        failOnStatusCode: false,
    });
    const lokasi = res.headers()['location'] ?? '';
    if (res.status() !== 302 || lokasi.endsWith('/login')) {
        await ctx.dispose();
        throw new Error(
            `[SETUP] Login sesi "${username}" gagal (HTTP ${res.status()}, redirect "${lokasi}"). ` +
                'Periksa PLAYWRIGHT_DEMO_PASSWORD / akun di database demo.',
        );
    }
    return new Klien(ctx, username);
}

/** Klien tanpa login (guest). */
export async function tamu(): Promise<Klien> {
    return new Klien(await pwRequest.newContext({ baseURL: BASE_URL }), 'guest');
}

/** Login Bearer API -> klien yang mengirim Authorization: Bearer <token>. */
export async function masukBearer(username: string, password = DEMO_PASSWORD): Promise<Klien> {
    const ctx = await pwRequest.newContext({ baseURL: BASE_URL });
    const res = await ctx.post('/api/auth/login', { data: { username, password }, failOnStatusCode: false });
    const json = await res.json().catch(() => ({}));
    if (res.status() !== 200 || typeof json.access_token !== 'string') {
        await ctx.dispose();
        throw new Error(`[SETUP] Login Bearer "${username}" gagal (HTTP ${res.status()}).`);
    }
    return new Klien(ctx, `${username} (bearer)`, json.access_token as string);
}

/** Klien Bearer dengan token bebas (mis. token rusak / kosong). */
export async function klienToken(token: string | null): Promise<Klien> {
    return new Klien(await pwRequest.newContext({ baseURL: BASE_URL }), 'bearer-uji', token);
}

/** Akun kedua opsional dari environment. Mengembalikan null bila tidak diisi (test akan di-skip dengan alasan). */
export function akunOpsional(prefix: string): { user: string; password: string } | null {
    const user = process.env[`${prefix}_USER`];
    const password = process.env[`${prefix}_PASSWORD`];
    return user && password ? { user, password } : null;
}

// ───────────────────────── Data bantu: Input Nilai ─────────────────────────

export type Pengampu = { mapel_id: string; nama_mapel: string; nama_kelas: string };

export async function pengampuPertama(guru: Klien): Promise<Pengampu> {
    const r = await guru.get('/guru/nilai/pengampu');
    expect(r.status, '[PRASYARAT] guru.demo harus bisa membaca daftar pengampu').toBe(200);
    const daftar = (r.json?.data ?? []) as Pengampu[];
    expect(daftar.length, '[PRASYARAT] guru.demo harus punya minimal 1 pengampu di TA aktif').toBeGreaterThan(0);
    return daftar[0]!;
}

export async function tabelNilai(guru: Klien, idPengampu: string): Promise<any> {
    const r = await guru.get(`/guru/nilai/pengampu/${idPengampu}`, { semester: SEMESTER });
    expect(r.status).toBe(200);
    return r.json.data;
}

// ───────────────────────── Data bantu: BK ─────────────────────────

export type SiswaBk = { siswa_id: string; nisn: string | null; nama_lengkap: string; nama_kelas: string };

export async function daftarSiswaBk(bk: Klien, cari = ''): Promise<SiswaBk[]> {
    const r = await bk.get('/bk/api/siswa', { cari, batas: 200 });
    expect(r.status, '[PRASYARAT] bk.demo harus bisa mencari siswa').toBe(200);
    return (r.json?.data ?? []) as SiswaBk[];
}

export async function siswaPertama(bk: Klien, ke = 0): Promise<SiswaBk> {
    const daftar = await daftarSiswaBk(bk);
    expect(daftar.length, `[PRASYARAT] butuh minimal ${ke + 1} siswa aktif`).toBeGreaterThan(ke);
    return daftar[ke]!;
}

export function payloadPengembalian(siswaId: string, jenis: 'sementara' | 'permanen', alasan = 'Data uji SQA (Playwright API)') {
    return {
        siswa_id: siswaId,
        tanggal_pengajuan: hari(0),
        jenis,
        tanggal_mulai: hari(1),
        tanggal_sampai: jenis === 'sementara' ? hari(7) : null,
        alasan,
        dasar_pertimbangan: 'Pengujian black-box SQA',
    };
}

/** Ajukan pengembalian untuk siswa pertama yang belum punya pengajuan aktif (409 dilewati). */
export async function ajukanBebas(
    bk: Klien,
    jenis: 'sementara' | 'permanen' = 'sementara',
    kecuali: string[] = [],
): Promise<{ id: string; siswa: SiswaBk; hasil: Hasil }> {
    for (const s of await daftarSiswaBk(bk)) {
        if (kecuali.includes(s.siswa_id)) continue;
        const r = await bk.post('/bk/api/pengembalian', payloadPengembalian(s.siswa_id, jenis));
        if (r.status === 201) return { id: r.json.data.id as string, siswa: s, hasil: r };
        if (r.status !== 409) throw new Error(`POST /bk/api/pengembalian: HTTP ${r.status} ${r.json?.message ?? ''}`);
    }
    throw new Error('[PRASYARAT] Tidak ada siswa aktif tanpa pengajuan pengembalian aktif');
}

export async function putuskan(kepsek: Klien, id: string, keputusan: 'disetujui' | 'ditolak', catatan: string | null) {
    return kepsek.post(`/bk/api/pengembalian/${id}/keputusan`, { keputusan, catatan_keputusan: catatan });
}

/** Membebaskan siswa kembali: diajukan -> ditolak (kepsek), disetujui -> selesai (BK). */
export async function bersihkanPengembalian(bk: Klien, kepsek: Klien, id: string): Promise<void> {
    const r = await bk.get(`/bk/api/pengembalian/${id}`);
    const status = r.json?.data?.status;
    if (status === 'diajukan') await putuskan(kepsek, id, 'ditolak', 'Pembersihan data uji SQA');
    if (status === 'disetujui') await bk.post(`/bk/api/pengembalian/${id}/selesai`, {});
}

export async function buatPemanggilan(bk: Klien, siswaId: string, tambahan: Record<string, unknown> = {}): Promise<Hasil> {
    return bk.post('/bk/api/pemanggilan', {
        siswa_id: siswaId,
        tanggal_panggilan: hari(1),
        jam: '09:00',
        tempat: 'Ruang BK',
        kategori: 'kedisiplinan',
        alasan: `Data uji SQA ${unik()}`,
        ...tambahan,
    });
}

export async function buatPendampingan(bk: Klien, siswaId: string, tambahan: Record<string, unknown> = {}): Promise<Hasil> {
    return bk.post('/bk/api/pendampingan', {
        siswa_id: siswaId,
        jenis: 'pendampingan',
        tanggal: hari(0),
        topik: `Topik uji SQA ${unik()}`,
        ...tambahan,
    });
}

// ───────────────────────── Berkas uji (dibuat di memori) ─────────────────────────

export function berkasPdf(nama: string, ukuran: number) {
    const kepala = Buffer.from('%PDF-1.4\n%uji SQA\n');
    const ekor = Buffer.from('\n%%EOF\n');
    return {
        name: nama,
        mimeType: 'application/pdf',
        buffer: Buffer.concat([kepala, Buffer.alloc(Math.max(0, ukuran - kepala.length - ekor.length), 0x20), ekor]),
    };
}

export function berkasPng(nama = 'uji.png') {
    // PNG 1x1 piksel yang valid
    const b64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    return { name: nama, mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') };
}

export function berkasJpg(nama = 'uji.jpg') {
    const isi = Buffer.alloc(1024, 0);
    Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00]).copy(isi, 0);
    isi[isi.length - 2] = 0xff;
    isi[isi.length - 1] = 0xd9;
    return { name: nama, mimeType: 'image/jpeg', buffer: isi };
}

export function berkasTeks(nama: string, mimeType: string, awal = '') {
    const isi = Buffer.alloc(2048, 0x41);
    if (awal) isi.write(awal, 0, 'latin1');
    return { name: nama, mimeType, buffer: isi };
}
