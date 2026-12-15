import { router } from '@inertiajs/react';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import axios from 'axios';
import toast from 'react-hot-toast';
import * as XLSX from 'xlsx';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getDaftarTahunAjaran } from '@/features/bersama/api';
import { bkApi } from '@/features/bk/api';
import { type AbsensiGuruPimpinan, pimpinanApi } from '@/features/pimpinan/api';
import type { KelasWali } from '@/features/wali/api';
import KepsekAbsensiGuru, { jamWib } from '@/pages/Kepsek/AbsensiGuru';
import KepsekAbsensiSiswa from '@/pages/Kepsek/AbsensiSiswa';
import KepsekPersetujuanPengembalian from '@/pages/Kepsek/PersetujuanPengembalian';
import KepsekRekapNilaiFinal from '@/pages/Kepsek/RekapNilaiFinal';
import KepsekTinjauPengembalian, { riwayatPembinaan } from '@/pages/Kepsek/TinjauPengembalian';
import { galat, lampiran, ok, okDaftar, pengembalian, profil } from '@/test/bk-data';
import { renderWithInertia } from '@/test/render-with-inertia';

vi.mock('@/features/pimpinan/api', async (asli) => ({
    ...(await asli<typeof import('@/features/pimpinan/api')>()),
    pimpinanApi: Object.fromEntries(['getKelas', 'getMapelKelas', 'getRekapMapel', 'getRekapNilai', 'getAbsensiGuru'].map((n) => [n, vi.fn()])),
}));
vi.mock('@/features/bk/api', () => ({
    bkApi: Object.fromEntries(
        ['daftarPengembalian', 'detailPengembalian', 'putuskanPengembalian', 'riwayatPengembalian', 'daftarLampiran', 'profilSiswa'].map((n) => [
            n,
            vi.fn(),
        ]),
    ),
}));
vi.mock('@/features/bersama/api', () => ({ getDaftarTahunAjaran: vi.fn() }));
vi.mock('xlsx', () => ({
    utils: { book_new: vi.fn(() => ({})), json_to_sheet: vi.fn(() => ({})), aoa_to_sheet: vi.fn(() => ({})), sheet_add_json: vi.fn(), book_append_sheet: vi.fn() },
    writeFile: vi.fn(),
}));

const api = vi.mocked(pimpinanApi);
const bk = vi.mocked(bkApi);
const taApi = vi.mocked(getDaftarTahunAjaran);
let kunjungi: ReturnType<typeof vi.spyOn>;

const KELAS: KelasWali = { id: 'r1', kelas_id: 'k1', nama_kelas: 'XI TKJ 1', tingkat: 'XI', tahun_ajaran_id: 't1' };
const absen = (isi: Partial<AbsensiGuruPimpinan> = {}): AbsensiGuruPimpinan => ({
    id: 'a1',
    guru_id: 'g1',
    nama_guru: 'Hotman Sitorus',
    mata_pelajaran: 'Pemrograman Web',
    tanggal: '2026-12-14',
    jam_masuk: '2026-12-14T00:15:00Z',
    jam_keluar: null,
    status: 'hadir',
    keterangan: null,
    foto_url: '/pimpinan/api/absensi-guru/a1/foto/masuk',
    foto_pulang_url: null,
    ...isi,
});
const rekap = (id: string, nama: string, hadir: number, nisn: string | null) => ({
    siswa_id: id,
    nisn,
    nama_lengkap: nama,
    hadir,
    izin: 1,
    sakit: 0,
    alpa: 0,
    terlambat: 0,
    total: hadir + 1,
    persen_hadir: Math.round((hadir / (hadir + 1)) * 100),
});
const barisExcel = () => vi.mocked(XLSX.utils.json_to_sheet).mock.calls.at(-1)![0] as Record<string, unknown>[];
const namaFile = () => vi.mocked(XLSX.writeFile).mock.calls.at(-1)![1];
const ekspor = () => {
    fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Export Excel/ }));
};

