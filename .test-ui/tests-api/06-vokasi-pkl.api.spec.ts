import { expect, test } from '@playwright/test';

import { hari, masuk, masukBearer, unik, type Klien } from './helpers/api';

/** Modul Riwayat Perpindahan Lokasi PKL – BB-API-057 s/d BB-API-060. */

let vk: Klien;

test.beforeAll(async () => {
    vk = await masuk('vokasi.demo');
});
test.afterAll(async () => vk?.tutup());

type Lokasi = { id: string; siswa_id: string; nama_siswa?: string; nama_perusahaan: string; tanggal: string; status: string };

/** Lokasi PKL berstatus aktif; bila belum ada, dibuat satu sebagai prasyarat. */
async function lokasiAktif(): Promise<Lokasi> {
    const semua = ((await vk.get('/vokasi/api/pkl/lokasi')).json?.data ?? []) as Lokasi[];
    const ada = semua.find((l) => l.status === 'aktif');
    if (ada) return ada;

    const kelas = ((await vk.get('/vokasi/api/kelas')).json?.data ?? [])[0];
    expect(kelas, '[PRASYARAT] vokasi.demo butuh minimal 1 kelas').toBeTruthy();
    const siswa = ((await vk.get('/vokasi/api/siswa', { kelas_id: kelas.id })).json?.data ?? [])[0];
    expect(siswa, '[PRASYARAT] kelas butuh minimal 1 siswa').toBeTruthy();
    const buat = await vk.unggah('/vokasi/api/pkl/lokasi', {
        kelas_id: kelas.id,
        siswa_id: siswa.id ?? siswa.siswa_id,
        nama_perusahaan: unik('PT Uji SQA Asal'),
        alamat: 'Jl. Pengujian No. 1, Sigumpar',
        posisi: 'Teknisi Jaringan',
        tanggal: hari(-30),
    });
    expect(buat.status, `[PRASYARAT] buat lokasi PKL: ${buat.json?.message ?? ''}`).toBe(201);
    const lagi = ((await vk.get('/vokasi/api/pkl/lokasi', { siswa_id: siswa.id ?? siswa.siswa_id })).json?.data ?? []) as Lokasi[];
    return lagi.find((l) => l.id === buat.json.data.id)!;
}

async function pindahkan(asal: Lokasi, tujuan: string, penyetuju = 'koordinator_pkl') {
    return vk.unggah('/vokasi/api/pkl/perpindahan', {
        lokasi_asal_id: asal.id,
        nama_perusahaan: tujuan,
        posisi: 'Teknisi Jaringan',
        alamat: 'Jl. Pengujian No. 2, Balige',
        tanggal_pindah: hari(0) < asal.tanggal ? asal.tanggal : hari(0),
        disetujui_oleh: penyetuju,
        alasan: `Uji SQA: kuota perusahaan asal berkurang ${unik()}`,
    });
}
const riwayat = async (siswaId: string) => ((await vk.get('/vokasi/api/pkl/perpindahan', { siswa_id: siswaId })).json?.data ?? []) as any[];
const lokasiSiswa = async (siswaId: string) => ((await vk.get('/vokasi/api/pkl/lokasi', { siswa_id: siswaId })).json?.data ?? []) as Lokasi[];

test('BB-API-057 (AC-06-02): GET riwayat perpindahan mengembalikan kolom informasi lengkap', async () => {
    const asal = await lokasiAktif();
    const tujuan = unik('PT Uji SQA Tujuan');
    const p = await pindahkan(asal, tujuan, 'waka_humas');
    expect(p.status).toBe(201);

    const r = await vk.get('/vokasi/api/pkl/perpindahan', { siswa_id: asal.siswa_id });
    expect(r.status).toBe(200);
    const item = (r.json.data as any[]).find((x) => x.nama_perusahaan_tujuan === tujuan);
    expect(item, 'Perpindahan baru ada di riwayat').toBeTruthy();
    expect(item.tanggal_pindah).toMatch(/^\d{4}-\d{2}-\d{2}/);
    expect(item.nama_perusahaan_asal).toBe(asal.nama_perusahaan);
    expect(item.nama_perusahaan_tujuan).toBe(tujuan);
    expect(String(item.alasan)).toContain('Uji SQA');
    expect(item.disetujui_oleh).toBe('waka_humas');
});

