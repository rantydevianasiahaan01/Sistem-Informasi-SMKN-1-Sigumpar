import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import toast from 'react-hot-toast';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getDaftarTahunAjaran } from '@/features/bersama/api';
import { unduhExcel } from '@/features/bersama/excel';
import { downloadExcelTemplate, readExcelFile } from '@/features/bersama/importExcel';
import { tuApi } from '@/features/tu/api';
import KelasIndex from '@/pages/Academic/Kelas/Index';
import SiswaIndex from '@/pages/Academic/Siswa/Index';
import TahunAjaranIndex from '@/pages/Academic/TahunAjaran/Index';
import { renderWithInertia } from '@/test/render-with-inertia';
import { DAFTAR_TA, galat, KELAS, ok, SISWA, TAHUN, tunda, WALI } from '@/test/tu-data';

vi.mock('@/features/tu/api', async (asli) => ({
    ...(await asli<typeof import('@/features/tu/api')>()),
    tuApi: Object.fromEntries(
        [
            'daftarTahunAjaran', 'buatTahunAjaran', 'ubahTahunAjaran', 'aktifkanTahunAjaran', 'hapusTahunAjaran',
            'daftarKelas', 'opsiGuru', 'buatKelas', 'ubahKelas', 'hapusKelas',
            'daftarSiswa', 'buatSiswa', 'ubahSiswa', 'pindahKelas', 'hapusSiswa',
        ].map((n) => [n, vi.fn()]),
    ),
}));
vi.mock('@/features/bersama/api', () => ({ getDaftarTahunAjaran: vi.fn() }));
vi.mock('@/features/bersama/excel', () => ({ unduhExcel: vi.fn() }));
vi.mock('@/features/bersama/importExcel', async (asli) => ({
    ...(await asli<typeof import('@/features/bersama/importExcel')>()),
    readExcelFile: vi.fn(),
    downloadExcelTemplate: vi.fn(),
}));

const api = vi.mocked(tuApi);
const taApi = vi.mocked(getDaftarTahunAjaran);
const bacaExcel = vi.mocked(readExcelFile);
const ekspor = vi.mocked(unduhExcel);
const template = vi.mocked(downloadExcelTemplate);
const tunggu = () => act(async () => undefined);

async function tampilkan(el: React.ReactNode) {
    renderWithInertia(el);
    await tunggu();
}

function aksi(nama: string | RegExp) {
    fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
    fireEvent.click(screen.getByRole('menuitem', { name: nama }));
}

function menuBaris(label: string, item: string) {
    fireEvent.click(screen.getByRole('button', { name: `Aksi ${label}` }));
    fireEvent.click(screen.getByRole('menuitem', { name: item }));
}

async function menuBarisTunggu(label: string, item: string) {
    fireEvent.click(screen.getByRole('button', { name: `Aksi ${label}` }));
    await act(async () => {
        fireEvent.click(screen.getByRole('menuitem', { name: item }));
    });
}

async function klik(nama: string | RegExp) {
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: nama }));
    });
}

async function importExcel(baris: Record<string, unknown>[]) {
    bacaExcel.mockResolvedValueOnce(baris);
    aksi(/Import Excel/);
    fireEvent.change(screen.getByLabelText('File Excel'), { target: { files: [new File(['x'], 'd.xlsx')] } });
    await klik('Import');
}