beforeEach(() => {
    Object.values(api).forEach((f) => f.mockReset());
    Object.values(bk).forEach((f) => f.mockReset());
    taApi.mockReset().mockImplementation(() =>
        Promise.resolve({
            success: true,
            message: 'OK',
            data: [
                { id: 't1', label: '2026/2027', is_active: true },
                { id: 't0', label: '2025/2026', is_active: false },
            ],
        }),
    );
    kunjungi = vi.spyOn(router, 'visit').mockImplementation(() => undefined);
    vi.spyOn(toast, 'error');
    vi.spyOn(toast, 'success');
});
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

describe('Kepala Sekolah — Rekap Absensi Guru', () => {
    it('memfilter per hari/range, status, mencari, foto, ekspor, dan reset', async () => {
        api.getAbsensiGuru.mockImplementation(() =>
            ok([
                absen(),
                absen({ id: 'a2', nama_guru: 'Sari', mata_pelajaran: null, status: 'terlambat', keterangan: 'Macet', jam_masuk: null, foto_url: null }),
            ]),
        );
        renderWithInertia(<KepsekAbsensiGuru />);
        expect(screen.getByRole('heading', { name: 'REKAP ABSENSI GURU' })).toBeInTheDocument();
        expect(await screen.findByText('Hotman Sitorus')).toBeInTheDocument();
        const hari = (api.getAbsensiGuru.mock.calls.at(-1)![0] as { tanggal: string }).tanggal;
        expect(api.getAbsensiGuru).toHaveBeenLastCalledWith({ tanggal: hari, tahun_ajaran_id: 't1' });
        expect(screen.getByText('07.15 WIB')).toBeInTheDocument();
        expect(screen.getByTestId('ringkasan-total')).toHaveTextContent('2');
        expect(screen.getByTestId('ringkasan-terlambat')).toHaveTextContent('1');
        expect(screen.getByText('(2 data)')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Foto absensi Hotman Sitorus' }));
        expect(screen.getByRole('dialog', { name: 'Foto Absensi Guru' })).toBeInTheDocument();
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(screen.queryByRole('dialog', { name: 'Foto Absensi Guru' })).not.toBeInTheDocument();

        ekspor();
        expect(barisExcel()).toEqual([
            { No: 1, 'Nama Guru': 'Hotman Sitorus', 'Mata Pelajaran': 'Pemrograman Web', Tanggal: '2026-12-14', 'Jam Masuk': '07.15 WIB', Status: 'hadir', Keterangan: '-' },
            { No: 2, 'Nama Guru': 'Sari', 'Mata Pelajaran': '-', Tanggal: '2026-12-14', 'Jam Masuk': '-', Status: 'terlambat', Keterangan: 'Macet' },
        ]);
        expect(namaFile()).toBe(`rekap-absensi-guru-${hari}.xlsx`);

        fireEvent.change(screen.getByLabelText('Cari nama guru atau mata pelajaran'), { target: { value: 'web' } });
        expect(screen.queryByText('Sari')).not.toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Cari nama guru atau mata pelajaran'), { target: { value: 'zzz' } });
        expect(screen.getByText('Belum ada data absensi')).toBeInTheDocument();

        fireEvent.change(screen.getByLabelText('Tanggal'), { target: { value: '2026-12-13' } });
        await waitFor(() => expect(api.getAbsensiGuru).toHaveBeenLastCalledWith({ tanggal: '2026-12-13', tahun_ajaran_id: 't1' }));
        fireEvent.change(screen.getByLabelText('Mode Filter'), { target: { value: 'range' } });
        fireEvent.change(screen.getByLabelText('Tanggal Mulai'), { target: { value: '2026-12-01' } });
        fireEvent.change(screen.getByLabelText('Tanggal Akhir'), { target: { value: '2026-12-14' } });
        fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'terlambat' } });
        fireEvent.change(screen.getByLabelText('Tahun Ajaran'), { target: { value: 't0' } });
        await waitFor(() =>
            expect(api.getAbsensiGuru).toHaveBeenLastCalledWith({ tanggal_mulai: '2026-12-01', tanggal_akhir: '2026-12-14', status: 'terlambat', tahun_ajaran_id: 't0' }),
        );
        fireEvent.change(screen.getByLabelText('Cari nama guru atau mata pelajaran'), { target: { value: '' } });
        await screen.findByText('Sari');
        ekspor();
        expect(namaFile()).toBe('rekap-absensi-guru-2026-12-01_sd_2026-12-14.xlsx');

        fireEvent.click(screen.getByRole('button', { name: 'Reset Filter' }));
        expect(screen.getByLabelText('Mode Filter')).toHaveValue('harian');
        expect(screen.getByLabelText('Status')).toHaveValue('');

        api.getAbsensiGuru.mockImplementationOnce(() => Promise.reject(galat('Status harus hadir, terlambat, izin, sakit, atau alpa')));
        fireEvent.click(await screen.findByRole('button', { name: 'Refresh' }));
        expect(screen.getByRole('button', { name: '...' })).toBeDisabled();
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Status harus hadir, terlambat, izin, sakit, atau alpa'));
        expect(screen.getByText('Belum ada data absensi')).toBeInTheDocument();
    });

    it('tanpa tahun ajaran aktif tidak mengirim tahun_ajaran_id', async () => {
        taApi.mockImplementation(() => Promise.reject(new Error('x')));
        api.getAbsensiGuru.mockImplementation(() => ok([]));
        renderWithInertia(<KepsekAbsensiGuru />);
        await waitFor(() => expect(api.getAbsensiGuru).toHaveBeenCalledTimes(1));
        expect(api.getAbsensiGuru.mock.calls[0]![0]).not.toHaveProperty('tahun_ajaran_id');
        expect(await screen.findByText('Belum ada data absensi')).toBeInTheDocument();
    });

    it('jamWib memformat jam UTC ke WIB', () => {
        expect(jamWib(null)).toBe('-');
        expect(jamWib('2026-12-14T01:05:00Z')).toBe('08.05 WIB');
    });
});

