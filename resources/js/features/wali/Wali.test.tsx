import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import axios from 'axios';
import toast from 'react-hot-toast';
import * as XLSX from 'xlsx';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getDaftarTahunAjaran } from '@/features/bersama/api';
import { readExcelFile } from '@/features/bersama/importExcel';
import WaliAbsensiSiswaIndex from '@/pages/Wali/AbsensiSiswa/Index';
import WaliKebersihanIndex from '@/pages/Wali/KebersihanKelas/Index';
import WaliParentingIndex from '@/pages/Wali/Parenting/Index';
import WaliRefleksiIndex from '@/pages/Wali/Refleksi/Index';
import WaliRekapNilaiIndex from '@/pages/Wali/RekapNilai/Index';
import { renderWithInertia } from '@/test/render-with-inertia';
import type { SharedProps } from '@/types';

import { type BarisRekapNilai, type KelasWali, waliApi } from './api';

vi.mock('./api', async (asli) => ({
    ...(await asli<typeof import('./api')>()),
    waliApi: Object.fromEntries(
        [
            'getKelas',
            'getMapelKelas',
            'getSiswa',
            'getPresensi',
            'simpanPresensi',
            'getRekapPresensi',
            'getRekapMapel',
            'getRekapNilai',
            'getRefleksi',
            'simpanRefleksi',
            'getParenting',
            'simpanParenting',
            'getKebersihan',
            'simpanKebersihan',
        ].map((n) => [n, vi.fn()]),
    ),
}));
vi.mock('@/features/bersama/api', () => ({ getDaftarTahunAjaran: vi.fn() }));
vi.mock('@/features/bersama/importExcel', async (asli) => ({
    ...(await asli<typeof import('@/features/bersama/importExcel')>()),
    readExcelFile: vi.fn(),
}));
vi.mock('xlsx', () => ({
    utils: { book_new: vi.fn(() => ({})), json_to_sheet: vi.fn(() => ({})), aoa_to_sheet: vi.fn(() => ({})), sheet_add_json: vi.fn(), book_append_sheet: vi.fn() },
    writeFile: vi.fn(),
}));

const api = vi.mocked(waliApi);
const taApi = vi.mocked(getDaftarTahunAjaran);
const bacaExcel = vi.mocked(readExcelFile);
const ok = <T,>(data: T) => Promise.resolve({ success: true, message: 'OK', data });
const galat = (message: string) =>
    Object.assign(new axios.AxiosError('x'), { response: { data: { message }, status: 400, statusText: '', headers: {}, config: {} } });

const KELAS: KelasWali = { id: 'r1', kelas_id: 'k1', nama_kelas: 'XI TKJ 1', tingkat: 'XI', tahun_ajaran_id: 't1' };
const KELAS2: KelasWali = { ...KELAS, id: 'r2', nama_kelas: 'XI TKJ 2' };
const SISWA = [
    { id: 's1', nisn: '001', nama_lengkap: 'Andreas' },
    { id: 's2', nisn: null, nama_lengkap: 'Bunga' },
];
const rekap = (id: string, nama: string, hadir: number, total: number, nisn: string | null = null) => ({
    siswa_id: id,
    nisn,
    nama_lengkap: nama,
    hadir,
    izin: 0,
    sakit: 0,
    alpa: total - hadir,
    terlambat: 0,
    total,
    persen_hadir: total ? Math.round((hadir / total) * 100) : 0,
});
const AUTH = { auth: { user: { nama_lengkap: 'Bu Rina' } } } as unknown as Partial<SharedProps>;

const berkasExcel = () => new File(['x'], 'data.xlsx');
async function importExcel(baris: Record<string, unknown>[] | Error) {
    if (baris instanceof Error) bacaExcel.mockRejectedValueOnce(baris);
    else bacaExcel.mockResolvedValueOnce(baris);
    fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Import Excel/ }));
    fireEvent.change(screen.getByLabelText('File Excel'), { target: { files: [berkasExcel()] } });
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Import' }));
    });
}