test('BB-API-058 (AC-06-06): Catat perpindahan hanya role Vokasi; Kepsek/Waka hanya melihat', async () => {
    // Vokasi dapat mencatat (sesi).
    const asal = await lokasiAktif();
    expect((await pindahkan(asal, unik('PT Uji SQA Role'))).status, 'vokasi.demo POST').toBe(201);

    // Kepsek & Waka melihat riwayat lewat Bearer API, tetapi tidak boleh menulis.
    const body = { alasan: 'Tidak berhak', tanggal_pindah: hari(0), disetujui_oleh: 'kepala_sekolah' };
    for (const akun of ['kepsek.demo', 'waka.demo']) {
        const k = await masukBearer(akun);
        try {
            const lihat = await k.get('/api/vocational/pkl/perpindahan');
            expect(lihat.status, `${akun} GET`).toBe(200);
            expect(lihat.json.success).toBe(true);
            const tulis = await k.post('/api/vocational/pkl/perpindahan', body);
            expect(tulis.status, `${akun} POST`).toBe(403);
            expect(tulis.json?.message).toBe('Hanya petugas vokasi yang boleh mencatat perpindahan PKL');
        } finally {
            await k.tutup();
        }
        // Catatan: endpoint sesi /vokasi/api/* khusus role vokasi; status aktualnya dicatat untuk laporan.
        const sesi = await masuk(akun);
        try {
            const st = (await sesi.get('/vokasi/api/pkl/perpindahan')).status;
            test.info().annotations.push({ type: 'catatan', description: `${akun} GET /vokasi/api/pkl/perpindahan (sesi) -> HTTP ${st}` });
        } finally {
            await sesi.tutup();
        }
    }
    const guru = await masukBearer('guru.demo');
    try {
        expect((await guru.get('/api/vocational/pkl/perpindahan')).status, 'guru.demo GET').toBe(403);
    } finally {
        await guru.tutup();
    }
});

test('BB-API-059 (AC-06-07): Perpindahan menghasilkan nomor urut otomatis dan lokasi terkini mengikuti perpindahan terakhir', async () => {
    const l1 = await lokasiAktif();
    const sebelum = await riwayat(l1.siswa_id);
    const urutanAwal = Math.max(0, ...sebelum.map((p) => Number(p.urutan ?? 0)));

    const t2 = unik('PT Uji SQA L2');
    expect((await pindahkan(l1, t2)).status).toBe(201);
    const l2 = (await lokasiSiswa(l1.siswa_id)).find((l) => l.nama_perusahaan === t2 && l.status === 'aktif');
    expect(l2, 'Lokasi 2 menjadi lokasi aktif').toBeTruthy();

    const t3 = unik('PT Uji SQA L3');
    expect((await pindahkan(l2!, t3)).status).toBe(201);

    const semua = await riwayat(l1.siswa_id);
    const p2 = semua.find((p) => p.nama_perusahaan_tujuan === t2);
    const p3 = semua.find((p) => p.nama_perusahaan_tujuan === t3);
    expect(Number(p2.urutan)).toBe(urutanAwal + 1);
    expect(Number(p3.urutan)).toBe(urutanAwal + 2);

    const lokasi = await lokasiSiswa(l1.siswa_id);
    const aktif = lokasi.filter((l) => l.status === 'aktif');
    expect(aktif.map((l) => l.nama_perusahaan), 'Hanya lokasi terakhir yang aktif').toEqual([t3]);
    expect(lokasi.find((l) => l.id === l1.id)?.status).toBe('dipindahkan');
});

test('BB-API-060 (AC-06-08): DELETE lokasi yang dirujuk riwayat perpindahan ditolak 409', async () => {
    const asal = await lokasiAktif();
    expect((await pindahkan(asal, unik('PT Uji SQA Hapus'))).status).toBe(201);

    const hapus = await vk.hapus(`/vokasi/api/pkl/lokasi/${asal.id}`);
    expect(hapus.status).toBe(409);
    expect(hapus.json?.message).toBe('Lokasi PKL ini sudah tercatat di riwayat perpindahan dan tidak bisa dihapus');
    expect((await lokasiSiswa(asal.siswa_id)).map((l) => l.id), 'Lokasi tetap tersimpan').toContain(asal.id);
    expect((await riwayat(asal.siswa_id)).some((p) => p.lokasi_asal_id === asal.id), 'Riwayat tetap tersimpan').toBe(true);
});
