import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import toast from 'react-hot-toast';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { unduhExcel } from '@/features/bersama/excel';
import { downloadExcelTemplate, readExcelFile } from '@/features/bersama/importExcel';
import { tuApi } from '@/features/tu/api';
import GuruIndex, { labelPeran } from '@/pages/Academic/Guru/Index';
import MapelIndex from '@/pages/Academic/Mapel/Index';
import { renderWithInertia } from '@/test/render-with-inertia';
import { galat, GURU, KELAS, MAPEL, ok, PERAN, WALI } from '@/test/tu-data';

vi.mock('@/features/tu/api', async (asli) => ({
    ...(await asli<typeof import('@/features/tu/api')>()),
    tuApi: Object.fromEntries(
        ['daftarKelas', 'opsiGuru', 'daftarMapel', 'buatMapel', 'ubahMapel', 'hapusMapel', 'daftarGuru', 'daftarPeran', 'buatGuru', 'ubahGuru', 'hapusGuru'].map(
            (n) => [n, vi.fn()],
        ),
    ),
}));
vi.mock('@/features/bersama/excel', () => ({ unduhExcel: vi.fn() }));
vi.mock('@/features/bersama/importExcel', async (asli) => ({
    ...(await asli<typeof import('@/features/bersama/importExcel')>()),
    readExcelFile: vi.fn(),
    downloadExcelTemplate: vi.fn(),
}));

const api = vi.mocked(tuApi);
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

async function menuBaris(label: string, item: string) {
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
    fireEvent.change(screen.getByPlaceholderText(teks), { target: { value: teks } });
    await klik('Tetap Hapus');
}