const ubah = (label: RegExp | string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

async function hapusDenganKonfirmasi(teks: string) {
    expect(screen.getByRole('button', { name: 'Tetap Hapus' })).toBeDisabled();
    fireEvent.change(screen.getByPlaceholderText(teks), { target: { value: teks } });
    await klik('Tetap Hapus');
}

beforeEach(() => {
    Object.values(api).forEach((f) => f.mockReset());
    taApi.mockReset().mockImplementation(() => ok(DAFTAR_TA));
    bacaExcel.mockReset();
    ekspor.mockReset();
    template.mockReset();
    vi.spyOn(toast, 'error').mockImplementation(() => '');
    vi.spyOn(toast, 'success').mockImplementation(() => '');
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

describe('Tahun Ajaran', () => {
    beforeEach(() => {
        api.daftarTahunAjaran.mockImplementation(() => ok(TAHUN));
    });

    it('menampilkan daftar, mencari, ekspor, dan unduh template', async () => {
        await tampilkan(<TahunAjaranIndex />);
        expect(screen.getByRole('heading', { name: 'Manajemen Tahun Ajaran' })).toBeInTheDocument();
        const baris = screen.getAllByRole('row');
        expect(within(baris[1]!).getByText('Aktif')).toBeInTheDocument();
        expect(within(baris[2]!).getByText('Nonaktif')).toBeInTheDocument();

        ubah('Cari tahun ajaran', 'nonaktif');
        expect(screen.queryByText('2026/2027')).not.toBeInTheDocument();
        ubah('Cari tahun ajaran', 'zzz');
        expect(screen.getByText('Tidak ada tahun ajaran yang cocok')).toBeInTheDocument();
        ubah('Cari tahun ajaran', '');

        aksi('Export Excel');
        expect(ekspor).toHaveBeenCalledWith(
            [
                expect.objectContaining({ No: 1, Label: '2026/2027', Status: 'Aktif' }),
                expect.objectContaining({ No: 2, 'Tanggal Mulai': '-', Status: 'Nonaktif' }),
            ],
            'Tahun Ajaran',
            'tahun-ajaran',
        );

        aksi(/Import Excel/);
        fireEvent.click(screen.getByRole('button', { name: 'Unduh Template Excel' }));
        expect(template).toHaveBeenCalledWith(expect.objectContaining({ headers: ['Label', 'Tanggal Mulai', 'Tanggal Selesai', 'Status'] }));
    });

    it('memberi tahu bila daftar gagal dimuat', async () => {
        api.daftarTahunAjaran.mockRejectedValue(new Error('x'));
        await tampilkan(<TahunAjaranIndex />);
        expect(toast.error).toHaveBeenCalledWith('Gagal memuat data tahun ajaran');
        expect(screen.getByText(/Belum ada data tahun ajaran/)).toBeInTheDocument();
    });

    it('menambah tahun ajaran aktif; gagal simpan membiarkan form terbuka', async () => {
        await tampilkan(<TahunAjaranIndex />);
        aksi('Tambah Data');
        const dialog = screen.getByRole('dialog', { name: 'Tambah Tahun Ajaran' });
        ubah(/Label Tahun Ajaran/, '2027/2028');
        ubah('Tanggal Mulai', '2027-07-01');
        ubah('Tanggal Mulai', '');
        ubah('Tanggal Selesai', '2028-06-01');
        ubah('Tanggal Selesai', '');
        ubah('Tanggal Selesai', '2028-06-30');
        fireEvent.click(within(dialog).getByRole('checkbox'));
        expect(screen.getByText(/akan otomatis dinonaktifkan/)).toBeInTheDocument();

        api.buatTahunAjaran.mockRejectedValueOnce(galat('Label tahun ajaran sudah dipakai'));
        await klik('Simpan');
        expect(toast.error).toHaveBeenCalledWith('Label tahun ajaran sudah dipakai');
        expect(dialog).toBeInTheDocument();

        const t = tunda<never>();
        api.buatTahunAjaran.mockReturnValueOnce(t.janji);
        await klik('Simpan');
        expect(screen.getByRole('button', { name: 'Menyimpan...' })).toBeDisabled();
        await act(async () => t.selesai(undefined as never));
        expect(api.buatTahunAjaran).toHaveBeenLastCalledWith({ label: '2027/2028', tanggal_mulai: null, tanggal_selesai: '2028-06-30', is_active: true });
        expect(toast.success).toHaveBeenCalledWith('Data tahun ajaran berhasil disimpan!');
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(api.daftarTahunAjaran).toHaveBeenCalledTimes(2);
    });

    it('mengubah, mengaktifkan, dan menghapus', async () => {
        await tampilkan(<TahunAjaranIndex />);

        menuBaris('2026/2027', 'Edit');
        expect(screen.getByLabelText('Tanggal Mulai')).toHaveValue('2026-07-13');
        fireEvent.click(screen.getByRole('button', { name: 'Tutup' }));

        fireEvent.click(screen.getByRole('button', { name: 'Aksi 2026/2027' }));
        expect(screen.queryByRole('menuitem', { name: 'Aktifkan' })).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Aksi 2026/2027' }));

        menuBaris('2025/2026', 'Edit');
        expect(screen.getByLabelText('Tanggal Mulai')).toHaveValue('');
        ubah(/Label Tahun Ajaran/, '2025/2026 Genap');
        api.ubahTahunAjaran.mockImplementationOnce(() => ok(TAHUN[1]!));
        await klik('Simpan');
        expect(api.ubahTahunAjaran).toHaveBeenCalledWith('t0', { label: '2025/2026 Genap', tanggal_mulai: null, tanggal_selesai: null, is_active: false });

        api.aktifkanTahunAjaran.mockRejectedValueOnce(galat('x'));
        await menuBarisTunggu('2025/2026', 'Aktifkan');
        expect(toast.error).toHaveBeenCalledWith('x');
        api.aktifkanTahunAjaran.mockImplementationOnce(() => ok({ id: 't0' }));
        await menuBarisTunggu('2025/2026', 'Aktifkan');
        expect(toast.success).toHaveBeenCalledWith('Tahun ajaran 2025/2026 sekarang aktif!');

        menuBaris('2025/2026', 'Hapus');
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        expect(screen.queryByRole('heading', { name: 'Hapus Tahun Ajaran' })).not.toBeInTheDocument();
        menuBaris('2025/2026', 'Hapus');
        expect(screen.getByRole('heading', { name: 'Hapus Tahun Ajaran' })).toBeInTheDocument();
        api.hapusTahunAjaran.mockRejectedValueOnce(new Error('x'));
        await hapusDenganKonfirmasi('2025/2026');
        expect(toast.error).toHaveBeenCalledWith('Gagal menghapus tahun ajaran. Pastikan tidak ada kelas/rombel yang memakainya.');
        const t = tunda<never>();
        api.hapusTahunAjaran.mockReturnValueOnce(t.janji);
        await klik('Tetap Hapus');
        expect(screen.getByRole('button', { name: 'Menghapus...' })).toBeDisabled();
        await act(async () => t.selesai(undefined as never));
        expect(screen.queryByRole('heading', { name: 'Hapus Tahun Ajaran' })).not.toBeInTheDocument();
    });

    it('impor Excel', async () => {
        await tampilkan(<TahunAjaranIndex />);
        api.buatTahunAjaran.mockImplementation(() => ok(TAHUN[0]!));
        await importExcel([
            { Label: '' },
            { Label: '2027/2028', 'Tanggal Mulai': '2027-07-01', 'Tanggal Selesai': '2028-06-30', Status: 'Aktif' },
            { Label: '2028/2029' },
        ]);
        expect(api.buatTahunAjaran).toHaveBeenCalledWith({ label: '2027/2028', tanggal_mulai: '2027-07-01', tanggal_selesai: '2028-06-30', is_active: true });
        expect(api.buatTahunAjaran).toHaveBeenCalledWith({ label: '2028/2029', tanggal_mulai: null, tanggal_selesai: null, is_active: false });
        expect(toast.error).toHaveBeenCalledWith('Baris 2: Label wajib diisi', { duration: 6000 });
        expect(api.daftarTahunAjaran).toHaveBeenCalledTimes(2);

        await importExcel([{ Label: '' }]);
        expect(api.daftarTahunAjaran).toHaveBeenCalledTimes(2);
    });
});

describe('Kelas', () => {
    beforeEach(() => {
        api.daftarKelas.mockImplementation(() => ok(KELAS));
        api.opsiGuru.mockImplementation(() => ok(WALI));
    });

    it('menampilkan kelas per tahun ajaran, mencari, dan ekspor', async () => {
        await tampilkan(<KelasIndex />);
        expect(api.daftarKelas).toHaveBeenCalledWith('t1');
        expect(screen.getByRole('heading', { name: 'Manajemen Kelas' })).toBeInTheDocument();
        expect(within(screen.getAllByRole('row')[2]!).getByText('-')).toBeInTheDocument();

        ubah('Cari kelas, tingkat, atau wali kelas', 'hotman');
        expect(screen.getAllByRole('row')).toHaveLength(2);
        ubah('Cari kelas, tingkat, atau wali kelas', 'zzz');
        expect(screen.getByText('Tidak ada kelas yang cocok')).toBeInTheDocument();
        ubah('Cari kelas, tingkat, atau wali kelas', '');

        aksi('Export Excel');
        expect(ekspor.mock.calls[0]![0][1]).toEqual({ No: 2, 'Nama Kelas': 'XI RPL 1', Tingkat: 'XI', 'Wali Kelas': '-' });

        aksi(/Import Excel/);
        fireEvent.click(screen.getByRole('button', { name: 'Unduh Template Excel' }));
        expect(template).toHaveBeenCalledWith(expect.objectContaining({ fileName: 'template-import-kelas' }));
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));

        await act(async () => ubah('Tahun Ajaran', 't0'));
        expect(api.daftarKelas).toHaveBeenLastCalledWith('t0');
    });

    it('menambah kelas dengan wali kelas tahun aktif', async () => {
        api.daftarKelas.mockImplementation(() => ok([]));
        await tampilkan(<KelasIndex />);
        expect(screen.getByText(/Belum ada data kelas/)).toBeInTheDocument();
        aksi('Tambah Data');
        expect(screen.getByRole('option', { name: 'Memuat wali kelas...' })).toBeInTheDocument();
        await tunggu();
        expect(screen.getByText(/akan diterapkan untuk tahun ajaran/)).toHaveTextContent('2026/2027');
        ubah(/Nama Kelas/, 'RPL 2');
        ubah(/Tingkat/, 'XI');
        ubah('Wali Kelas', 'g2');
        ubah('Wali Kelas', '');
        ubah('Wali Kelas', 'g2');
        api.buatKelas.mockImplementationOnce(() => ok(KELAS[0]!));
        await klik('Simpan');
        expect(api.buatKelas).toHaveBeenCalledWith({ nama_kelas: 'RPL 2', tingkat: 'XI', wali_kelas_id: 'g2' });
        expect(toast.success).toHaveBeenCalledWith('Data kelas berhasil disimpan!');
    });

    it('mengubah kelas: wali lama tetap tampil, daftar wali kosong diberi tahu', async () => {
        await tampilkan(<KelasIndex />);
        menuBaris('X TKJ 1', 'Edit');
        await tunggu();
        expect(screen.getAllByRole('option', { name: 'Hotman Pardede' })).toHaveLength(1);
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));

        menuBaris('XI RPL 1', 'Edit');
        await tunggu();
        expect(screen.getByLabelText('Wali Kelas')).toHaveValue('');
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));

        api.opsiGuru.mockRejectedValueOnce(new Error('x'));
        menuBaris('XII TKJ 2', 'Edit');
        await tunggu();
        expect(screen.getByRole('option', { name: 'Wali Lama' })).toBeInTheDocument();
        expect(screen.getByText('Belum ada pengguna dengan hak akses wali kelas.')).toBeInTheDocument();
        api.ubahKelas.mockRejectedValueOnce(galat('Tingkat kelas harus X, XI, atau XII'));
        await klik('Simpan');
        expect(api.ubahKelas).toHaveBeenCalledWith('k3', { nama_kelas: 'XII TKJ 2', tingkat: 'XII', wali_kelas_id: 'g9' });
        expect(toast.error).toHaveBeenCalledWith('Tingkat kelas harus X, XI, atau XII');
        expect(screen.getByRole('dialog', { name: 'Edit Kelas' })).toBeInTheDocument();
    });

    it('tanpa tahun aktif tidak ada catatan wali, dan hapus kelas', async () => {
        taApi.mockImplementation(() => ok([{ id: 't0', label: '2025/2026', is_active: false }]));
        await tampilkan(<KelasIndex />);
        expect(api.daftarKelas).toHaveBeenCalledWith('');
        aksi('Tambah Data');
        await tunggu();
        expect(screen.queryByText(/akan diterapkan untuk tahun ajaran/)).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));

        menuBaris('XI RPL 1', 'Hapus');
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        expect(screen.queryByRole('heading', { name: 'Hapus Data Kelas' })).not.toBeInTheDocument();
        menuBaris('XI RPL 1', 'Hapus');
        api.hapusKelas.mockRejectedValueOnce(galat('Kelas masih dipakai siswa'));
        await hapusDenganKonfirmasi('XI RPL 1');
        expect(toast.error).toHaveBeenCalledWith('Kelas masih dipakai siswa');
        api.hapusKelas.mockImplementationOnce(() => ok(null));
        await klik('Tetap Hapus');
        expect(toast.success).toHaveBeenCalledWith('Kelas XI RPL 1 berhasil dihapus!');
        expect(screen.queryByRole('heading', { name: 'Hapus Data Kelas' })).not.toBeInTheDocument();
    });

    it('impor Excel mencocokkan wali kelas dengan nama atau NIP', async () => {
        await tampilkan(<KelasIndex />);
        api.buatKelas.mockImplementation(() => ok(KELAS[0]!));
        await importExcel([
            { 'Nama Kelas': '' },
            { 'Nama Kelas': 'X TKJ 3', Tingkat: 'X', 'Wali Kelas': 'Tidak Ada' },
            { 'Nama Kelas': 'X TKJ 4', Tingkat: 'X', 'Wali Kelas': 'rina simanjuntak' },
            { 'Nama Kelas': 'X TKJ 5', Tingkat: 'X', 'Wali Kelas': '1980' },
            { 'Nama Kelas': 'X TKJ 6', Tingkat: 'X' },
        ]);
        expect(api.buatKelas).toHaveBeenCalledWith({ nama_kelas: 'X TKJ 4', tingkat: 'X', wali_kelas_id: 'g2' });
        expect(api.buatKelas).toHaveBeenCalledWith({ nama_kelas: 'X TKJ 5', tingkat: 'X', wali_kelas_id: 'g1' });
        expect(api.buatKelas).toHaveBeenCalledWith({ nama_kelas: 'X TKJ 6', tingkat: 'X', wali_kelas_id: null });
        expect(toast.error).toHaveBeenCalledWith('Baris 2: Nama Kelas wajib diisi · Baris 3: Wali Kelas "Tidak Ada" tidak ditemukan', { duration: 6000 });

        api.opsiGuru.mockRejectedValueOnce(new Error('x'));
        await importExcel([{ 'Nama Kelas': 'X TKJ 7', Tingkat: 'X', 'Wali Kelas': 'Hotman Pardede' }]);
        expect(toast.error).toHaveBeenCalledWith('Baris 2: Wali Kelas "Hotman Pardede" tidak ditemukan', { duration: 6000 });
    });
});