beforeEach(() => {
    Object.values(api).forEach((f) => f.mockReset());
    taApi.mockReset();
    bacaExcel.mockReset();
    taApi.mockImplementation(() =>
        ok([
            { id: 't1', label: '2026/2027', is_active: true },
            { id: 't0', label: '2025/2026', is_active: false },
        ]),
    );
    api.getKelas.mockImplementation(() => ok([KELAS]));
    api.getMapelKelas.mockImplementation(() => ok([]));
    vi.spyOn(toast, 'error');
    vi.spyOn(toast, 'success');
    Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => vi.restoreAllMocks());

describe('Wali Kelas — Presensi Kelas', () => {
    beforeEach(() => {
        api.getSiswa.mockImplementation(() => ok(SISWA));
        api.getPresensi.mockImplementation(() =>
            ok([
                { id: 'p1', siswa_id: 's1', tanggal: '2026-12-14', status: 'izin', keterangan: 'Surat', nisn: '001', nama_lengkap: 'Andreas' },
                { id: 'p9', siswa_id: 'keluar', tanggal: '2026-12-14', status: 'hadir', keterangan: null, nisn: null, nama_lengkap: 'Keluar' },
            ]),
        );
    });

    it('mengisi dan menyimpan presensi harian', async () => {
        renderWithInertia(<WaliAbsensiSiswaIndex />);
        expect(await screen.findByText('Andreas')).toBeInTheDocument();
        expect(api.getKelas).toHaveBeenCalledWith({ tahun_ajaran_id: 't1' });
        expect(screen.getByText(/Kelas dipilih:/).parentElement).toHaveTextContent('XI TKJ 1');
        expect(screen.getByLabelText('Keterangan Andreas')).toHaveValue('Surat');
        expect(screen.getByTestId('ringkasan-izin')).toHaveTextContent('1');

        fireEvent.click(screen.getByRole('button', { name: 'Simpan Presensi' }));
        expect(toast.error).toHaveBeenCalledWith('Masih ada 1 siswa yang belum diisi status presensinya');
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Export Excel/ }));
        expect(XLSX.utils.json_to_sheet).toHaveBeenLastCalledWith([
            expect.objectContaining({ Status: 'izin' }),
            expect.objectContaining({ Status: '-', Keterangan: '-' }),
        ]);
        fireEvent.click(within(screen.getByRole('group', { name: 'Status Bunga' })).getByRole('button', { name: 'terlambat' }));
        fireEvent.change(screen.getByLabelText('Keterangan Bunga'), { target: { value: 'Macet' } });

        api.simpanPresensi.mockImplementationOnce(() => Promise.reject(galat('Status presensi siswa ID s2 tidak valid')));
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Presensi' }));
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Status presensi siswa ID s2 tidak valid'));
        api.simpanPresensi.mockImplementationOnce(() => ok({ jumlah: 2 }));
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Presensi' }));
        expect(screen.getByRole('button', { name: 'Menyimpan...' })).toBeDisabled();
        await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Presensi kelas berhasil disimpan'));
        expect(api.simpanPresensi).toHaveBeenLastCalledWith({
            kelas_id: 'r1',
            tanggal: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
            data_absensi: [
                { siswa_id: 's1', status: 'izin', keterangan: 'Surat' },
                { siswa_id: 's2', status: 'terlambat', keterangan: 'Macet' },
            ],
        });

        // Ekspor tab Presensi; menu tambah dan impor
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Export Excel/ }));
        expect(XLSX.utils.json_to_sheet).toHaveBeenLastCalledWith([
            { No: 1, 'Nama Siswa': 'Andreas', NISN: '001', Status: 'izin', Keterangan: 'Surat' },
            { No: 2, 'Nama Siswa': 'Bunga', NISN: '-', Status: 'terlambat', Keterangan: 'Macet' },
        ]);
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Import Excel/ }));
        fireEvent.click(screen.getByRole('button', { name: 'Riwayat' }));
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Tambah Data/ }));
        expect(screen.getByLabelText('Kelas presensi')).toBeInTheDocument();
        await waitFor(() => expect(Element.prototype.scrollIntoView).toHaveBeenCalled());

        // Kosongkan tanggal, lalu kelas
        fireEvent.change(screen.getByLabelText('Tanggal presensi'), { target: { value: '' } });
        expect(screen.queryByText('Andreas')).not.toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Kelas presensi'), { target: { value: '' } });
        expect(screen.getByText('Pilih kelas terlebih dahulu.')).toBeInTheDocument();
    });

    it('kelas tanpa siswa, galat memuat, dan permintaan lama diabaikan', async () => {
        api.getPresensi.mockImplementation(() =>
            ok([{ id: 'p1', siswa_id: 's1', tanggal: '2026-12-14', status: 'hadir', keterangan: null, nisn: '001', nama_lengkap: 'Andreas' }]),
        );
        api.getKelas.mockImplementation(() => ok([KELAS, KELAS2]));
        renderWithInertia(<WaliAbsensiSiswaIndex />);
        await screen.findAllByRole('option', { name: 'XI TKJ 2' });
        expect(screen.getByLabelText('Kelas presensi')).toHaveValue('');

        api.getSiswa.mockImplementationOnce(() => ok([]));
        fireEvent.change(screen.getByLabelText('Kelas presensi'), { target: { value: 'r2' } });
        expect(await screen.findByText('Tidak ada siswa pada kelas ini.')).toBeInTheDocument();

        api.getSiswa.mockImplementationOnce(() => Promise.reject(new Error('putus')));
        fireEvent.change(screen.getByLabelText('Kelas presensi'), { target: { value: 'r1' } });
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat data presensi'));

        let lepas!: (v: Awaited<ReturnType<typeof api.getSiswa>>) => void;
        api.getSiswa.mockImplementationOnce(() => new Promise((r) => (lepas = r)));
        fireEvent.change(screen.getByLabelText('Kelas presensi'), { target: { value: 'r2' } });
        expect(screen.getByText('Memuat siswa...')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Kelas presensi'), { target: { value: 'r1' } });
        await screen.findByText('Andreas');
        await act(async () => lepas({ success: true, message: 'OK', data: [] }));
        expect(screen.getByText('Andreas')).toBeInTheDocument();

        let tolak!: (e: unknown) => void;
        api.getSiswa.mockImplementationOnce(() => new Promise((_, r) => (tolak = r)));
        fireEvent.change(screen.getByLabelText('Kelas presensi'), { target: { value: 'r2' } });
        fireEvent.change(screen.getByLabelText('Kelas presensi'), { target: { value: 'r1' } });
        await screen.findByText('Andreas');
        const galatSebelum = vi.mocked(toast.error).mock.calls.length;
        await act(async () => tolak(new Error('lama')));
        expect(vi.mocked(toast.error).mock.calls.length).toBe(galatSebelum);

        api.getKelas.mockImplementationOnce(() => Promise.reject(new Error('x')));
        fireEvent.change(screen.getByLabelText('Tahun Ajaran'), { target: { value: 't0' } });
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat kelas'));
    });

    it('Riwayat, Rekap, dan Rekap Mapel', async () => {
        renderWithInertia(<WaliAbsensiSiswaIndex />);
        await screen.findByText('Andreas');

        // Riwayat
        fireEvent.click(screen.getByRole('button', { name: 'Riwayat' }));
        expect(screen.getByText('Pilih kelas dan klik Tampilkan.')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Tanggal riwayat'), { target: { value: '' } });
        fireEvent.click(screen.getByRole('button', { name: 'Tampilkan' }));
        expect(toast.error).toHaveBeenCalledWith('Pilih tanggal riwayat terlebih dahulu');
        fireEvent.change(screen.getByLabelText('Tanggal riwayat'), { target: { value: '2026-12-14' } });
        api.getPresensi.mockImplementationOnce(() => Promise.reject(new Error('x')));
        fireEvent.click(screen.getByRole('button', { name: 'Tampilkan' }));
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat riwayat'));
        const info = vi.fn();
        vi.spyOn(toast, 'custom').mockImplementation(info);
        api.getPresensi.mockImplementationOnce(() => ok([]));
        fireEvent.click(screen.getByRole('button', { name: 'Tampilkan' }));
        await waitFor(() => expect(api.getPresensi).toHaveBeenLastCalledWith({ kelas_id: 'r1', tanggal: '2026-12-14' }));
        api.getPresensi.mockImplementationOnce(() =>
            ok([
                { id: 'p1', siswa_id: 's1', tanggal: '2026-12-14', status: 'izin', keterangan: 'Surat', nisn: '001', nama_lengkap: 'Andreas' },
                { id: 'p2', siswa_id: 's2', tanggal: '2026-12-14', status: 'libur', keterangan: null, nisn: null, nama_lengkap: 'Bunga' },
            ]),
        );
        fireEvent.click(screen.getByRole('button', { name: 'Tampilkan' }));
        expect(screen.getByRole('button', { name: 'Memuat...' })).toBeDisabled();
        expect(await screen.findByText('Surat')).toBeInTheDocument();
        expect(screen.getByText('libur')).toHaveClass('bg-gray-100');
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Export Excel/ }));
        expect(XLSX.utils.json_to_sheet).toHaveBeenLastCalledWith([
            expect.objectContaining({ 'Nama Siswa': 'Andreas', Status: 'izin', Keterangan: 'Surat' }),
            expect.objectContaining({ 'Nama Siswa': 'Bunga', Keterangan: '-' }),
        ]);
        fireEvent.change(screen.getByLabelText('Cari siswa, status, atau keterangan'), { target: { value: 'zzz' } });
        expect(screen.getByText('Tidak ada data yang cocok')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Kelas riwayat'), { target: { value: '' } });
        fireEvent.click(screen.getByRole('button', { name: 'Tampilkan' }));
        expect(toast.error).toHaveBeenCalledWith('Pilih kelas terlebih dahulu');

        // Rekap
        fireEvent.click(screen.getByRole('button', { name: 'Rekap' }));
        expect(screen.getByText('Pilih kelas dan klik Tampilkan.')).toBeInTheDocument();
        api.getRekapPresensi.mockImplementationOnce(() => Promise.reject(new Error('x')));
        fireEvent.click(screen.getByRole('button', { name: 'Tampilkan' }));
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat rekap'));
        fireEvent.change(screen.getByLabelText('Tanggal mulai rekap'), { target: { value: '2026-12-01' } });
        fireEvent.change(screen.getByLabelText('Tanggal akhir rekap'), { target: { value: '2026-12-31' } });
        api.getRekapPresensi.mockImplementationOnce(() => ok([rekap('s1', 'Andreas', 4, 5), rekap('s2', 'Bunga', 1, 2)]));
        fireEvent.click(screen.getByRole('button', { name: 'Tampilkan' }));
        expect(screen.getByRole('button', { name: 'Memuat...' })).toBeDisabled();
        expect(await screen.findByText('80%')).toHaveClass('bg-green-100');
        expect(screen.getByText('50%')).toHaveClass('bg-red-100');
        expect(api.getRekapPresensi).toHaveBeenLastCalledWith({ kelas_id: 'r1', tanggal_mulai: '2026-12-01', tanggal_akhir: '2026-12-31' });
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Export Excel/ }));
        expect(XLSX.utils.json_to_sheet).toHaveBeenLastCalledWith([
            expect.objectContaining({ 'Nama Siswa': 'Andreas', Hadir: 4, Total: 5, 'Persentase Hadir': '80%' }),
            expect.objectContaining({ 'Nama Siswa': 'Bunga' }),
        ]);
        fireEvent.change(screen.getByLabelText('Cari nama siswa'), { target: { value: 'zzz' } });
        expect(screen.getByText('Tidak ada data yang cocok')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Kelas rekap'), { target: { value: '' } });
        fireEvent.click(screen.getByRole('button', { name: 'Tampilkan' }));
        expect(toast.error).toHaveBeenLastCalledWith('Pilih kelas terlebih dahulu');
        fireEvent.change(screen.getByLabelText('Tanggal mulai rekap'), { target: { value: '' } });
        fireEvent.change(screen.getByLabelText('Tanggal akhir rekap'), { target: { value: '' } });
        fireEvent.change(screen.getByLabelText('Kelas rekap'), { target: { value: 'r1' } });
        api.getRekapPresensi.mockImplementationOnce(() => ok([]));
        fireEvent.click(screen.getByRole('button', { name: 'Tampilkan' }));
        await waitFor(() => expect(api.getRekapPresensi).toHaveBeenLastCalledWith({ kelas_id: 'r1', tanggal_mulai: undefined, tanggal_akhir: undefined }));

        // Rekap Mapel
        api.getMapelKelas.mockImplementation(() =>
            ok([
                { id: 'p1', nama_mapel: 'Jaringan', nama_guru: 'Pak Budi' },
                { id: 'p2', nama_mapel: 'Basis Data', nama_guru: null },
            ]),
        );
        fireEvent.click(screen.getByRole('button', { name: 'Rekap Mapel' }));
        expect(screen.getByText('Klik Tampilkan untuk memuat rekap.')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Kelas rekap mapel'), { target: { value: '' } });
        expect(screen.getByText('Pilih kelas terlebih dahulu.')).toBeInTheDocument();
        expect(screen.getByLabelText('Mata Pelajaran')).toBeDisabled();
        fireEvent.change(screen.getByLabelText('Kelas rekap mapel'), { target: { value: 'r1' } });
        expect(await screen.findByRole('option', { name: 'Jaringan — Pak Budi' })).toBeInTheDocument();
        expect(screen.getByRole('option', { name: 'Basis Data' })).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Mata Pelajaran'), { target: { value: 'p1' } });
        fireEvent.change(screen.getByLabelText('Tanggal mulai rekap mapel'), { target: { value: '2026-12-01' } });
        fireEvent.change(screen.getByLabelText('Tanggal akhir rekap mapel'), { target: { value: '2026-12-31' } });
        api.getRekapMapel.mockImplementationOnce(() => Promise.reject(new Error('x')));
        fireEvent.click(screen.getByRole('button', { name: 'Tampilkan' }));
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat rekap absensi'));
        expect(screen.getByText('Tidak ada siswa ditemukan.')).toBeInTheDocument();
        api.getRekapMapel.mockImplementationOnce(() => ok([rekap('s1', 'Andreas', 3, 4, '001'), rekap('s2', 'Bunga', 0, 0)]));
        fireEvent.click(screen.getByRole('button', { name: 'Tampilkan' }));
        expect(await screen.findByText('75%')).toHaveClass('bg-green-100');
        expect(api.getRekapMapel).toHaveBeenLastCalledWith({ kelas_id: 'r1', pengampu_id: 'p1', tanggal_mulai: '2026-12-01', tanggal_akhir: '2026-12-31' });
        expect(screen.getByTestId('ringkasan-total')).toHaveTextContent('4');
        expect(screen.getByTestId('ringkasan-hadir')).toHaveTextContent('3');
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Export Excel/ }));
        expect(XLSX.utils.json_to_sheet).toHaveBeenLastCalledWith([expect.objectContaining({ NISN: '001' }), expect.objectContaining({ NISN: '-' })]);
        fireEvent.change(screen.getByLabelText('Cari nama siswa atau NISN'), { target: { value: '001' } });
        expect(screen.queryByText('Bunga')).not.toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Mata Pelajaran'), { target: { value: '' } });
        fireEvent.change(screen.getByLabelText('Tanggal mulai rekap mapel'), { target: { value: '' } });
        fireEvent.change(screen.getByLabelText('Tanggal akhir rekap mapel'), { target: { value: '' } });
        api.getRekapMapel.mockImplementationOnce(() => ok([]));
        fireEvent.click(screen.getByRole('button', { name: 'Tampilkan' }));
        await waitFor(() =>
            expect(api.getRekapMapel).toHaveBeenLastCalledWith({ kelas_id: 'r1', pengampu_id: undefined, tanggal_mulai: undefined, tanggal_akhir: undefined }),
        );
        api.getMapelKelas.mockImplementationOnce(() => Promise.reject(new Error('x')));
        fireEvent.change(screen.getByLabelText('Kelas rekap mapel'), { target: { value: '' } });
        fireEvent.change(screen.getByLabelText('Kelas rekap mapel'), { target: { value: 'r1' } });
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat data kelas'));
        expect(info).toBeDefined();
    });
});

