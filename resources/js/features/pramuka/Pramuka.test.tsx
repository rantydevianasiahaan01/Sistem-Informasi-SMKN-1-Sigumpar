import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import axios from 'axios';
import toast from 'react-hot-toast';
import * as XLSX from 'xlsx';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getDaftarTahunAjaran } from '@/features/bersama/api';
import { readExcelFile } from '@/features/bersama/importExcel';
import PramukaAbsensiIndex from '@/pages/Pramuka/Absensi/Index';
import PramukaLaporanIndex from '@/pages/Pramuka/Laporan/Index';
import PramukaSilabusIndex from '@/pages/Pramuka/Silabus/Index';
import { renderWithInertia } from '@/test/render-with-inertia';

import { pramukaApi } from './api';

vi.mock('./api', async (asli) => ({
    ...(await asli<typeof import('./api')>()),
    pramukaApi: Object.fromEntries(
        ['getKelas', 'getSiswa', 'getAbsensi', 'getRekap', 'simpanAbsensi', 'getSilabus', 'simpanSilabus', 'hapusSilabus', 'getLaporan', 'simpanLaporan', 'hapusLaporan'].map(
            (n) => [n, vi.fn()],
        ),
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

const api = vi.mocked(pramukaApi);
const taApi = vi.mocked(getDaftarTahunAjaran);
const bacaExcel = vi.mocked(readExcelFile);
const ok = <T,>(data: T) => Promise.resolve({ success: true, message: 'OK', data });
const galat = (message: string) =>
    Object.assign(new axios.AxiosError('x'), { response: { data: { message }, status: 400, statusText: '', headers: {}, config: {} } });

const KELAS = [
    { id: 'r1', nama_kelas: 'X TKJ 1', tingkat: 'X' },
    { id: 'r2', nama_kelas: 'X TKJ 2', tingkat: 'X' },
];
const SISWA = [
    { id: 's1', nisn: '001', nama_lengkap: 'Andreas' },
    { id: 's2', nisn: null, nama_lengkap: 'Bunga' },
];
const RIWAYAT = [
    {
        id: 'a1',
        kegiatan_id: 'k1',
        tanggal: '2026-12-14',
        deskripsi: 'Baris-berbaris',
        kelas_id: 'r1',
        nama_kelas: 'X TKJ 1',
        siswa_id: 's1',
        nisn: '001',
        nama_lengkap: 'Andreas',
        status: 'hadir',
        keterangan: null,
    },
    {
        id: 'a2',
        kegiatan_id: 'k1',
        tanggal: '2026-12-14',
        deskripsi: null,
        kelas_id: 'r1',
        nama_kelas: 'X TKJ 1',
        siswa_id: 's2',
        nisn: null,
        nama_lengkap: 'Bunga',
        status: 'libur',
        keterangan: 'Demam',
    },
];
const rekap = (s: (typeof SISWA)[number], hadir: number, total: number) => ({
    ...s,
    hadir,
    izin: 0,
    sakit: 0,
    alpa: total - hadir,
    total,
    persen_hadir: total ? Math.round((hadir / total) * 100) : 0,
});

async function importExcel(baris: Record<string, unknown>[] | Error) {
    if (baris instanceof Error) bacaExcel.mockRejectedValueOnce(baris);
    else bacaExcel.mockResolvedValueOnce(baris);
    fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Import Excel/ }));
    fireEvent.change(screen.getByLabelText('File Excel'), { target: { files: [new File(['x'], 'd.xlsx')] } });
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
    api.getKelas.mockImplementation(() => ok(KELAS));
    api.getSiswa.mockImplementation(() => ok(SISWA));
    vi.spyOn(toast, 'error');
    vi.spyOn(toast, 'success');
    Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => vi.restoreAllMocks());

describe('Pramuka — Absensi', () => {
    it('mengisi, menyimpan, lalu riwayat dan rekap terisi otomatis', async () => {
        renderWithInertia(<PramukaAbsensiIndex />);
        await screen.findAllByRole('option', { name: 'X TKJ 2' });
        expect(api.getKelas).toHaveBeenCalledWith({ tahun_ajaran_id: 't1' });
        expect(screen.getByText('Pilih kelas terlebih dahulu.')).toBeInTheDocument();

        fireEvent.change(screen.getByLabelText('Kelas absensi'), { target: { value: 'r1' } });
        expect(screen.getByText('Memuat daftar siswa...')).toBeInTheDocument();
        expect(await screen.findByText('Andreas')).toBeInTheDocument();
        expect(screen.getByTestId('ringkasan-belum')).toHaveTextContent('2');
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Export Excel/ }));
        expect(XLSX.utils.json_to_sheet).toHaveBeenLastCalledWith([expect.objectContaining({ Status: '-' }), expect.objectContaining({ Status: '-' })]);
        expect(screen.getByText('X TKJ 1 • ', { exact: false })).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Simpan Absensi' }));
        expect(toast.error).toHaveBeenCalledWith('Semua siswa harus diberi status absensi terlebih dahulu');
        fireEvent.click(within(screen.getByRole('group', { name: 'Status Andreas' })).getByRole('button', { name: 'hadir' }));
        fireEvent.click(within(screen.getByRole('group', { name: 'Status Bunga' })).getByRole('button', { name: 'sakit' }));
        fireEvent.change(screen.getByLabelText('Keterangan Bunga'), { target: { value: 'Demam' } });
        expect(screen.getByTestId('ringkasan-hadir')).toHaveTextContent('1');
        fireEvent.change(screen.getByLabelText('Deskripsi Kegiatan'), { target: { value: 'Baris-berbaris' } });
        fireEvent.change(screen.getByLabelText('Tanggal absensi'), { target: { value: '2026-12-14' } });

        // Ekspor tab Absensi, cari siswa
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Export Excel/ }));
        expect(XLSX.utils.json_to_sheet).toHaveBeenLastCalledWith([
            { No: 1, 'Nama Siswa': 'Andreas', NISN: '001', Status: 'hadir', Keterangan: '-', Tanggal: '2026-12-14' },
            { No: 2, 'Nama Siswa': 'Bunga', NISN: '-', Status: 'sakit', Keterangan: 'Demam', Tanggal: '2026-12-14' },
        ]);
        expect(toast.success).toHaveBeenCalledWith('Absensi berhasil diexport ke Excel');
        fireEvent.change(screen.getByLabelText('Cari nama siswa atau NISN'), { target: { value: 'zzz' } });
        expect(screen.getByText('Tidak ada siswa yang cocok')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Cari nama siswa atau NISN'), { target: { value: '' } });

        api.simpanAbsensi.mockImplementationOnce(() => Promise.reject(galat('Semua siswa harus diberi status absensi (hadir, izin, sakit, alpa)')));
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Absensi' }));
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Semua siswa harus diberi status absensi (hadir, izin, sakit, alpa)'));

        api.simpanAbsensi.mockImplementationOnce(() => ok({ jumlah: 2 }));
        api.getAbsensi.mockImplementationOnce(() => ok(RIWAYAT));
        api.getRekap.mockImplementationOnce(() => ok([rekap(SISWA[0]!, 1, 1), rekap(SISWA[1]!, 0, 1)]));
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Absensi' }));
        expect(screen.getByRole('button', { name: 'Menyimpan...' })).toBeDisabled();
        await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Absensi pramuka berhasil disimpan'));
        expect(api.simpanAbsensi).toHaveBeenLastCalledWith({
            kelas_id: 'r1',
            tanggal: '2026-12-14',
            deskripsi: 'Baris-berbaris',
            data_absensi: [
                { siswa_id: 's1', status: 'hadir', keterangan: '' },
                { siswa_id: 's2', status: 'sakit', keterangan: 'Demam' },
            ],
        });
        expect(api.getAbsensi).toHaveBeenLastCalledWith({ kelas_id: 'r1', tanggal: '2026-12-14', tahun_ajaran_id: 't1' });
        expect(api.getRekap).toHaveBeenLastCalledWith({ kelas_id: 'r1', tanggal_mulai: '2026-12-14', tanggal_akhir: '2026-12-14' });
        await waitFor(() => expect(screen.getByLabelText('Deskripsi Kegiatan')).toHaveValue(''));

        // Riwayat sudah terisi
        fireEvent.click(screen.getByRole('button', { name: 'Riwayat' }));
        expect(screen.getByText('Baris-berbaris')).toBeInTheDocument();
        expect(screen.getByText('Libur')).toHaveClass('bg-gray-100');
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Export Excel/ }));
        expect(XLSX.utils.json_to_sheet).toHaveBeenLastCalledWith([
            expect.objectContaining({ 'Nama Siswa': 'Andreas', Kelas: 'X TKJ 1', Status: 'Hadir', Keterangan: '-' }),
            expect.objectContaining({ Keterangan: 'Demam' }),
        ]);
        expect(toast.success).toHaveBeenCalledWith('Riwayat berhasil diexport ke Excel');
        fireEvent.change(screen.getByLabelText('Cari nama, tanggal, status, atau keterangan'), { target: { value: 'zzz' } });
        expect(screen.getByText('Tidak ada riwayat yang cocok')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Cari nama, tanggal, status, atau keterangan'), { target: { value: '' } });

        // Rekap sudah terisi
        fireEvent.click(screen.getByRole('button', { name: 'Rekap' }));
        expect(screen.getByText('100%')).toHaveClass('bg-green-100');
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Export Excel/ }));
        expect(XLSX.utils.aoa_to_sheet).toHaveBeenLastCalledWith([['Rekap Absensi Pramuka'], ['Kelas: X TKJ 1'], ['Periode: 2026-12-14 s/d 2026-12-14'], []]);
        expect(toast.success).toHaveBeenCalledWith('Rekap berhasil diexport ke Excel');

        // Menu: tambah kembali ke tab Absensi; impor tidak tersedia
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Input Absensi/ }));
        expect(screen.getByLabelText('Kelas absensi')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Import Excel/ }));
        expect(toast.error).toHaveBeenCalledWith('Import Excel tidak tersedia. Absensi pramuka diisi secara interaktif per kelas.');
    });

    it('riwayat dan rekap manual, galat, dan kelas kosong', async () => {
        renderWithInertia(<PramukaAbsensiIndex />);
        await screen.findAllByRole('option', { name: 'X TKJ 2' });

        // Riwayat semua kelas pada tahun ajaran
        fireEvent.click(screen.getByRole('button', { name: 'Riwayat' }));
        expect(screen.getByText('Pilih filter dan klik Tampilkan.')).toBeInTheDocument();
        api.getAbsensi.mockImplementationOnce(() => Promise.reject(new Error('x')));
        fireEvent.click(screen.getByRole('button', { name: 'Tampilkan' }));
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat riwayat absensi'));
        expect(api.getAbsensi).toHaveBeenLastCalledWith({ kelas_id: undefined, tanggal: undefined, tahun_ajaran_id: 't1' });
        api.getAbsensi.mockImplementationOnce(() => ok(RIWAYAT));
        fireEvent.change(screen.getByLabelText('Kelas riwayat'), { target: { value: 'r1' } });
        fireEvent.change(screen.getByLabelText('Tanggal riwayat'), { target: { value: '2026-12-14' } });
        fireEvent.click(screen.getByRole('button', { name: 'Tampilkan' }));
        expect(screen.getByRole('button', { name: 'Memuat...' })).toBeDisabled();
        expect(await screen.findByText('Baris-berbaris')).toBeInTheDocument();

        // Rekap
        fireEvent.click(screen.getByRole('button', { name: 'Rekap' }));
        expect(screen.getByText('Pilih kelas dan klik Tampilkan.')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Tampilkan' }));
        expect(toast.error).toHaveBeenCalledWith('Pilih kelas terlebih dahulu');
        fireEvent.change(screen.getByLabelText('Kelas rekap'), { target: { value: 'r2' } });
        api.getRekap.mockImplementationOnce(() => Promise.reject(new Error('x')));
        fireEvent.click(screen.getByRole('button', { name: 'Tampilkan' }));
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat rekap absensi'));
        fireEvent.change(screen.getByLabelText('Tanggal mulai rekap'), { target: { value: '2026-12-01' } });
        fireEvent.change(screen.getByLabelText('Tanggal akhir rekap'), { target: { value: '2026-12-31' } });
        api.getRekap.mockImplementationOnce(() => ok([rekap(SISWA[0]!, 1, 2)]));
        fireEvent.click(screen.getByRole('button', { name: 'Tampilkan' }));
        expect(screen.getByRole('button', { name: 'Memuat...' })).toBeDisabled();
        expect(await screen.findByText('50%')).toHaveClass('bg-red-100');
        fireEvent.change(screen.getByLabelText('Cari nama siswa atau NISN'), { target: { value: 'zzz' } });
        expect(screen.getByText('Tidak ada data yang cocok')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Cari nama siswa atau NISN'), { target: { value: '' } });
        fireEvent.change(screen.getByLabelText('Kelas rekap'), { target: { value: '' } });
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Export Excel/ }));
        expect(XLSX.utils.aoa_to_sheet).toHaveBeenLastCalledWith([['Rekap Absensi Pramuka'], ['Kelas: -'], ['Periode: 2026-12-01 s/d 2026-12-31'], []]);
        fireEvent.change(screen.getByLabelText('Tanggal mulai rekap'), { target: { value: '' } });
        fireEvent.change(screen.getByLabelText('Tanggal akhir rekap'), { target: { value: '' } });
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Export Excel/ }));
        expect(XLSX.utils.aoa_to_sheet).toHaveBeenLastCalledWith([['Rekap Absensi Pramuka'], ['Kelas: -'], ['Periode: - s/d -'], []]);

        // Kelas tanpa siswa, galat siswa, permintaan lama diabaikan
        fireEvent.click(screen.getByRole('button', { name: 'Absensi' }));
        api.getSiswa.mockImplementationOnce(() => ok([]));
        fireEvent.change(screen.getByLabelText('Kelas absensi'), { target: { value: 'r2' } });
        expect(await screen.findByText('Tidak ada siswa di kelas ini.')).toBeInTheDocument();
        api.getSiswa.mockImplementationOnce(() => Promise.reject(new Error('x')));
        fireEvent.change(screen.getByLabelText('Kelas absensi'), { target: { value: 'r1' } });
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat data siswa'));

        let lepas!: (v: Awaited<ReturnType<typeof api.getSiswa>>) => void;
        api.getSiswa.mockImplementationOnce(() => new Promise((r) => (lepas = r)));
        fireEvent.change(screen.getByLabelText('Kelas absensi'), { target: { value: 'r2' } });
        fireEvent.change(screen.getByLabelText('Kelas absensi'), { target: { value: 'r1' } });
        await screen.findByText('Andreas');
        await act(async () => lepas({ success: true, message: 'OK', data: [] }));
        expect(screen.getByText('Andreas')).toBeInTheDocument();
        let tolak!: (e: unknown) => void;
        api.getSiswa.mockImplementationOnce(() => new Promise((_, r) => (tolak = r)));
        fireEvent.change(screen.getByLabelText('Kelas absensi'), { target: { value: 'r2' } });
        fireEvent.change(screen.getByLabelText('Kelas absensi'), { target: { value: 'r1' } });
        await screen.findByText('Andreas');
        const n = vi.mocked(toast.error).mock.calls.length;
        await act(async () => tolak(new Error('lama')));
        expect(vi.mocked(toast.error).mock.calls.length).toBe(n);

        // Ganti tahun ajaran: kelas dimuat ulang; gagal memuat kelas
        api.getKelas.mockImplementationOnce(() => Promise.reject(new Error('x')));
        fireEvent.change(screen.getByLabelText('Tahun Ajaran'), { target: { value: 't0' } });
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat daftar kelas'));
        expect(screen.getByLabelText('Kelas absensi')).toHaveValue('');
    });

    it('tahun ajaran gagal dimuat: kelas tahun aktif dan riwayat tanpa tahun', async () => {
        taApi.mockImplementationOnce(() => Promise.reject(new Error('x')));
        renderWithInertia(<PramukaAbsensiIndex />);
        await waitFor(() => expect(api.getKelas).toHaveBeenCalledWith({}));
        fireEvent.click(screen.getByRole('button', { name: 'Riwayat' }));
        api.getAbsensi.mockImplementationOnce(() => ok([]));
        fireEvent.click(screen.getByRole('button', { name: 'Tampilkan' }));
        await waitFor(() => expect(api.getAbsensi).toHaveBeenCalledWith({ kelas_id: undefined, tanggal: undefined, tahun_ajaran_id: undefined }));
    });
});