describe('Siswa', () => {
    beforeEach(() => {
        api.daftarSiswa.mockImplementation(() => ok(SISWA));
        api.daftarKelas.mockImplementation(() => ok(KELAS));
    });

    it('menampilkan siswa dengan kelasnya, mencari, dan ekspor', async () => {
        await tampilkan(<SiswaIndex />);
        expect(api.daftarSiswa).toHaveBeenCalledWith('t1');
        expect(screen.getByText('Belum Ada Kelas')).toBeInTheDocument();
        ubah('Cari NISN, nama, atau kelas', 'belum');
        expect(screen.queryByText('Andreas Sitorus')).not.toBeInTheDocument();
        ubah('Cari NISN, nama, atau kelas', 'zzz');
        expect(screen.getByText('Tidak ada siswa yang cocok')).toBeInTheDocument();
        ubah('Cari NISN, nama, atau kelas', '');
        aksi('Export Excel');
        expect(ekspor.mock.calls[0]![0]).toEqual([
            { No: 1, NISN: '0011', 'Nama Lengkap': 'Andreas Sitorus', Kelas: 'X TKJ 1' },
            { No: 2, NISN: '0022', 'Nama Lengkap': 'Bunga Lubis', Kelas: 'Belum Ada Kelas' },
        ]);
        aksi(/Import Excel/);
        fireEvent.click(screen.getByRole('button', { name: 'Unduh Template Excel' }));
        expect(template).toHaveBeenCalledWith(expect.objectContaining({ headers: ['NISN', 'Nama Lengkap', 'Kelas'] }));
    });

    it('menambah siswa ke kelas tahun aktif', async () => {
        api.daftarSiswa.mockImplementation(() => ok([]));
        await tampilkan(<SiswaIndex />);
        expect(screen.getByText('Belum ada data siswa.')).toBeInTheDocument();
        aksi('Tambah Data');
        await tunggu();
        expect(screen.getByText(/Penempatan berlaku untuk tahun ajaran/)).toHaveTextContent('2026/2027');
        expect(screen.queryByText(/Naik Kelas/)).not.toBeInTheDocument();
        ubah(/^NISN/, '0033');
        ubah(/Nama Lengkap/, 'Citra');
        ubah(/Pilih Kelas/, 'k2');
        ubah(/Pilih Kelas/, '');
        ubah(/Pilih Kelas/, 'k2');
        api.buatSiswa.mockImplementationOnce(() => ok(SISWA[0]!));
        await klik('Simpan Data');
        expect(api.buatSiswa).toHaveBeenCalledWith({ nisn: '0033', nama_lengkap: 'Citra', kelas_id: 'k2' });
        expect(toast.success).toHaveBeenCalledWith('Siswa baru berhasil ditambahkan!');
    });

    it('mengubah siswa dan naik/pindah kelas', async () => {
        await tampilkan(<SiswaIndex />);
        menuBaris('Andreas Sitorus', 'Edit');
        await tunggu();
        expect(screen.getByLabelText(/Pilih Kelas/)).toHaveValue('k1');

        fireEvent.click(screen.getByRole('button', { name: '↑ Naik Kelas / Pindah Kelas' }));
        expect(within(screen.getByRole('dialog')).getByRole('option', { name: '2026/2027 (aktif)' })).toBeInTheDocument();
        await klik('Pindahkan Siswa');
        expect(toast.error).toHaveBeenCalledWith('Pilih tahun ajaran dan kelas tujuan terlebih dahulu');
        ubah('Tahun Ajaran Tujuan', 't0');
        ubah('Kelas Tujuan', 'k3');
        api.pindahKelas.mockRejectedValueOnce(new Error('x'));
        await klik('Pindahkan Siswa');
        expect(toast.error).toHaveBeenCalledWith('Gagal memindahkan siswa ke kelas baru.');
        const t = tunda<never>();
        api.pindahKelas.mockReturnValueOnce(t.janji);
        await klik('Pindahkan Siswa');
        expect(screen.getByRole('button', { name: 'Memproses...' })).toBeDisabled();
        await act(async () => t.selesai(undefined as never));
        expect(api.pindahKelas).toHaveBeenCalledWith('s1', { tahun_ajaran_id: 't0', kelas_id: 'k3' });
        expect(toast.success).toHaveBeenCalledWith('Siswa berhasil dipindahkan ke kelas baru!');
        expect(screen.queryByLabelText('Kelas Tujuan')).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: '↑ Naik Kelas / Pindah Kelas' }));
        fireEvent.click(screen.getByRole('button', { name: 'Batal Naik Kelas' }));
        expect(screen.queryByLabelText('Kelas Tujuan')).not.toBeInTheDocument();

        ubah(/Nama Lengkap/, 'Andreas S.');
        api.ubahSiswa.mockRejectedValueOnce(galat('NISN sudah terdaftar'));
        await klik('Simpan Data');
        expect(toast.error).toHaveBeenCalledWith('NISN sudah terdaftar');
        api.ubahSiswa.mockImplementationOnce(() => ok(SISWA[0]!));
        await klik('Simpan Data');
        expect(api.ubahSiswa).toHaveBeenLastCalledWith('s1', { nisn: '0011', nama_lengkap: 'Andreas S.', kelas_id: 'k1' });
        expect(toast.success).toHaveBeenCalledWith('Data siswa berhasil diperbarui!');
    });

    it('tanpa tahun aktif dan daftar kelas gagal; hapus siswa', async () => {
        taApi.mockRejectedValue(new Error('x'));
        api.daftarKelas.mockRejectedValue(new Error('x'));
        await tampilkan(<SiswaIndex />);
        menuBaris('Bunga Lubis', 'Edit');
        await tunggu();
        expect(toast.error).toHaveBeenCalledWith('Gagal memuat daftar kelas');
        expect(screen.queryByText(/Penempatan berlaku/)).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));

        menuBaris('Bunga Lubis', 'Hapus');
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        expect(screen.queryByRole('heading', { name: 'Hapus Data Siswa' })).not.toBeInTheDocument();
        menuBaris('Bunga Lubis', 'Hapus');
        expect(screen.getByText('NISN: 0022')).toBeInTheDocument();
        api.hapusSiswa.mockRejectedValueOnce(galat('Siswa masih memiliki data terkait'));
        await hapusDenganKonfirmasi('Bunga Lubis');
        expect(toast.error).toHaveBeenCalledWith('Siswa masih memiliki data terkait');
        api.hapusSiswa.mockImplementationOnce(() => ok(null));
        await klik('Tetap Hapus');
        expect(toast.success).toHaveBeenCalledWith('Siswa Bunga Lubis berhasil dihapus!');
    });

    it('impor Excel mencocokkan kelas dengan namanya', async () => {
        await tampilkan(<SiswaIndex />);
        api.buatSiswa.mockImplementation(() => ok(SISWA[0]!));
        await importExcel([
            { NISN: '', 'Nama Lengkap': 'A' },
            { NISN: '1', 'Nama Lengkap': 'Budi', Kelas: 'XII Hilang' },
            { NISN: '2', 'Nama Lengkap': 'Cici', Kelas: 'x tkj 1' },
            { NISN: '3', 'Nama Lengkap': 'Dodi' },
        ]);
        expect(api.buatSiswa).toHaveBeenCalledWith({ nisn: '2', nama_lengkap: 'Cici', kelas_id: 'k1' });
        expect(api.buatSiswa).toHaveBeenCalledWith({ nisn: '3', nama_lengkap: 'Dodi', kelas_id: null });
        expect(toast.error).toHaveBeenCalledWith('Baris 2: NISN dan Nama Lengkap wajib diisi · Baris 3: Kelas "XII Hilang" tidak ditemukan', { duration: 6000 });
        expect(api.daftarSiswa).toHaveBeenCalledTimes(2);

        await importExcel([{ NISN: '', 'Nama Lengkap': '' }]);
        expect(api.daftarSiswa).toHaveBeenCalledTimes(2);
    });
});