describe('Kepala Sekolah — Rekap Absensi Siswa', () => {
    it('memilih kelas, mapel, tanggal, lalu menampilkan, mencari, dan mengekspor', async () => {
        api.getKelas.mockImplementation(() => ok([KELAS]));
        api.getMapelKelas.mockImplementation(() => ok([{ id: 'p1', nama_mapel: 'PBO', nama_guru: 'Hotman' }]));
        api.getRekapMapel.mockImplementation(() => ok([rekap('s1', 'Andreas', 9, '001'), rekap('s2', 'Bunga', 3, null)]));
        renderWithInertia(<KepsekAbsensiSiswa />);
        expect(screen.getByRole('heading', { name: 'Rekap Absensi Siswa' })).toBeInTheDocument();
        expect(await screen.findByRole('option', { name: 'XI TKJ 1' })).toBeInTheDocument();
        expect(api.getKelas).toHaveBeenCalledWith({ tahun_ajaran_id: 't1' });
        expect(screen.getByText('Pilih kelas terlebih dahulu.')).toBeInTheDocument();
        expect(screen.getByLabelText('Mata Pelajaran')).toBeDisabled();

        fireEvent.click(screen.getByRole('button', { name: 'Tampilkan' }));
        expect(toast.error).toHaveBeenCalledWith('Pilih kelas terlebih dahulu');

        fireEvent.change(screen.getByLabelText('Kelas'), { target: { value: 'r1' } });
        expect(await screen.findByRole('option', { name: 'PBO' })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Tampilkan' }));
        expect(screen.getByRole('button', { name: 'Memuat...' })).toBeDisabled();
        expect(await screen.findByText('Andreas')).toBeInTheDocument();
        expect(api.getRekapMapel).toHaveBeenLastCalledWith({ kelas_id: 'r1', pengampu_id: undefined, tanggal_mulai: undefined, tanggal_akhir: undefined });
        expect(screen.getByText(/Seluruh tahun ajaran/)).toHaveTextContent('Filter aktif: XI TKJ 1 · Semua Mapel · Seluruh tahun ajaran');
        expect(screen.getByTestId('ringkasan-hadir')).toHaveTextContent('12');
        expect(screen.getByTestId('ringkasan-siswa')).toHaveTextContent('2');

        ekspor();
        expect(barisExcel()[1]).toMatchObject({ No: 2, 'Nama Siswa': 'Bunga', NISN: '-', Hadir: 3, Izin: 1 });
        expect(namaFile()).toBe('rekap-absensi-siswa-XI TKJ 1.xlsx');

        fireEvent.change(screen.getByLabelText('Cari nama siswa atau NISN'), { target: { value: '001' } });
        expect(screen.queryByText('Bunga')).not.toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Cari nama siswa atau NISN'), { target: { value: 'zzz' } });
        expect(screen.getByText('Tidak ada siswa yang cocok.')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Cari nama siswa atau NISN'), { target: { value: '' } });

        fireEvent.change(screen.getByLabelText('Mata Pelajaran'), { target: { value: 'p1' } });
        fireEvent.change(screen.getByLabelText('Tanggal Mulai'), { target: { value: '2026-12-01' } });
        fireEvent.click(screen.getByRole('button', { name: 'Tampilkan' }));
        await waitFor(() =>
            expect(api.getRekapMapel).toHaveBeenLastCalledWith({ kelas_id: 'r1', pengampu_id: 'p1', tanggal_mulai: '2026-12-01', tanggal_akhir: undefined }),
        );
        expect(await screen.findByText(/2026-12-01 s\/d \.\.\./)).toHaveTextContent('PBO');
        fireEvent.change(screen.getByLabelText('Tanggal Mulai'), { target: { value: '' } });
        fireEvent.change(screen.getByLabelText('Tanggal Akhir'), { target: { value: '2026-12-14' } });
        expect(screen.getByText(/\.\.\. s\/d 2026-12-14/)).toBeInTheDocument();

        api.getRekapMapel.mockImplementationOnce(() => Promise.reject(new Error('x')));
        fireEvent.click(screen.getByRole('button', { name: 'Tampilkan' }));
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat rekap absensi'));
        expect(screen.getByText('Tidak ada siswa yang cocok.')).toBeInTheDocument();

        api.getMapelKelas.mockImplementationOnce(() => Promise.reject(new Error('x')));
        fireEvent.change(screen.getByLabelText('Kelas'), { target: { value: '' } });
        fireEvent.change(screen.getByLabelText('Kelas'), { target: { value: 'r1' } });
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat mata pelajaran'));

        ekspor();
        expect(namaFile()).toBe('rekap-absensi-siswa-XI TKJ 1.xlsx');
    });

    it('gagal memuat kelas dan tanpa tahun ajaran', async () => {
        taApi.mockImplementation(() => Promise.reject(new Error('x')));
        api.getKelas.mockImplementation(() => Promise.reject(new Error('x')));
        renderWithInertia(<KepsekAbsensiSiswa />);
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat daftar kelas'));
        expect(api.getKelas).toHaveBeenCalledWith(undefined);
    });

    it('nama file ekspor tanpa kelas terpilih', async () => {
        api.getKelas.mockImplementation(() => ok([KELAS]));
        api.getMapelKelas.mockImplementation(() => ok([]));
        api.getRekapMapel.mockImplementation(() => ok([rekap('s1', 'Andreas', 9, '001')]));
        renderWithInertia(<KepsekAbsensiSiswa />);
        await screen.findByRole('option', { name: 'XI TKJ 1' });
        fireEvent.change(screen.getByLabelText('Kelas'), { target: { value: 'r1' } });
        fireEvent.click(screen.getByRole('button', { name: 'Tampilkan' }));
        await screen.findByText('Andreas');
        api.getKelas.mockImplementation(() => ok([]));
        fireEvent.change(screen.getByLabelText('Tahun Ajaran'), { target: { value: 't0' } });
        await waitFor(() => expect(api.getKelas).toHaveBeenLastCalledWith({ tahun_ajaran_id: 't0' }));
        expect(screen.getByText('Pilih kelas terlebih dahulu.')).toBeInTheDocument();
    });
});

describe('Kepala Sekolah — Rekap Nilai Final', () => {
    it('memakai API pimpinan untuk semua kelas', async () => {
        api.getKelas.mockImplementation(() => ok([KELAS]));
        api.getMapelKelas.mockImplementation(() => ok([]));
        api.getRekapNilai.mockImplementation(() => ok([]));
        renderWithInertia(<KepsekRekapNilaiFinal />);
        expect(screen.getByRole('heading', { name: 'REKAP NILAI FINAL' })).toBeInTheDocument();
        await waitFor(() => expect(api.getRekapNilai).toHaveBeenCalledWith({ kelas_id: 'r1' }));
    });
});

describe('Kepala Sekolah — Persetujuan Pengembalian', () => {
    it('menampilkan pengajuan, membuka tinjau, detail, dan riwayat', async () => {
        bk.daftarPengembalian.mockImplementation(() => okDaftar([pengembalian(), pengembalian({ id: 'k2', status: 'disetujui', nama_siswa: 'Bunga' })]));
        bk.detailPengembalian.mockImplementation(() => ok(pengembalian({ id: 'k2', status: 'disetujui' })));
        bk.daftarLampiran.mockImplementation(() => ok([]));
        bk.riwayatPengembalian.mockImplementation(() => ok([]));
        renderWithInertia(<KepsekPersetujuanPengembalian />);
        expect(screen.getByRole('heading', { name: 'Persetujuan Pengembalian Siswa' })).toBeInTheDocument();
        fireEvent.click(await screen.findByRole('button', { name: 'Tinjau' }));
        expect(kunjungi).toHaveBeenCalledWith('/kepsek/persetujuan-pengembalian/k1');

        fireEvent.change(screen.getByLabelText('Status'), { target: { value: '' } });
        fireEvent.change(screen.getByLabelText('Dari tanggal'), { target: { value: '' } });
        fireEvent.click(await screen.findByRole('button', { name: 'Lihat detail' }));
        const detail = await screen.findByRole('dialog');
        fireEvent.keyDown(document, { key: 'Escape' });
        await waitFor(() => expect(detail).not.toBeInTheDocument());
        fireEvent.click(screen.getByRole('button', { name: 'Riwayat aktivitas' }));
        const riwayat = await screen.findByRole('dialog');
        fireEvent.keyDown(document, { key: 'Escape' });
        await waitFor(() => expect(riwayat).not.toBeInTheDocument());
    });
});

describe('Kepala Sekolah — Tinjau Pengembalian', () => {
    const muat = async (isi = pengembalian()) => {
        bk.detailPengembalian.mockImplementation(() => ok(isi));
        renderWithInertia(<KepsekTinjauPengembalian id="k1" />);
        expect(screen.getByText('Memuat pengajuan...')).toBeInTheDocument();
        expect(await screen.findByRole('heading', { name: 'Tinjau Pengajuan Pengembalian Siswa' })).toBeInTheDocument();
    };

    beforeEach(() => {
        bk.daftarLampiran.mockImplementation(() => ok([lampiran({ pengembalian_id: 'k1', nama_file: 'bukti.pdf' })]));
        bk.profilSiswa.mockImplementation(() => ok(profil()));
    });

    it('menampilkan detail lalu menolak (catatan wajib) dan menyetujui', async () => {
        await muat();
        expect(bk.daftarLampiran).toHaveBeenCalledWith({ pengembalian_id: 'k1' });
        expect(screen.getByText('Menunggu Persetujuan')).toBeInTheDocument();
        expect(screen.getByText('Rosmaida (Ibu)')).toBeInTheDocument();
        expect(screen.getByText('2 catatan')).toBeInTheDocument();
        expect(screen.getByText('Pemanggilan Orang Tua · Perilaku')).toBeInTheDocument();
        expect(screen.getByText('bukti.pdf')).toBeInTheDocument();
        expect(screen.getByText(/\(14 hari\)/)).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Tolak Pengajuan' }));
        let dialog = screen.getByRole('dialog', { name: 'Tolak pengajuan pengembalian?' });
        expect(within(dialog).getByText(/Orang tua: Rosmaida \(Ibu\)/)).toBeInTheDocument();
        fireEvent.click(within(dialog).getByRole('button', { name: 'Tolak Pengajuan' }));
        expect(toast.error).toHaveBeenCalledWith('Catatan penolakan wajib diisi');
        fireEvent.click(within(dialog).getByRole('button', { name: 'Batal' }));
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Tolak Pengajuan' }));
        dialog = screen.getByRole('dialog', { name: 'Tolak pengajuan pengembalian?' });
        fireEvent.change(within(dialog).getByPlaceholderText('Alasan penolakan untuk Guru BK'), { target: { value: '  Bukti kurang  ' } });
        bk.putuskanPengembalian.mockImplementationOnce(() => Promise.reject(galat('Pengajuan pengembalian tidak dalam status diajukan')));
        await act(async () => fireEvent.click(within(dialog).getByRole('button', { name: 'Tolak Pengajuan' })));
        expect(toast.error).toHaveBeenCalledWith('Pengajuan pengembalian tidak dalam status diajukan');
        expect(bk.putuskanPengembalian).toHaveBeenLastCalledWith('k1', { keputusan: 'ditolak', catatan_keputusan: 'Bukti kurang' });

        bk.putuskanPengembalian.mockImplementationOnce(() => ok(pengembalian({ status: 'ditolak' })));
        await act(async () => fireEvent.click(within(dialog).getByRole('button', { name: 'Tolak Pengajuan' })));
        expect(toast.success).toHaveBeenCalledWith('Pengajuan ditolak');
        expect(kunjungi).toHaveBeenLastCalledWith('/kepsek/persetujuan-pengembalian');

        fireEvent.keyDown(document, { key: 'Escape' });
        fireEvent.click(screen.getByRole('button', { name: 'Setujui Pengembalian' }));
        dialog = screen.getByRole('dialog', { name: 'Setujui pengembalian siswa?' });
        fireEvent.change(within(dialog).getByRole('textbox'), { target: { value: '   ' } });
        let selesai: (v: unknown) => void = () => undefined;
        bk.putuskanPengembalian.mockImplementationOnce(() => new Promise((r) => (selesai = r)) as never);
        fireEvent.click(within(dialog).getByRole('button', { name: 'Ya, Setujui' }));
        expect(within(dialog).getByRole('button', { name: 'Menyimpan...' })).toBeDisabled();
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(screen.getByRole('dialog')).toBeInTheDocument();
        await act(async () => selesai(ok(pengembalian({ status: 'disetujui' }))));
        expect(bk.putuskanPengembalian).toHaveBeenLastCalledWith('k1', { keputusan: 'disetujui', catatan_keputusan: null });
        expect(toast.success).toHaveBeenCalledWith('Pengajuan disetujui');

        fireEvent.click(screen.getByRole('button', { name: 'Kembali' }));
        expect(kunjungi).toHaveBeenLastCalledWith('/kepsek/persetujuan-pengembalian');
    });

    it('pengajuan sudah diputuskan, tanpa lampiran/riwayat/orang tua', async () => {
        bk.daftarLampiran.mockImplementation(() => Promise.reject(new Error('x')));
        bk.profilSiswa.mockImplementation(() => Promise.reject(new Error('x')));
        await muat(
            pengembalian({
                status: 'disetujui',
                nama_pengaju: null,
                nama_kelas: null,
                nisn: null,
                nama_orang_tua: null,
                tanggal_mulai: null,
                tanggal_sampai: null,
            }),
        );
        expect(screen.getByText('Disetujui')).toBeInTheDocument();
        expect(screen.getByText(/Diajukan oleh Guru BK · –/)).toBeInTheDocument();
        expect(screen.getByText('– · –')).toBeInTheDocument();
        expect(screen.getByText('Belum ada catatan pembinaan BK')).toBeInTheDocument();
        expect(screen.getByText('Tidak ada lampiran')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Setujui Pengembalian' })).not.toBeInTheDocument();
    });

    it('menampilkan nama kelas kosong di dialog keputusan', async () => {
        await muat(pengembalian({ nama_kelas: null, nama_orang_tua: null }));
        fireEvent.click(screen.getByRole('button', { name: 'Setujui Pengembalian' }));
        expect(within(screen.getByRole('dialog')).getByText('Andreas Sitorus · –')).toBeInTheDocument();
        expect(within(screen.getByRole('dialog')).queryByText(/Orang tua:/)).not.toBeInTheDocument();
    });

    it('kembali ke daftar bila pengajuan gagal dimuat', async () => {
        bk.detailPengembalian.mockImplementation(() => Promise.reject(galat('Data tidak ditemukan')));
        renderWithInertia(<KepsekTinjauPengembalian id="x" />);
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Data tidak ditemukan'));
        expect(kunjungi).toHaveBeenCalledWith('/kepsek/persetujuan-pengembalian', { replace: true });
    });

    it('mengabaikan hasil setelah halaman ditutup', async () => {
        let berhasil: (v: unknown) => void = () => undefined;
        bk.detailPengembalian.mockImplementationOnce(() => new Promise((r) => (berhasil = r)) as never);
        const { unmount } = renderWithInertia(<KepsekTinjauPengembalian id="k1" />);
        unmount();
        await act(async () => berhasil(ok(pengembalian())));
        expect(bk.daftarLampiran).toHaveBeenCalled();

        let gagal: (e: unknown) => void = () => undefined;
        bk.detailPengembalian.mockImplementationOnce(() => new Promise((_, j) => (gagal = j)) as never);
        const kedua = renderWithInertia(<KepsekTinjauPengembalian id="k1" />);
        kedua.unmount();
        await act(async () => gagal(new Error('x')));
        expect(toast.error).not.toHaveBeenCalled();
    });

    it('riwayatPembinaan mengurutkan terbaru di atas', () => {
        expect(riwayatPembinaan(profil()).map((r) => r.teks)).toEqual(['Pemanggilan Orang Tua · Perilaku', 'Pembinaan Orang Tua · Disiplin']);
    });
});

describe('API pimpinan', () => {
    it('memanggil endpoint /pimpinan/api', async () => {
        const { pimpinanApi: asli } = await vi.importActual<typeof import('@/features/pimpinan/api')>('@/features/pimpinan/api');
        const get = vi.spyOn(axios, 'get').mockResolvedValue({ data: { success: true, message: 'OK', data: [] } });
        await asli.getKelas();
        await asli.getMapelKelas('r1');
        await asli.getRekapMapel({ kelas_id: 'r1' });
        await asli.getRekapNilai({ kelas_id: 'r1' });
        expect(await asli.getAbsensiGuru({ tanggal: '2026-12-14' })).toEqual({ success: true, message: 'OK', data: [] });
        expect(get.mock.calls.map((c) => c[0])).toEqual([
            '/pimpinan/api/kelas',
            '/pimpinan/api/kelas/r1/mapel',
            '/pimpinan/api/presensi/rekap-mapel',
            '/pimpinan/api/rekap-nilai',
            '/pimpinan/api/absensi-guru',
        ]);
    });
});