describe('Pramuka — Silabus dan Laporan', () => {
    it('Silabus: simpan, daftar, filter, hapus, ekspor, dan impor', async () => {
        api.getSilabus.mockImplementation(() =>
            ok([
                { id: 'sb1', kelas_id: 'r1', nama_kelas: 'X TKJ 1', judul_kegiatan: 'Silabus Semester 1', tanggal: '2026-08-01', file_nama: 'silabus.pdf', file_mime: 'application/pdf', ada_file: true },
                { id: 'sb2', kelas_id: 'r2', nama_kelas: 'X TKJ 2', judul_kegiatan: 'Tanpa Berkas', tanggal: '2026-08-02', file_nama: null, file_mime: null, ada_file: false },
            ]),
        );
        renderWithInertia(<PramukaSilabusIndex />);
        expect(screen.getByText('Memuat data...')).toBeInTheDocument();
        expect(await screen.findByText('Silabus Semester 1')).toBeInTheDocument();
        expect(api.getSilabus).toHaveBeenCalledWith({ tahun_ajaran_id: 't1' });
        expect(screen.getByText('2 FILE')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Lihat Silabus Semester 1' })).toHaveAttribute('href', '/pramuka/api/silabus/sb1/berkas');
        expect(screen.getByRole('link', { name: 'Download Silabus Semester 1' })).toHaveAttribute('href', '/pramuka/api/silabus/sb1/berkas?unduh=1');
        expect(screen.queryByRole('link', { name: 'Lihat Tanpa Berkas' })).not.toBeInTheDocument();

        const form = screen.getByRole('form', { name: 'Form silabus' });
        fireEvent.submit(form);
        expect(toast.error).toHaveBeenCalledWith('Pilih kelas terlebih dahulu');
        fireEvent.change(within(form).getByLabelText('Kelas'), { target: { value: 'r1' } });
        fireEvent.submit(form);
        expect(toast.error).toHaveBeenCalledWith('Judul kegiatan wajib diisi');
        fireEvent.change(within(form).getByLabelText('Judul Kegiatan'), { target: { value: ' Silabus Semester 2 ' } });
        fireEvent.change(within(form).getByLabelText('Tanggal'), { target: { value: '2027-01-05' } });
        const berkas = new File(['%PDF'], 's2.pdf', { type: 'application/pdf' });
        fireEvent.change(within(form).getByLabelText('File (Opsional)'), { target: { files: [] } });
        fireEvent.change(within(form).getByLabelText('File (Opsional)'), { target: { files: [berkas] } });
        api.simpanSilabus.mockImplementationOnce(() => Promise.reject(galat('File harus PDF, DOC, DOCX, JPG, atau PNG maksimal 20 MB')));
        fireEvent.submit(form);
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('File harus PDF, DOC, DOCX, JPG, atau PNG maksimal 20 MB'));
        api.simpanSilabus.mockImplementationOnce(() => ok({ id: 'sb3' }));
        fireEvent.submit(form);
        expect(within(form).getByRole('button', { name: 'Menyimpan...' })).toBeDisabled();
        await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Silabus berhasil disimpan!'));
        expect(api.simpanSilabus).toHaveBeenLastCalledWith({ kelas_id: 'r1', judul_kegiatan: 'Silabus Semester 2', tanggal: '2027-01-05', file: berkas });
        expect(within(form).getByLabelText('Judul Kegiatan')).toHaveValue('');

        // Filter kelas, cari
        fireEvent.change(screen.getByLabelText('Saring kelas'), { target: { value: 'r2' } });
        expect(screen.getByText('1 FILE')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Saring kelas'), { target: { value: '' } });
        fireEvent.change(screen.getByLabelText('Cari judul, kelas, atau nama file'), { target: { value: 'zzz' } });
        expect(screen.getByText('Tidak ada silabus yang cocok')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Cari judul, kelas, atau nama file'), { target: { value: '' } });

        // Ekspor
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Export Excel/ }));
        expect(XLSX.utils.json_to_sheet).toHaveBeenLastCalledWith([
            { No: 1, Kelas: 'X TKJ 1', 'Judul Kegiatan': 'Silabus Semester 1', Tanggal: '2026-08-01', File: 'silabus.pdf' },
            { No: 2, Kelas: 'X TKJ 2', 'Judul Kegiatan': 'Tanpa Berkas', Tanggal: '2026-08-02', File: '-' },
        ]);
        expect(XLSX.writeFile).toHaveBeenLastCalledWith(expect.anything(), 'silabus-kegiatan-pramuka.xlsx');

        // Hapus: batal, gagal, berhasil
        const konfirmasi = vi.spyOn(window, 'confirm').mockReturnValueOnce(false);
        fireEvent.click(screen.getByRole('button', { name: 'Hapus Tanpa Berkas' }));
        expect(konfirmasi).toHaveBeenCalledWith('Hapus silabus ini?');
        expect(api.hapusSilabus).not.toHaveBeenCalled();
        konfirmasi.mockReturnValue(true);
        api.hapusSilabus.mockImplementationOnce(() => Promise.reject(galat('Silabus tidak ditemukan')));
        fireEvent.click(screen.getByRole('button', { name: 'Hapus Tanpa Berkas' }));
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Silabus tidak ditemukan'));
        api.hapusSilabus.mockImplementationOnce(() => ok(null));
        fireEvent.click(screen.getByRole('button', { name: 'Hapus Tanpa Berkas' }));
        await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Silabus berhasil dihapus'));
        expect(api.hapusSilabus).toHaveBeenLastCalledWith('sb2');

        // Impor metadata
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Import Excel/ }));
        expect(screen.getByRole('dialog', { name: 'Import Excel Silabus' })).toHaveTextContent('Kelas, Judul Kegiatan, Tanggal');
        fireEvent.click(screen.getByRole('button', { name: /Unduh Template Excel/ }));
        expect(XLSX.writeFile).toHaveBeenLastCalledWith(expect.anything(), 'template-import-silabus.xlsx');
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        api.simpanSilabus.mockImplementation(() => ok({ id: 'x' }));
        await importExcel([{ Kelas: 'x tkj 2', 'Judul Kegiatan': 'Impor 1', Tanggal: '2026-09-01' }, { Kelas: 'X TKJ 9', 'Judul Kegiatan': 'A' }, { Kelas: 'X TKJ 1' }]);
        expect(api.simpanSilabus).toHaveBeenCalledWith({ kelas_id: 'r2', judul_kegiatan: 'Impor 1', tanggal: '2026-09-01', file: null });
        expect(toast.success).toHaveBeenCalledWith('Import selesai: 1 silabus ditambahkan, 2 gagal');
        expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('Kelas "X TKJ 9" tidak ditemukan'), { duration: 6000 });
        const muatSebelum = api.getSilabus.mock.calls.length;
        await importExcel([{ Kelas: 'X TKJ 9', 'Judul Kegiatan': 'A' }]);
        expect(api.getSilabus.mock.calls.length).toBe(muatSebelum);
        await importExcel([]);
        expect(toast.error).toHaveBeenCalledWith('File Excel kosong atau tidak berisi data');
        await importExcel(new Error('rusak'));
        expect(toast.error).toHaveBeenCalledWith('Gagal membaca file Excel');
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Tambah Silabus/ }));
        expect(Element.prototype.scrollIntoView).toHaveBeenCalled();

        // Tahun ajaran lain: gagal memuat data dan kelas
        api.getSilabus.mockImplementationOnce(() => Promise.reject(new Error('x')));
        api.getKelas.mockImplementationOnce(() => Promise.reject(new Error('x')));
        fireEvent.change(screen.getByLabelText('Tahun Ajaran'), { target: { value: 't0' } });
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat data silabus'));
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat data kelas'));
    });

    it('Laporan: deskripsi, tanpa kelas, dan impor', async () => {
        api.getLaporan.mockImplementation(() =>
            ok([
                { id: 'l1', judul: 'Kemah Bakti', deskripsi: 'Dua hari', tanggal: '2026-12-14', file_nama: 'kemah.jpg', file_mime: 'image/jpeg', ada_file: true },
                { id: 'l2', judul: 'Rapat Pembina', deskripsi: null, tanggal: '2026-12-01', file_nama: null, file_mime: null, ada_file: false },
            ]),
        );
        renderWithInertia(<PramukaLaporanIndex />);
        expect(await screen.findByText('Kemah Bakti')).toBeInTheDocument();
        expect(api.getKelas).not.toHaveBeenCalled();
        expect(screen.queryByLabelText('Saring kelas')).not.toBeInTheDocument();
        expect(screen.getByText('—', { selector: 'td' })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Lihat Kemah Bakti' })).toHaveAttribute('href', '/pramuka/api/laporan/l1/berkas');

        const form = screen.getByRole('form', { name: 'Form laporan' });
        fireEvent.submit(form);
        expect(toast.error).toHaveBeenCalledWith('Judul laporan wajib diisi');
        fireEvent.change(within(form).getByLabelText('Judul Laporan'), { target: { value: 'Pelantikan' } });
        fireEvent.change(within(form).getByLabelText('Deskripsi'), { target: { value: 'Pelantikan penegak' } });
        api.simpanLaporan.mockImplementationOnce(() => ok({ id: 'l3' }));
        fireEvent.submit(form);
        await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Laporan berhasil disimpan!'));
        expect(api.simpanLaporan).toHaveBeenLastCalledWith({ judul: 'Pelantikan', deskripsi: 'Pelantikan penegak', tanggal: expect.any(String), file: null });

        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Export Excel/ }));
        expect(XLSX.utils.json_to_sheet).toHaveBeenLastCalledWith([
            { No: 1, Judul: 'Kemah Bakti', Deskripsi: 'Dua hari', Tanggal: '2026-12-14', File: 'kemah.jpg' },
            { No: 2, Judul: 'Rapat Pembina', Deskripsi: '-', Tanggal: '2026-12-01', File: '-' },
        ]);
        fireEvent.change(screen.getByLabelText('Cari judul, deskripsi, atau nama file'), { target: { value: 'dua hari' } });
        expect(screen.getByText('1 FILE')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Cari judul, deskripsi, atau nama file'), { target: { value: '' } });

        api.simpanLaporan.mockImplementation(() => ok({ id: 'x' }));
        await importExcel([{ Judul: 'Impor', Deskripsi: 'D' }, { Deskripsi: 'tanpa judul' }]);
        expect(api.simpanLaporan).toHaveBeenCalledWith({ judul: 'Impor', deskripsi: 'D', tanggal: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), file: null });
        expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('Judul laporan wajib diisi'), { duration: 6000 });
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Import Excel/ }));
        fireEvent.click(screen.getByRole('button', { name: /Unduh Template Excel/ }));
        expect(XLSX.writeFile).toHaveBeenLastCalledWith(expect.anything(), 'template-import-laporan.xlsx');
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));

        vi.spyOn(window, 'confirm').mockReturnValue(true);
        api.hapusLaporan.mockImplementationOnce(() => ok(null));
        fireEvent.click(screen.getByRole('button', { name: 'Hapus Kemah Bakti' }));
        await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Laporan berhasil dihapus'));

        api.getLaporan.mockImplementationOnce(() => ok([]));
        fireEvent.change(screen.getByLabelText('Tahun Ajaran'), { target: { value: 't0' } });
        expect(await screen.findByText('Belum ada laporan')).toBeInTheDocument();
        expect(api.getLaporan).toHaveBeenLastCalledWith({ tahun_ajaran_id: 't0' });
    });

    it('tahun ajaran gagal dimuat: data tahun aktif', async () => {
        taApi.mockImplementationOnce(() => Promise.reject(new Error('x')));
        api.getSilabus.mockImplementation(() => ok([]));
        renderWithInertia(<PramukaSilabusIndex />);
        await waitFor(() => expect(api.getSilabus).toHaveBeenCalledWith({}));
        expect(api.getKelas).toHaveBeenCalledWith({});
        taApi.mockImplementationOnce(() => Promise.reject(new Error('x')));
        api.getLaporan.mockImplementation(() => ok([]));
        renderWithInertia(<PramukaLaporanIndex />);
        await waitFor(() => expect(api.getLaporan).toHaveBeenCalledWith({}));
    });
});