describe('Wali Kelas — Rekap Nilai', () => {
    const nilai = (isi: Partial<BarisRekapNilai>): BarisRekapNilai => ({
        id: 'n1',
        siswa_id: 's1',
        nisn: '001',
        nama_siswa: 'Andreas',
        pengampu_id: 'p1',
        nama_mapel: 'Jaringan',
        semester: 'ganjil',
        rata_harian: 90,
        tugas: 80,
        kuis: 80,
        uts: 80,
        uas: 80,
        praktik: 80,
        predikat_perilaku: 'A',
        nilai_perilaku: 95,
        nilai_akhir: 92.5,
        ...isi,
    });

    it('menampilkan statistik, filter mapel, cari, dan ekspor', async () => {
        api.getMapelKelas.mockImplementation(() => ok([{ id: 'p1', nama_mapel: 'Jaringan', nama_guru: null }]));
        api.getRekapNilai.mockImplementation(() =>
            ok([
                nilai({}),
                nilai({ id: 'n2', nama_siswa: 'Bunga', nisn: null, semester: 'genap', predikat_perilaku: 'B', nilai_perilaku: null, nilai_akhir: 64, tugas: null }),
                nilai({ id: 'n3', nama_siswa: 'Citra', predikat_perilaku: null, nilai_perilaku: null, nilai_akhir: null, rata_harian: null }),
                nilai({ id: 'n4', nama_siswa: 'Dedi', nilai_akhir: 85 }),
                nilai({ id: 'n5', nama_siswa: 'Eka', nilai_akhir: 75 }),
                nilai({ id: 'n6', nama_siswa: 'Fani', nilai_akhir: 50 }),
            ]),
        );
        renderWithInertia(<WaliRekapNilaiIndex />);
        expect(await screen.findByText('Andreas')).toBeInTheDocument();
        expect(screen.getByText(/tahun ajaran 2026\/2027/)).toBeInTheDocument();
        expect(screen.getAllByText('A (95)').length).toBe(4);
        expect(screen.getAllByText('B').length).toBeGreaterThan(0);
        expect(screen.getAllByText('92.50').length).toBe(2);
        expect(screen.getByText('Semester Genap')).toBeInTheDocument();
        expect(screen.getByText('Kelas XI TKJ 1')).toBeInTheDocument();
        expect(screen.getByText('Total Data').nextSibling).toHaveTextContent('6');
        expect(screen.getByText('Tuntas').nextSibling).toHaveTextContent('3');
        expect(screen.getByText('Belum Tuntas').nextSibling).toHaveTextContent('2');
        expect(screen.getByText('Tertinggi').nextSibling).toHaveTextContent('92.50');
        ['bg-green-100', 'bg-blue-100', 'bg-yellow-100', 'bg-orange-100', 'bg-red-100'].forEach((k) =>
            expect(document.querySelector(`span.${k}`)).not.toBeNull(),
        );

        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Export Excel/ }));
        const baris = vi.mocked(XLSX.utils.json_to_sheet).mock.calls.at(-1)![0] as Record<string, unknown>[];
        expect(baris[0]).toMatchObject({ NISN: '001', Kelas: 'XI TKJ 1', Semester: 'Ganjil', Harian: 90, Perilaku: 'A (95)', 'Nilai Akhir': 92.5, Predikat: 'A' });
        expect(baris[1]).toMatchObject({ NISN: '-', Tugas: '', Perilaku: 'B' });
        expect(baris[2]).toMatchObject({ Perilaku: '', 'Nilai Akhir': '', Predikat: '' });

        fireEvent.change(screen.getByLabelText('Mata Pelajaran'), { target: { value: 'p1' } });
        await waitFor(() => expect(api.getRekapNilai).toHaveBeenLastCalledWith({ kelas_id: 'r1', pengampu_id: 'p1' }));
        fireEvent.change(screen.getByLabelText('Cari nama, NISN, atau mapel'), { target: { value: 'zzz' } });
        expect(screen.getByText('Tidak ada data yang cocok')).toBeInTheDocument();
        expect(screen.getByText('Rata-rata').nextSibling).toHaveTextContent('–');

        api.getRekapNilai.mockImplementationOnce(() => Promise.reject(new Error('x')));
        fireEvent.click(screen.getByRole('button', { name: 'Tampilkan' }));
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat rekap nilai final'));
        fireEvent.change(screen.getByLabelText('Cari nama, NISN, atau mapel'), { target: { value: '' } });
        api.getRekapNilai.mockImplementationOnce(() => ok([]));
        fireEvent.click(screen.getByRole('button', { name: 'Tampilkan' }));
        expect(screen.getByRole('button', { name: 'Memuat...' })).toBeDisabled();
        expect(await screen.findByText('Belum ada nilai')).toBeInTheDocument();

        api.getMapelKelas.mockImplementationOnce(() => Promise.reject(new Error('x')));
        api.getRekapNilai.mockImplementationOnce(() => ok([]));
        fireEvent.change(screen.getByLabelText('Kelas'), { target: { value: '' } });
        expect(screen.getByText('Pilih kelas untuk menampilkan data', { selector: 'p.text-xs' })).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Mata Pelajaran'), { target: { value: '' } });
        fireEvent.change(screen.getByLabelText('Kelas'), { target: { value: 'r1' } });
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat mapel'));
    });

    it('gagal memuat kelas dan tahun ajaran tanpa tahun aktif', async () => {
        api.getKelas.mockImplementation(() => Promise.reject(new Error('x')));
        renderWithInertia(<WaliRekapNilaiIndex />);
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat kelas'));
        taApi.mockImplementation(() => ok([{ id: 't0', label: '2025/2026', is_active: false }]));
        api.getKelas.mockImplementation(() => ok([KELAS]));
        renderWithInertia(<WaliAbsensiSiswaIndex />);
        await waitFor(() => expect(api.getKelas).toHaveBeenLastCalledWith({}));
        api.getKelas.mockImplementation(() => Promise.reject(new Error('x')));
        api.getRefleksi.mockImplementation(() => ok([]));
        renderWithInertia(<WaliRefleksiIndex />);
        await waitFor(() => expect(vi.mocked(toast.error).mock.calls.filter((c) => c[0] === 'Gagal memuat kelas').length).toBe(2));
        api.getKelas.mockImplementation(() => ok([KELAS, KELAS2]));
        api.getKebersihan.mockImplementation(() => ok([]));
        renderWithInertia(<WaliKebersihanIndex />);
        expect(await screen.findAllByRole('option', { name: 'XI TKJ 2' })).not.toHaveLength(0);
    });

    it('tahun ajaran gagal dimuat: kelas dari tahun aktif', async () => {
        taApi.mockImplementationOnce(() => Promise.reject(new Error('x')));
        api.getKelas.mockImplementation(() => ok([KELAS, KELAS2]));
        renderWithInertia(<WaliRekapNilaiIndex />);
        await waitFor(() => expect(api.getKelas).toHaveBeenCalledWith({}));
        expect(screen.getByLabelText('Kelas')).toHaveValue('');
        expect(screen.getByText(/tahun ajaran yang dipilih/)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Tampilkan' })).toBeDisabled();
    });
});