beforeEach(() => {
    Object.values(api).forEach((f) => f.mockReset());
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

describe('Mata Pelajaran', () => {
    beforeEach(() => {
        api.daftarMapel.mockImplementation(() => ok(MAPEL));
        api.daftarKelas.mockImplementation(() => ok(KELAS));
        api.opsiGuru.mockImplementation(() => ok(WALI));
    });

    it('menampilkan mapel per kelas, mencari, dan ekspor', async () => {
        await tampilkan(<MapelIndex />);
        expect(screen.getByRole('heading', { name: 'Mata Pelajaran' })).toBeInTheDocument();
        expect(within(screen.getAllByRole('row')[3]!).getAllByText('-')).toHaveLength(2);
        ubah('Cari mata pelajaran, kelas, atau guru', 'guru lama');
        expect(screen.getAllByRole('row')).toHaveLength(2);
        ubah('Cari mata pelajaran, kelas, atau guru', 'zzz');
        expect(screen.getByText('Tidak ada mata pelajaran yang cocok')).toBeInTheDocument();
        ubah('Cari mata pelajaran, kelas, atau guru', '');
        aksi('Export Excel');
        expect(ekspor.mock.calls[0]![0][2]).toEqual({ No: 3, 'Nama Mapel': 'Kimia', Kelas: '-', 'Guru Mapel': '-' });
        aksi(/Import Excel/);
        fireEvent.click(screen.getByRole('button', { name: 'Unduh Template Excel' }));
        expect(template).toHaveBeenCalledWith(expect.objectContaining({ headers: ['Nama Mapel', 'Kelas', 'Guru Mapel'] }));
    });

    it('menambah mapel dengan kelas dan guru mapel', async () => {
        api.daftarMapel.mockImplementation(() => ok([]));
        api.opsiGuru.mockImplementation(() => ok([]));
        await tampilkan(<MapelIndex />);
        expect(screen.getByText('Belum ada data mata pelajaran.')).toBeInTheDocument();
        aksi('Tambah Data');
        expect(screen.getByRole('option', { name: 'Memuat guru mapel...' })).toBeInTheDocument();
        await tunggu();
        expect(screen.getByText('Belum ada pengguna dengan hak akses guru mapel.')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));

        api.opsiGuru.mockImplementation(() => ok(WALI));
        aksi('Tambah Data');
        await tunggu();
        ubah(/Nama Mata Pelajaran/, 'Biologi');
        ubah('Kelas', 'k1');
        ubah('Kelas', '');
        ubah('Kelas', 'k1');
        ubah('Guru Mapel', 'g1');
        ubah('Guru Mapel', '');
        ubah('Guru Mapel', 'g2');
        api.buatMapel.mockImplementationOnce(() => ok({}));
        await klik('Simpan');
        expect(api.buatMapel).toHaveBeenCalledWith({ nama_mapel: 'Biologi', kelas_id: 'k1', guru_id: 'g2' });
        expect(toast.success).toHaveBeenCalledWith('Mata pelajaran berhasil disimpan!');
    });

    it('mengubah: guru lama tetap tampil; gagal simpan diberi tahu', async () => {
        await tampilkan(<MapelIndex />);
        await menuBaris('Fisika XI RPL 1', 'Edit');
        expect(screen.getByRole('option', { name: 'Guru Lama' })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));

        await menuBaris('Matematika X TKJ 1', 'Edit');
        expect(screen.getAllByRole('option', { name: 'Hotman Pardede' })).toHaveLength(1);
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));

        api.daftarKelas.mockRejectedValueOnce(new Error('x'));
        await menuBaris('Kimia', 'Edit');
        expect(screen.getByLabelText('Guru Mapel')).toHaveValue('');
        api.ubahMapel.mockRejectedValueOnce(galat('Mata pelajaran dengan nama itu sudah ada'));
        await klik('Simpan');
        expect(api.ubahMapel).toHaveBeenCalledWith('m-m3', { nama_mapel: 'Kimia', kelas_id: null, guru_id: null });
        expect(toast.error).toHaveBeenCalledWith('Mata pelajaran dengan nama itu sudah ada');
    });

    it('menghapus pengampu atau mapel tanpa kelas', async () => {
        await tampilkan(<MapelIndex />);
        await menuBaris('Matematika X TKJ 1', 'Hapus');
        expect(screen.getByText(/Nama mata pelajarannya tetap ada/)).toBeInTheDocument();
        api.hapusMapel.mockRejectedValueOnce(galat('Mata pelajaran masih dipakai'));
        await hapusDenganKonfirmasi('Matematika');
        expect(toast.error).toHaveBeenCalledWith('Mata pelajaran masih dipakai');
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));

        await menuBaris('Kimia', 'Hapus');
        expect(screen.getByText(/Mata pelajaran/, { selector: 'div' })).toHaveTextContent('Mata pelajaran Kimia akan dihapus.');
        api.hapusMapel.mockImplementationOnce(() => ok(null));
        await hapusDenganKonfirmasi('Kimia');
        expect(api.hapusMapel).toHaveBeenLastCalledWith('m-m3');
        expect(toast.success).toHaveBeenCalledWith('Mata pelajaran Kimia berhasil dihapus!');
    });

    it('impor Excel mencocokkan kelas dan guru mapel', async () => {
        await tampilkan(<MapelIndex />);
        api.buatMapel.mockImplementation(() => ok({}));
        await importExcel([
            { 'Nama Mapel': '' },
            { 'Nama Mapel': 'Seni', Kelas: 'Kelas Hilang' },
            { 'Nama Mapel': 'Seni', Kelas: 'X TKJ 1', 'Guru Mapel': 'Guru Hilang' },
            { 'Nama Mapel': 'Seni', Kelas: 'X TKJ 1', 'Guru Mapel': '1980' },
            { 'Nama Mapel': 'PKN' },
        ]);
        expect(api.buatMapel).toHaveBeenCalledWith({ nama_mapel: 'Seni', kelas_id: 'k1', guru_id: 'g1' });
        expect(api.buatMapel).toHaveBeenCalledWith({ nama_mapel: 'PKN', kelas_id: null, guru_id: null });
        expect(toast.error).toHaveBeenCalledWith(
            'Baris 2: Nama Mapel wajib diisi · Baris 3: Kelas "Kelas Hilang" tidak ditemukan · Baris 4: Guru Mapel "Guru Hilang" tidak ditemukan',
            { duration: 6000 },
        );
        expect(api.daftarMapel).toHaveBeenCalledTimes(2);

        await importExcel([{ 'Nama Mapel': '' }]);
        expect(api.daftarMapel).toHaveBeenCalledTimes(2);
    });
});