describe('API Pramuka', () => {
    it('memanggil endpoint /pramuka/api', async () => {
        const { pramukaApi: asli, urlBerkasPramuka } = await vi.importActual<typeof import('./api')>('./api');
        const get = vi.spyOn(axios, 'get').mockResolvedValue({ data: { success: true, message: 'OK', data: [] } });
        const post = vi.spyOn(axios, 'post').mockResolvedValue({ data: { success: true, message: 'OK', data: { id: 'x' } } });
        const del = vi.spyOn(axios, 'delete').mockResolvedValue({ data: { success: true, message: 'OK', data: null } });

        await asli.getKelas();
        await asli.getSiswa('r1');
        await asli.getAbsensi({ kelas_id: 'r1' });
        await asli.getRekap({ kelas_id: 'r1' });
        await asli.getSilabus({ tahun_ajaran_id: 't1' });
        await asli.getLaporan();
        expect(get.mock.calls.map((c) => c[0])).toEqual([
            '/pramuka/api/kelas',
            '/pramuka/api/siswa',
            '/pramuka/api/absensi',
            '/pramuka/api/absensi/rekap',
            '/pramuka/api/silabus',
            '/pramuka/api/laporan',
        ]);
        await asli.simpanAbsensi({ kelas_id: 'r1', tanggal: '2026-12-14', deskripsi: '', data_absensi: [] });
        await asli.simpanSilabus({ kelas_id: 'r1', judul_kegiatan: 'A', tanggal: '2026-12-14', file: new File(['x'], 'a.pdf') });
        expect((post.mock.calls[1]![1] as FormData).get('judul_kegiatan')).toBe('A');
        await asli.simpanLaporan({ judul: 'B', deskripsi: '', tanggal: '2026-12-14', file: null });
        expect((post.mock.calls[2]![1] as FormData).has('file')).toBe(false);
        expect(post.mock.calls.map((c) => c[0])).toEqual(['/pramuka/api/absensi', '/pramuka/api/silabus', '/pramuka/api/laporan']);
        await asli.hapusSilabus('s1');
        await asli.hapusLaporan('l1');
        expect(del.mock.calls.map((c) => c[0])).toEqual(['/pramuka/api/silabus/s1', '/pramuka/api/laporan/l1']);
        expect(urlBerkasPramuka('laporan', 'l1', true)).toBe('/pramuka/api/laporan/l1/berkas?unduh=1');
    });
});