describe('Wali Kelas — Refleksi, Parenting, Kebersihan', () => {
    it('Refleksi: simpan, riwayat, cari, ekspor, dan impor', async () => {
        api.getRefleksi.mockImplementation(() =>
            ok([
                { id: 'f1', tanggal: '2026-12-14', capaian: 'Modul 3 selesai', tantangan: null, rencana: 'Remedial' },
                { id: 'f2', tanggal: '2026-12-07', capaian: null, tantangan: 'Kurang fokus', rencana: null },
            ]),
        );
        renderWithInertia(<WaliRefleksiIndex />);
        expect(await screen.findByText(/Modul 3 selesai/)).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Simpan Refleksi' }));
        expect(toast.error).toHaveBeenCalledWith('Isi minimal satu kolom refleksi');
        fireEvent.change(screen.getByLabelText('Capaian Pembelajaran Minggu Ini'), { target: { value: 'Praktik jaringan' } });
        fireEvent.change(screen.getByLabelText('Tanggal'), { target: { value: '2026-12-14' } });
        api.simpanRefleksi.mockImplementationOnce(() => Promise.reject(galat('tanggal harus berformat YYYY-MM-DD')));
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Refleksi' }));
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('tanggal harus berformat YYYY-MM-DD'));
        api.simpanRefleksi.mockImplementationOnce(() => ok({ id: 'f3' }));
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Refleksi' }));
        expect(screen.getByRole('button', { name: 'Menyimpan...' })).toBeDisabled();
        await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Refleksi berhasil disimpan!'));
        expect(api.simpanRefleksi).toHaveBeenLastCalledWith({ kelas_id: 'r1', tanggal: '2026-12-14', capaian: 'Praktik jaringan', tantangan: '', rencana: '' });
        expect(screen.getByLabelText('Capaian Pembelajaran Minggu Ini')).toHaveValue('');

        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Export Excel/ }));
        expect(XLSX.utils.json_to_sheet).toHaveBeenLastCalledWith([
            expect.objectContaining({ Tanggal: '2026-12-14', 'Capaian Pembelajaran Minggu Ini': 'Modul 3 selesai', 'Tantangan yang Dihadapi': '-' }),
            expect.anything(),
        ]);
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Tambah Data/ }));
        expect(Element.prototype.scrollIntoView).toHaveBeenCalled();

        // Impor: template, berhasil, gagal per baris, file kosong, file rusak
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Import Excel/ }));
        fireEvent.click(screen.getByRole('button', { name: /Unduh Template Excel/ }));
        expect(XLSX.writeFile).toHaveBeenLastCalledWith(expect.anything(), 'template-import-refleksi.xlsx');
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        api.simpanRefleksi.mockImplementation(() => ok({ id: 'x' }));
        api.simpanRefleksi.mockImplementationOnce(() => ok({ id: 'x' })).mockImplementationOnce(() => Promise.reject(galat('Isi minimal satu kolom refleksi')));
        await importExcel([
            { Kelas: 'xi tkj 1', Tanggal: '2026-08-01', Capaian: 'A' },
            { Kelas: 'XI TKJ 1', Tantangan: 'B' },
            { Kelas: 'X', Rencana: 'C' },
            { Kelas: 'XI TKJ 1' },
        ]);
        expect(api.simpanRefleksi).toHaveBeenCalledWith(expect.objectContaining({ kelas_id: 'r1', tanggal: '2026-08-01', capaian: 'A' }));
        expect(toast.success).toHaveBeenCalledWith('Import selesai: 2 refleksi ditambahkan, 2 gagal');
        expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('Baris 3: Isi minimal satu kolom refleksi'), { duration: 6000 });
        await importExcel([]);
        expect(toast.error).toHaveBeenCalledWith('File Excel kosong atau tidak berisi data');
        await importExcel([{ Kelas: 'Tidak Ada', Capaian: 'A' }]);
        await importExcel(new Error('rusak'));
        expect(toast.error).toHaveBeenCalledWith('Gagal membaca file Excel');
        expect(screen.getByRole('dialog', { name: 'Import Excel Refleksi' })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));

        // Cari dan kelas kosong
        fireEvent.change(screen.getByLabelText('Cari capaian, tantangan, atau rencana'), { target: { value: 'zzz' } });
        expect(screen.getByText('Tidak ada refleksi yang cocok')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Cari capaian, tantangan, atau rencana'), { target: { value: '' } });
        api.getKelas.mockImplementationOnce(() => ok([KELAS2]));
        api.getRefleksi.mockImplementationOnce(() => Promise.reject(new Error('x')));
        fireEvent.change(screen.getByLabelText('Tahun Ajaran'), { target: { value: 't0' } });
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat riwayat refleksi'));
        expect(screen.getByText('Belum ada riwayat refleksi')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Kelas'), { target: { value: '' } });
        expect(screen.getByText('Pilih kelas terlebih dahulu')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Refleksi' }));
        expect(toast.error).toHaveBeenLastCalledWith('Pilih kelas terlebih dahulu');
        // Impor tanpa kelas terpilih dan nama kelas tak dikenal
        await importExcel([{ Kelas: 'Tidak Ada', Capaian: 'A' }]);
        expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('Kelas "Tidak Ada" tidak ditemukan'), { duration: 6000 });
    });

    it('Parenting: simpan dengan lampiran, histori, pratinjau, dan impor', async () => {
        api.getParenting.mockImplementation(() =>
            ok([
                { id: 'g1', tanggal: '2026-12-14', kehadiran_ortu: 25, agenda: 'Sosialisasi', ringkasan: 'Lancar', foto_url: '/wali/api/parenting/g1/dokumentasi' },
                { id: 'g2', tanggal: '2026-12-01', kehadiran_ortu: 0, agenda: 'Rapat Awal', ringkasan: null, foto_url: null },
            ]),
        );
        renderWithInertia(<WaliParentingIndex />, AUTH);
        expect(await screen.findByText('Sosialisasi')).toBeInTheDocument();
        expect(screen.getByText('Wali Kelas: Bu Rina | XI TKJ 1')).toBeInTheDocument();
        expect(screen.getByText('25 ORANGTUA')).toBeInTheDocument();

        // Pratinjau lampiran histori (bingkai)
        fireEvent.click(screen.getByRole('button', { name: 'Lihat lampiran Sosialisasi' }));
        expect(screen.getByTitle('Lampiran — Sosialisasi')).toHaveAttribute('src', '/wali/api/parenting/g1/dokumentasi');
        fireEvent.click(screen.getByRole('button', { name: '✕ Tutup' }));

        const form = screen.getByRole('form', { name: 'Catat Pertemuan' });
        fireEvent.submit(form);
        expect(toast.error).toHaveBeenCalledWith('Agenda utama wajib diisi');
        fireEvent.change(within(form).getByLabelText('Agenda Utama'), { target: { value: 'Pembagian Rapor' } });
        fireEvent.change(within(form).getByLabelText('Kehadiran Orang Tua'), { target: { value: '30' } });
        fireEvent.change(within(form).getByLabelText('Tanggal Pertemuan'), { target: { value: '2026-12-20' } });
        fireEvent.change(within(form).getByLabelText('Hasil Keputusan / Catatan Penting'), { target: { value: 'Rapor dibagikan' } });

        // Lampiran: pilih dengan klik kotak, foto lalu PDF, pratinjau, hapus
        const klik = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => undefined);
        fireEvent.click(within(form).getByRole('button', { name: /Klik untuk upload/ }));
        expect(klik).toHaveBeenCalled();
        fireEvent.change(within(form).getByLabelText('Berkas dokumentasi'), { target: { files: [] } });
        fireEvent.change(within(form).getByLabelText('Berkas dokumentasi'), { target: { files: [new File(['img'], 'rapat.png', { type: 'image/png' })] } });
        expect(await within(form).findByAltText('Preview foto')).toBeInTheDocument();
        fireEvent.click(within(form).getByRole('button', { name: 'Preview lampiran' }));
        expect(screen.getByAltText('Preview Lampiran Parenting')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: '✕ Tutup' }));
        fireEvent.click(within(form).getByRole('button', { name: '✕ Hapus' }));
        const pdf = new File(['%PDF'], 'notulen.pdf', { type: 'application/pdf' });
        fireEvent.change(within(form).getByLabelText('Berkas dokumentasi'), { target: { files: [pdf] } });
        expect(await within(form).findByText('📄 notulen.pdf')).toBeInTheDocument();
        fireEvent.click(within(form).getByRole('button', { name: 'Preview lampiran' }));
        expect(screen.getByTitle('Preview Lampiran Parenting')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: '✕ Tutup' }));

        api.simpanParenting.mockImplementationOnce(() => Promise.reject(galat('Dokumentasi harus JPG, PNG, WEBP, atau PDF maksimal 20 MB')));
        fireEvent.submit(form);
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Dokumentasi harus JPG, PNG, WEBP, atau PDF maksimal 20 MB'));
        api.simpanParenting.mockImplementationOnce(() => ok({ id: 'g3' }));
        fireEvent.submit(form);
        expect(within(form).getByRole('button', { name: 'Menyimpan...' })).toBeDisabled();
        await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Laporan parenting berhasil disimpan!'));
        expect(api.simpanParenting).toHaveBeenLastCalledWith({
            kelas_id: 'r1',
            tanggal: '2026-12-20',
            kehadiran_ortu: '30',
            agenda: 'Pembagian Rapor',
            ringkasan: 'Rapor dibagikan',
            foto: pdf,
        });
        expect(within(form).getByLabelText('Agenda Utama')).toHaveValue('');
        // Tanpa kehadiran: dikirim "0"
        fireEvent.change(within(form).getByLabelText('Agenda Utama'), { target: { value: 'Rapat' } });
        api.simpanParenting.mockImplementationOnce(() => ok({ id: 'g4' }));
        fireEvent.submit(form);
        await waitFor(() => expect(api.simpanParenting).toHaveBeenLastCalledWith(expect.objectContaining({ kehadiran_ortu: '0', foto: null })));

        // Ekspor, impor, cari
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Export Excel/ }));
        expect(XLSX.utils.json_to_sheet).toHaveBeenLastCalledWith([
            expect.objectContaining({ Agenda: 'Sosialisasi', 'Kehadiran Orangtua': 25 }),
            expect.objectContaining({ 'Ringkasan Hasil': '-' }),
        ]);
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Import Excel/ }));
        fireEvent.click(screen.getByRole('button', { name: /Unduh Template Excel/ }));
        expect(XLSX.writeFile).toHaveBeenLastCalledWith(expect.anything(), 'template-import-parenting.xlsx');
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        api.simpanParenting.mockImplementation(() => ok({ id: 'x' }));
        await importExcel([{ Kelas: 'XI TKJ 1', Agenda: 'A', 'Kehadiran Ortu': '10', Ringkasan: 'R' }, { Agenda: 'B' }, { Kelas: 'XI TKJ 1' }]);
        expect(api.simpanParenting).toHaveBeenCalledWith(expect.objectContaining({ agenda: 'A', kehadiran_ortu: '10', ringkasan: 'R' }));
        expect(api.simpanParenting).toHaveBeenLastCalledWith(expect.objectContaining({ agenda: 'B', kehadiran_ortu: '0' }));
        expect(toast.success).toHaveBeenCalledWith('Import selesai: 2 parenting ditambahkan, 1 gagal');
        await importExcel([]);
        await importExcel(new Error('rusak'));
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Tambah Data/ }));

        fireEvent.change(screen.getByLabelText('Cari agenda, ringkasan, atau tanggal'), { target: { value: 'zzz' } });
        expect(screen.getByText('Tidak ada pertemuan yang cocok')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Cari agenda, ringkasan, atau tanggal'), { target: { value: '' } });
        api.getKelas.mockImplementationOnce(() => ok([KELAS2]));
        api.getParenting.mockImplementationOnce(() => Promise.reject(new Error('x')));
        fireEvent.change(screen.getByLabelText('Tahun Ajaran'), { target: { value: 't0' } });
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat riwayat pertemuan'));
        expect(screen.getByText('Belum ada riwayat pertemuan')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Pilih Kelas'), { target: { value: '' } });
        fireEvent.submit(form);
        expect(toast.error).toHaveBeenLastCalledWith('Pilih kelas terlebih dahulu');
        await importExcel([{ Kelas: 'X', Agenda: 'A' }]);
        expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('Kelas "X" tidak ditemukan'), { duration: 6000 });
    });

    it('Parenting tanpa nama pengguna', async () => {
        api.getParenting.mockImplementation(() => new Promise(() => undefined));
        renderWithInertia(<WaliParentingIndex />);
        expect(await screen.findByText('Wali Kelas: Wali Kelas | XI TKJ 1')).toBeInTheDocument();
        expect(await screen.findByText('Memuat data...')).toBeInTheDocument();
    });

    it('Kebersihan: penilaian, foto, riwayat, dan impor', async () => {
        api.getKebersihan.mockImplementation(() =>
            ok([
                { id: 'b1', tanggal: '2026-12-14', penilaian: { Lantai: 'Bersih', Sampah: 'Jelek' }, catatan: 'Sudut belakang', foto_url: '/wali/api/kebersihan/b1/foto' },
                { id: 'b2', tanggal: '2026-12-07', penilaian: {} as Record<string, string>, catatan: null, foto_url: null },
            ]),
        );
        renderWithInertia(<WaliKebersihanIndex />);
        expect(await screen.findByText('Sudut belakang')).toBeInTheDocument();
        expect(screen.getByText('Kelas yang sedang dinilai:')).toHaveTextContent('XI TKJ 1');
        expect(screen.getByText('Lantai: Bersih')).toHaveClass('bg-blue-500');
        expect(screen.getByText('Sampah: Jelek')).toHaveClass('bg-gray-100');
        expect(screen.getByText('Tidak ada catatan umum')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Lihat foto 2026-12-14' }));
        expect(screen.getByAltText(/Foto Kebersihan — /)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: '✕ Tutup' }));

        fireEvent.click(screen.getByRole('button', { name: 'Simpan Penilaian' }));
        expect(toast.error).toHaveBeenCalledWith('Isi minimal satu aspek penilaian');
        fireEvent.click(within(screen.getByRole('group', { name: 'Lantai' })).getByRole('button', { name: 'Sangat Bersih' }));
        fireEvent.click(within(screen.getByRole('group', { name: 'Sampah' })).getByRole('button', { name: 'Kotor' }));
        expect(within(screen.getByRole('group', { name: 'Lantai' })).getByRole('button', { name: 'Sangat Bersih' })).toHaveAttribute('aria-pressed', 'true');
        fireEvent.change(screen.getByLabelText('Catatan Umum'), { target: { value: 'Perlu disapu' } });

        // Foto: bukan gambar, terlalu besar, sah, hapus, sah lagi
        const input = screen.getByLabelText(/Dokumentasi Foto/);
        fireEvent.change(input, { target: { files: [new File(['x'], 'a.pdf', { type: 'application/pdf' })] } });
        expect(toast.error).toHaveBeenCalledWith('Dokumentasi harus berupa file gambar');
        const besar = new File(['x'], 'besar.jpg', { type: 'image/jpeg' });
        Object.defineProperty(besar, 'size', { value: 21 * 1024 * 1024 });
        fireEvent.change(input, { target: { files: [besar] } });
        expect(toast.error).toHaveBeenCalledWith('Ukuran foto maksimal 20MB');
        fireEvent.change(input, { target: { files: [] } });
        const foto = new File(['img'], 'kelas.jpg', { type: 'image/jpeg' });
        fireEvent.change(input, { target: { files: [foto] } });
        expect(screen.getByText('kelas.jpg')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Hapus' }));
        expect(screen.queryByText('kelas.jpg')).not.toBeInTheDocument();
        fireEvent.change(input, { target: { files: [foto] } });

        fireEvent.change(screen.getByLabelText('Tanggal'), { target: { value: '' } });
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Penilaian' }));
        expect(toast.error).toHaveBeenCalledWith('Tanggal wajib diisi');
        fireEvent.change(screen.getByLabelText('Tanggal'), { target: { value: '2026-12-21' } });
        api.simpanKebersihan.mockImplementationOnce(() => Promise.reject(galat('Aspek Atap tidak dikenal')));
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Penilaian' }));
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Aspek Atap tidak dikenal'));
        api.simpanKebersihan.mockImplementationOnce(() => ok({ id: 'b3' }));
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Penilaian' }));
        expect(screen.getByRole('button', { name: 'Menyimpan...' })).toBeDisabled();
        await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Data kebersihan kelas berhasil disimpan'));
        expect(api.simpanKebersihan).toHaveBeenLastCalledWith({
            kelas_id: 'r1',
            tanggal: '2026-12-21',
            penilaian: { Lantai: 'Sangat Bersih', Sampah: 'Kotor' },
            catatan: 'Perlu disapu',
            foto,
        });
        expect(screen.getByLabelText('Catatan Umum')).toHaveValue('');
        fireEvent.click(screen.getByRole('button', { name: 'Reset' }));

        // Ekspor, impor, refresh, cari
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Export Excel/ }));
        expect(XLSX.utils.json_to_sheet).toHaveBeenLastCalledWith([
            expect.objectContaining({ Kelas: 'XI TKJ 1', Lantai: 'Bersih', Catatan: 'Sudut belakang' }),
            expect.objectContaining({ Catatan: '-' }),
        ]);
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Import Excel/ }));
        fireEvent.click(screen.getByRole('button', { name: /Unduh Template Excel/ }));
        expect(XLSX.writeFile).toHaveBeenLastCalledWith(expect.anything(), 'template-import-kebersihan.xlsx');
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        api.simpanKebersihan.mockImplementation(() => ok({ id: 'x' }));
        await importExcel([{ Sampah: 'Cukup' }, { Kelas: 'XI TKJ 1', Tanggal: '2026-08-01', Catatan: 'C', Lantai: 'Bersih' }, { Catatan: 'Tanpa nilai' }]);
        expect(api.simpanKebersihan).toHaveBeenCalledWith(expect.objectContaining({ tanggal: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), penilaian: { Sampah: 'Cukup' } }));
        expect(api.simpanKebersihan).toHaveBeenLastCalledWith({ kelas_id: 'r1', tanggal: '2026-08-01', penilaian: { Lantai: 'Bersih' }, catatan: 'C' });
        expect(toast.success).toHaveBeenCalledWith('Import selesai: 2 kebersihan ditambahkan, 1 gagal');
        await importExcel([]);
        await importExcel(new Error('rusak'));
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Tambah Data/ }));

        api.getKebersihan.mockImplementationOnce(() => Promise.reject(new Error('x')));
        fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal mengambil riwayat kebersihan kelas'));
        expect(screen.getByText('Belum ada riwayat penilaian')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
        await screen.findByText('Sudut belakang');
        fireEvent.change(screen.getByLabelText('Cari catatan, tanggal, atau penilaian'), { target: { value: 'zzz' } });
        expect(screen.getByText('Tidak ada riwayat yang cocok')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Kelas'), { target: { value: '' } });
        expect(screen.getByText('Pilih kelas terlebih dahulu')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Penilaian' }));
        expect(toast.error).toHaveBeenLastCalledWith('Pilih kelas terlebih dahulu');
        await importExcel([{ Kelas: 'X', Lantai: 'Bersih' }]);
        expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('Kelas "X" tidak ditemukan'), { duration: 6000 });
    });
});