describe('Data Guru', () => {
    beforeEach(() => {
        api.daftarGuru.mockImplementation(() => ok(GURU));
        api.daftarPeran.mockImplementation(() => ok(PERAN));
    });

    it('label peran memakai tabel roles atau dirapikan dari namanya', () => {
        expect(labelPeran(PERAN, 'bk')).toBe('Bimbingan Konseling');
        expect(labelPeran([], 'kepala-sekolah')).toBe('Kepala Sekolah');
    });

    it('menampilkan guru dengan hak akses dan mapel, mencari, dan ekspor', async () => {
        await tampilkan(<GuruIndex />);
        expect(screen.getByRole('heading', { name: 'Data Guru' })).toBeInTheDocument();
        const [, hotman, rina] = screen.getAllByRole('row');
        expect(within(hotman!).getByText('Guru Mata Pelajaran')).toHaveClass('bg-blue-100');
        expect(within(hotman!).getByText('Peran Baru')).toHaveClass('bg-gray-100');
        expect(within(hotman!).getByText('Matematika (X TKJ 1)')).toBeInTheDocument();
        expect(within(rina!).getByText('Belum punya akun')).toBeInTheDocument();
        expect(within(rina!).getByText('R')).toBeInTheDocument();
        expect(within(rina!).getAllByText('-')).toHaveLength(3);
        expect(screen.getByText(/guru \(dari 2 total\)/)).toBeInTheDocument();

        ubah('Cari nama guru, NIP, email, atau mata pelajaran', 'matematika');
        expect(screen.queryByText('rina Simanjuntak')).not.toBeInTheDocument();
        ubah('Cari nama guru, NIP, email, atau mata pelajaran', 'zzz');
        expect(screen.getByText('Tidak ada guru yang cocok')).toBeInTheDocument();
        ubah('Cari nama guru, NIP, email, atau mata pelajaran', '');

        aksi('Export Excel');
        expect(ekspor.mock.calls[0]![0]).toEqual([
            {
                No: 1,
                NIP: '1980',
                'Nama Lengkap': 'Hotman Pardede',
                'Hak Akses': 'Guru Mata Pelajaran, Wali Kelas, Peran Baru',
                'Mata Pelajaran': 'Matematika (X TKJ 1)',
                Email: 'hotman@smkn1.sch.id',
            },
            { No: 2, NIP: '-', 'Nama Lengkap': 'rina Simanjuntak', 'Hak Akses': 'Belum punya akun', 'Mata Pelajaran': '-', Email: '-' },
        ]);
        aksi(/Import Excel/);
        fireEvent.click(screen.getByRole('button', { name: 'Unduh Template Excel' }));
        expect(template).toHaveBeenCalledWith(expect.objectContaining({ headers: ['NIP', 'Nama Lengkap', 'Email', 'No Telepon'] }));
    });

    it('menambah guru beserta akun login; tanpa akun juga bisa', async () => {
        api.daftarGuru.mockImplementation(() => ok([]));
        api.daftarPeran.mockRejectedValue(new Error('x'));
        await tampilkan(<GuruIndex />);
        expect(screen.getByText('Belum ada data guru')).toBeInTheDocument();
        api.daftarPeran.mockImplementation(() => ok(PERAN));

        aksi('Tambah Data');
        expect(screen.getByText(/Password di bawah bersifat sementara/)).toBeInTheDocument();
        ubah('NIP (opsional)', '  ');
        ubah(/Nama Lengkap/, 'Rudi Hutagalung');
        ubah('Email', 'rudi@smkn1.sch.id');
        ubah('No. Telepon', '0813');
        ubah('Username', 'rudi');
        ubah('Password Sementara', 'Rahasia#123');
        expect(screen.queryByRole('checkbox', { name: 'Wali Kelas' })).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
    });

    it('membuat guru baru dengan hak akses terpilih', async () => {
        await tampilkan(<GuruIndex />);
        aksi('Tambah Data');
        ubah(/Nama Lengkap/, 'Rudi Hutagalung');
        ubah('Username', 'rudi');
        ubah('Password Sementara', 'Rahasia#123');
        fireEvent.click(screen.getByRole('checkbox', { name: 'Guru Mata Pelajaran' }));
        expect(screen.getByText('Pilih minimal satu hak akses.')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Simpan Data' })).toBeDisabled();
        fireEvent.click(screen.getByRole('checkbox', { name: 'Wali Kelas' }));
        api.buatGuru.mockImplementationOnce(() => ok(GURU[1]!));
        await klik('Simpan Data');
        expect(api.buatGuru).toHaveBeenCalledWith({
            nip: null,
            nama_lengkap: 'Rudi Hutagalung',
            email: null,
            no_telepon: null,
            akun: { buat: true, username: 'rudi', password: 'Rahasia#123', roles: ['wali-kelas'] },
        });
        expect(toast.success).toHaveBeenCalledWith('Guru baru berhasil ditambahkan!');

        aksi('Tambah Data');
        ubah(/Nama Lengkap/, 'Tanpa Akun');
        fireEvent.click(screen.getByRole('checkbox', { name: /Buatkan akun login/ }));
        expect(screen.queryByLabelText('Username')).not.toBeInTheDocument();
        api.buatGuru.mockRejectedValueOnce(galat('NIP sudah terdaftar'));
        await klik('Simpan Data');
        expect(api.buatGuru).toHaveBeenLastCalledWith({ nip: null, nama_lengkap: 'Tanpa Akun', email: null, no_telepon: null });
        expect(toast.error).toHaveBeenCalledWith('NIP sudah terdaftar');
    });

    it('mengubah guru yang sudah atau belum punya akun', async () => {
        await tampilkan(<GuruIndex />);
        await menuBaris('Hotman Pardede', 'Edit');
        expect(screen.getByText('Akun Login')).toBeInTheDocument();
        expect(screen.getByLabelText('Username')).toBeDisabled();
        expect(screen.getByLabelText('NIP (opsional)')).toHaveValue('1980');
        ubah(/Reset Password/, 'PasswordBaru#1');
        fireEvent.click(screen.getByRole('checkbox', { name: 'Wali Kelas' }));
        fireEvent.click(screen.getByRole('checkbox', { name: 'Bimbingan Konseling' }));
        api.ubahGuru.mockImplementationOnce(() => ok(GURU[0]!));
        await klik('Simpan Data');
        expect(api.ubahGuru).toHaveBeenCalledWith('g1', {
            nip: '1980',
            nama_lengkap: 'Hotman Pardede',
            email: 'hotman@smkn1.sch.id',
            no_telepon: '0812',
            akun: { password: 'PasswordBaru#1', roles: ['guru-mapel', 'peran-baru', 'bk'] },
        });
        expect(toast.success).toHaveBeenCalledWith('Data guru berhasil diperbarui!');

        await menuBaris('rina Simanjuntak', 'Edit');
        expect(screen.getByText('Guru ini belum punya akun. Centang untuk membuatkannya sekarang.')).toBeInTheDocument();
        expect(screen.getByLabelText('NIP (opsional)')).toHaveValue('');
        fireEvent.click(screen.getByRole('checkbox', { name: /Buatkan akun login/ }));
        api.ubahGuru.mockImplementationOnce(() => ok(GURU[1]!));
        await klik('Simpan Data');
        expect(api.ubahGuru).toHaveBeenLastCalledWith('g2', { nip: null, nama_lengkap: 'rina Simanjuntak', email: null, no_telepon: null });
    });

    it('menghapus guru', async () => {
        await tampilkan(<GuruIndex />);
        await menuBaris('rina Simanjuntak', 'Hapus');
        expect(screen.getByText('NIP: -')).toBeInTheDocument();
        api.hapusGuru.mockRejectedValueOnce(galat('Guru masih terhubung dengan akun login'));
        await hapusDenganKonfirmasi('rina Simanjuntak');
        expect(toast.error).toHaveBeenCalledWith('Guru masih terhubung dengan akun login');
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));

        await menuBaris('Hotman Pardede', 'Hapus');
        expect(screen.getByText('NIP: 1980')).toBeInTheDocument();
        api.hapusGuru.mockImplementationOnce(() => ok(null));
        await hapusDenganKonfirmasi('Hotman Pardede');
        expect(toast.success).toHaveBeenCalledWith('Guru Hotman Pardede berhasil dihapus!');
    });

    it('impor Excel guru', async () => {
        await tampilkan(<GuruIndex />);
        api.buatGuru.mockImplementation(() => ok(GURU[1]!));
        await importExcel([
            { 'Nama Lengkap': '' },
            { NIP: '1990', 'Nama Lengkap': 'Sari', Email: 'sari@smkn1.sch.id', 'No Telepon': '0814' },
            { 'Nama Lengkap': 'Tono' },
        ]);
        expect(api.buatGuru).toHaveBeenCalledWith({ nip: '1990', nama_lengkap: 'Sari', email: 'sari@smkn1.sch.id', no_telepon: '0814' });
        expect(api.buatGuru).toHaveBeenCalledWith({ nip: null, nama_lengkap: 'Tono', email: null, no_telepon: null });
        expect(toast.error).toHaveBeenCalledWith('Baris 2: Nama Lengkap wajib diisi', { duration: 6000 });
        expect(api.daftarGuru).toHaveBeenCalledTimes(2);

        await importExcel([{ 'Nama Lengkap': '' }]);
        expect(api.daftarGuru).toHaveBeenCalledTimes(2);
    });
});