describe('API Wali Kelas', () => {
    it('memanggil endpoint /wali/api', async () => {
        const { waliApi: asli } = await vi.importActual<typeof import('./api')>('./api');
        const get = vi.spyOn(axios, 'get').mockResolvedValue({ data: { success: true, message: 'OK', data: [] } });
        const post = vi.spyOn(axios, 'post').mockResolvedValue({ data: { success: true, message: 'OK', data: { id: 'x' } } });

        await asli.getKelas({ tahun_ajaran_id: 't1' });
        await asli.getMapelKelas('r1');
        await asli.getSiswa('r1');
        await asli.getPresensi({ kelas_id: 'r1', tanggal: '2026-12-14' });
        await asli.getRekapPresensi({ kelas_id: 'r1' });
        await asli.getRekapMapel({ kelas_id: 'r1', pengampu_id: 'p1' });
        await asli.getRekapNilai({ kelas_id: 'r1' });
        await asli.getRefleksi('r1');
        await asli.getParenting('r1');
        await asli.getKebersihan('r1');
        expect(get.mock.calls.map((c) => c[0])).toEqual([
            '/wali/api/kelas',
            '/wali/api/kelas/r1/mapel',
            '/wali/api/presensi/siswa',
            '/wali/api/presensi',
            '/wali/api/presensi/rekap',
            '/wali/api/presensi/rekap-mapel',
            '/wali/api/rekap-nilai',
            '/wali/api/refleksi',
            '/wali/api/parenting',
            '/wali/api/kebersihan',
        ]);

        await asli.simpanPresensi({ kelas_id: 'r1', tanggal: '2026-12-14', data_absensi: [] });
        await asli.simpanRefleksi({ kelas_id: 'r1', tanggal: '2026-12-14', capaian: 'a', tantangan: '', rencana: '' });
        await asli.simpanParenting({ kelas_id: 'r1', tanggal: '2026-12-14', kehadiran_ortu: '0', agenda: 'A', ringkasan: '', foto: null });
        let fd = post.mock.calls[2]![1] as FormData;
        expect(fd.get('agenda')).toBe('A');
        expect(fd.has('foto')).toBe(false);
        await asli.simpanKebersihan({ kelas_id: 'r1', tanggal: '2026-12-14', penilaian: { Lantai: 'Bersih' }, catatan: '', foto: new File(['x'], 'f.jpg') });
        fd = post.mock.calls[3]![1] as FormData;
        expect(fd.get('penilaian')).toBe('{"Lantai":"Bersih"}');
        expect((fd.get('foto') as File).name).toBe('f.jpg');
        expect(post.mock.calls.map((c) => c[0])).toEqual(['/wali/api/presensi', '/wali/api/refleksi', '/wali/api/parenting', '/wali/api/kebersihan']);
    });
});
