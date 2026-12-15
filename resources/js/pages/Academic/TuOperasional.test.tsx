import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import toast from 'react-hot-toast';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getDaftarTahunAjaran } from '@/features/bersama/api';
import { unduhExcel } from '@/features/bersama/excel';
import { downloadExcelTemplate, readExcelFile } from '@/features/bersama/importExcel';
import { tuApi } from '@/features/tu/api';
import ArsipSuratIndex from '@/pages/Academic/ArsipSurat/Index';
import JadwalIndex from '@/pages/Academic/Jadwal/Index';
import PengumumanIndex from '@/pages/Academic/Pengumuman/Index';
import PengumumanShow from '@/pages/Academic/Pengumuman/Show';
import PiketIndex from '@/pages/Academic/Piket/Index';
import UpacaraIndex from '@/pages/Academic/Upacara/Index';
import { renderWithInertia } from '@/test/render-with-inertia';
import { AJAR, ARSIP, DAFTAR_TA, galat, JADWAL, ok, PENGUMUMAN, PIKET, tunda, UPACARA, WALI } from '@/test/tu-data';

vi.mock('@/features/tu/api', async (asli) => {
    const nyata = await asli<typeof import('@/features/tu/api')>();
    return {
        ...nyata,
        tuApi: {
            ...Object.fromEntries(
                [
                    'opsiGuru', 'daftarJadwal', 'pengampuGuru', 'buatJadwal', 'ubahJadwal', 'hapusJadwal',
                    'daftarPiket', 'buatPiket', 'ubahPiket', 'hapusPiket', 'daftarUpacara', 'buatUpacara', 'ubahUpacara', 'hapusUpacara',
                    'daftarPengumuman', 'buatPengumuman', 'ubahPengumuman', 'hapusPengumuman', 'daftarArsip', 'buatArsip',
                ].map((n) => [n, vi.fn()]),
            ),
            berkasArsip: nyata.tuApi.berkasArsip,
        },
    };
});
vi.mock('@/features/bersama/api', () => ({ getDaftarTahunAjaran: vi.fn() }));
vi.mock('@/features/bersama/excel', () => ({ unduhExcel: vi.fn() }));
vi.mock('@/features/bersama/importExcel', async (asli) => ({
    ...(await asli<typeof import('@/features/bersama/importExcel')>()),
    readExcelFile: vi.fn(),
    downloadExcelTemplate: vi.fn(),
}));

type Fn = ReturnType<typeof vi.fn>;
const api = tuApi as unknown as Record<string, Fn>;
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

function unduhTemplate() {
    aksi(/Import Excel/);
    fireEvent.click(screen.getByRole('button', { name: 'Unduh Template Excel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
}

const ubah = (label: RegExp | string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

async function hapusHAPUS(gagal: string) {
    expect(screen.getByRole('button', { name: 'Tetap Hapus' })).toBeDisabled();
    fireEvent.change(screen.getByPlaceholderText('HAPUS'), { target: { value: 'HAPUS' } });
    api.__hapus!.mockRejectedValueOnce(galat(gagal));
    await klik('Tetap Hapus');
    expect(toast.error).toHaveBeenCalledWith(gagal);
    api.__hapus!.mockImplementationOnce(() => ok(null));
    await klik('Tetap Hapus');
}

beforeEach(() => {
    Object.values(api).forEach((f) => typeof f.mockReset === 'function' && f.mockReset());
    taApi.mockReset().mockImplementation(() => ok(DAFTAR_TA));
    api.opsiGuru!.mockImplementation(() => ok(WALI));
    bacaExcel.mockReset();
    ekspor.mockReset();
    template.mockReset();
    vi.spyOn(toast, 'error').mockImplementation(() => '');
    vi.spyOn(toast, 'success').mockImplementation(() => '');
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    delete api.__hapus;
});

describe('Jadwal Mengajar', () => {
    beforeEach(() => {
        api.daftarJadwal!.mockImplementation(() => ok(JADWAL));
        api.pengampuGuru!.mockImplementation(() => ok(AJAR));
    });

    it('menampilkan jadwal per hari, mencari, ekspor, dan template', async () => {
        await tampilkan(<JadwalIndex />);
        expect(screen.getByRole('heading', { name: 'Jadwal Mengajar' })).toBeInTheDocument();
        expect(screen.getAllByRole('row', { hidden: true })).toHaveLength(5); // kepala + 3 jadwal + 1 pemisah hari
        const baris = screen.getAllByRole('row');
        expect(within(baris[2]!).getAllByText('-')).toHaveLength(2);
        expect(within(baris[1]!).getByText('Jam 1')).toBeInTheDocument();

        ubah('Cari jadwal, mapel, kelas, atau guru', 'lab');
        expect(screen.getAllByRole('row')).toHaveLength(2);
        ubah('Cari jadwal, mapel, kelas, atau guru', 'zzz');
        expect(screen.getByText('Tidak ada jadwal yang cocok')).toBeInTheDocument();
        ubah('Cari jadwal, mapel, kelas, atau guru', '');

        aksi('Export Excel');
        expect(ekspor.mock.calls[0]![0][1]).toEqual(expect.objectContaining({ 'Jam ke-': '-', Ruang: '-', Guru: 'Guru Lama' }));
        unduhTemplate();
        expect(template).toHaveBeenCalledWith(expect.objectContaining({ fileName: 'template-import-jadwal' }));
    });

    it('menambah jadwal: pilih guru lalu mapel & kelasnya; bentrok ditampilkan', async () => {
        api.daftarJadwal!.mockImplementation(() => ok([]));
        await tampilkan(<JadwalIndex />);
        expect(screen.getByText(/Belum ada jadwal mengajar/)).toBeInTheDocument();
        aksi('Tambah Data');
        expect(screen.getByRole('option', { name: 'Memuat guru mapel...' })).toBeInTheDocument();
        await tunggu();
        expect(screen.getByRole('option', { name: 'Pilih guru terlebih dahulu' })).toBeInTheDocument();

        const t = tunda<{ data: typeof AJAR }>();
        api.pengampuGuru!.mockReturnValueOnce(t.janji);
        ubah(/Guru Pengajar/, 'g1');
        expect(screen.getByRole('option', { name: 'Memuat assignment...' })).toBeInTheDocument();
        await act(async () => t.selesai({ data: AJAR }));
        ubah(/Guru Pengajar/, '');
        expect(screen.getByRole('option', { name: 'Pilih guru terlebih dahulu' })).toBeInTheDocument();
        api.pengampuGuru!.mockImplementationOnce(() => ok([]));
        await act(async () => ubah(/Guru Pengajar/, 'g2'));
        expect(screen.getByText(/belum di-assign ke mata pelajaran/)).toBeInTheDocument();
        await act(async () => ubah(/Guru Pengajar/, 'g1'));

        ubah(/Mata Pelajaran & Kelas/, 'p3');
        ubah(/^Hari/, 'Rabu');
        ubah('Jam ke-', '3');
        ubah('Ruang', '  ');
        ubah(/^Mulai/, '09:00');
        ubah(/^Selesai/, '09:45');
        api.buatJadwal!.mockRejectedValueOnce(galat('Guru Hotman Pardede sudah terpakai pada Rabu 09:00–09:45 untuk Matematika.'));
        await klik('Simpan');
        expect(toast.error).toHaveBeenCalledWith('Guru Hotman Pardede sudah terpakai pada Rabu 09:00–09:45 untuk Matematika.');
        api.buatJadwal!.mockImplementationOnce(() => ok({}));
        await klik('Simpan');
        expect(api.buatJadwal).toHaveBeenLastCalledWith({ pengampu_id: 'p3', hari: 'Rabu', jam_ke: 3, ruang: null, waktu_mulai: '09:00', waktu_berakhir: '09:45' });
        expect(toast.success).toHaveBeenCalledWith('Jadwal mengajar berhasil disimpan!');
    });

    it('mengubah jadwal: guru lama tetap tampil, daftar guru kosong diberi tahu', async () => {
        await tampilkan(<JadwalIndex />);
        api.opsiGuru!.mockRejectedValueOnce(new Error('x'));
        await menuBaris('Fisika XI RPL 1 Senin 07:45', 'Edit');
        expect(screen.getByRole('option', { name: 'Guru Lama' })).toBeInTheDocument();
        expect(screen.getByText('Belum ada pengguna dengan hak akses guru mapel.')).toBeInTheDocument();
        expect(screen.getByLabelText('Jam ke-')).toHaveValue(null);
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));

        await menuBaris('Matematika X TKJ 1 Senin 07:00', 'Edit');
        expect(screen.queryByRole('option', { name: 'Guru Lama' })).not.toBeInTheDocument();
        ubah('Jam ke-', '');
        ubah('Ruang', 'Lab 2');
        api.ubahJadwal!.mockImplementationOnce(() => ok({}));
        await klik('Simpan');
        expect(api.ubahJadwal).toHaveBeenCalledWith('j1', { pengampu_id: 'p1', hari: 'Senin', jam_ke: null, ruang: 'Lab 2', waktu_mulai: '07:00', waktu_berakhir: '07:45' });
    });

    it('menghapus dengan ketik HAPUS', async () => {
        await tampilkan(<JadwalIndex />);
        await menuBaris('Matematika X TKJ 1 Selasa 08:00', 'Hapus');
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        await menuBaris('Matematika X TKJ 1 Selasa 08:00', 'Hapus');
        expect(screen.getByText(/menghapus jadwal/)).toHaveTextContent('Matematika untuk kelas X TKJ 1');
        api.__hapus = api.hapusJadwal!;
        await hapusHAPUS('Jadwal sudah dipakai untuk absensi siswa sehingga tidak bisa dihapus');
        expect(toast.success).toHaveBeenCalledWith('Jadwal berhasil dihapus!');
        expect(screen.queryByRole('heading', { name: 'Hapus Jadwal Mengajar' })).not.toBeInTheDocument();
    });

    it('impor Excel mencari mapel & kelas yang di-assign ke guru', async () => {
        await tampilkan(<JadwalIndex />);
        api.buatJadwal!.mockImplementation(() => ok({}));
        await importExcel([
            { Hari: 'Minggu', 'Mata Pelajaran': 'A', Kelas: 'B', Guru: 'C' },
            { Hari: 'senin', 'Mata Pelajaran': 'Matematika', Kelas: 'X TKJ 1', Guru: 'Tidak Ada' },
            { Hari: 'senin', 'Mata Pelajaran': 'Kimia', Kelas: 'X TKJ 1', Guru: 'Hotman Pardede' },
            { Hari: 'senin', 'Jam ke-': 1, 'Jam Mulai': 0.2916666, 'Jam Selesai': '7.45', 'Mata Pelajaran': 'matematika', Kelas: 'x tkj 1', Ruang: 'R1', Guru: '1980' },
            { Hari: 'Selasa', 'Jam Mulai': '08:00', 'Jam Selesai': '08:45', 'Mata Pelajaran': 'Fisika', Kelas: 'XII TKJ 2', Guru: 'Hotman Pardede' },
        ]);
        expect(api.pengampuGuru).toHaveBeenCalledTimes(1);
        expect(api.buatJadwal).toHaveBeenCalledWith({ pengampu_id: 'p1', hari: 'Senin', jam_ke: 1, ruang: 'R1', waktu_mulai: '07:00', waktu_berakhir: '07:45' });
        expect(api.buatJadwal).toHaveBeenCalledWith({ pengampu_id: 'p3', hari: 'Selasa', jam_ke: null, ruang: null, waktu_mulai: '08:00', waktu_berakhir: '08:45' });
        expect(toast.error).toHaveBeenCalledWith(
            'Baris 2: Hari (Senin–Sabtu), Mata Pelajaran, Kelas, dan Guru wajib diisi · Baris 3: Guru "Tidak Ada" tidak ditemukan · Baris 4: Mapel "Kimia" untuk kelas "X TKJ 1" belum di-assign ke guru ini',
            { duration: 6000 },
        );
        expect(api.daftarJadwal).toHaveBeenCalledTimes(2);
        await importExcel([{ Hari: '' }]);
        expect(api.daftarJadwal).toHaveBeenCalledTimes(2);
    });
});

describe('Jadwal Piket', () => {
    beforeEach(() => {
        api.daftarPiket!.mockImplementation(() => ok(PIKET));
    });

    it('menampilkan piket per tahun ajaran dengan pemisah tanggal', async () => {
        await tampilkan(<PiketIndex />);
        expect(api.daftarPiket).toHaveBeenCalledWith('t1');
        expect(screen.getByRole('heading', { name: 'Jadwal Piket' })).toBeInTheDocument();
        expect(screen.getAllByRole('row', { hidden: true })).toHaveLength(5);
        expect(screen.getAllByText(/Senin, 3 Agustus 2026/)).toHaveLength(2);

        ubah('Cari tanggal, nama, atau keterangan', 'pagi');
        expect(screen.getAllByRole('row')).toHaveLength(2);
        ubah('Cari tanggal, nama, atau keterangan', 'zzz');
        expect(screen.getByText('Tidak ada jadwal piket yang cocok')).toBeInTheDocument();
        ubah('Cari tanggal, nama, atau keterangan', '');

        aksi('Export Excel');
        expect(ekspor.mock.calls[0]![0][1]).toEqual({ No: 2, Tanggal: expect.stringMatching(/Agustus/), 'Petugas Piket': 'Guru Lama', Keterangan: '-' });
        unduhTemplate();
        expect(template).toHaveBeenCalledWith(expect.objectContaining({ headers: ['Tanggal', 'Petugas Piket', 'Keterangan'] }));

        await act(async () => ubah('Tahun Ajaran', 't0'));
        expect(api.daftarPiket).toHaveBeenLastCalledWith('t0');
    });

    it('menambah, mengubah, dan menghapus piket', async () => {
        await tampilkan(<PiketIndex />);
        aksi('Tambah Data');
        expect(screen.getByRole('option', { name: 'Memuat guru...' })).toBeInTheDocument();
        await tunggu();
        ubah(/Tanggal Piket/, '2026-08-05');
        ubah(/Petugas Piket/, 'g2');
        ubah('Keterangan', '  ');
        api.buatPiket!.mockImplementationOnce(() => ok({}));
        await klik('Simpan');
        expect(api.buatPiket).toHaveBeenCalledWith({ tanggal: '2026-08-05', guru_id: 'g2', keterangan: null });
        expect(toast.success).toHaveBeenCalledWith('Jadwal Piket disimpan!');

        await menuBaris('Guru Lama 2026-08-03', 'Edit');
        expect(screen.getByRole('option', { name: 'Guru Lama' })).toBeInTheDocument();
        ubah('Keterangan', 'Siang');
        api.ubahPiket!.mockRejectedValueOnce(new Error('x'));
        await klik('Simpan');
        expect(toast.error).toHaveBeenCalledWith('Gagal menyimpan.');
        expect(api.ubahPiket).toHaveBeenCalledWith('pk2', { tanggal: '2026-08-03', guru_id: 'g9', keterangan: 'Siang' });
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));

        await menuBaris('Hotman Pardede 2026-08-03', 'Hapus');
        expect(screen.getByText(/menghapus jadwal piket untuk/)).toHaveTextContent('Hotman Pardede');
        api.__hapus = api.hapusPiket!;
        await hapusHAPUS('Jadwal piket tidak ditemukan');
        expect(toast.success).toHaveBeenCalledWith('Jadwal Piket berhasil dihapus!');
    });

    it('impor Excel piket dan daftar guru kosong', async () => {
        api.daftarPiket!.mockImplementation(() => ok([]));
        await tampilkan(<PiketIndex />);
        expect(screen.getByText('Belum ada jadwal piket.')).toBeInTheDocument();
        api.buatPiket!.mockImplementation(() => ok({}));
        await importExcel([
            { Tanggal: '', 'Petugas Piket': 'A' },
            { Tanggal: '2026-08-05', 'Petugas Piket': 'Tidak Ada' },
            { Tanggal: '2026-08-05', 'Petugas Piket': 'rina simanjuntak', Keterangan: 'Sore' },
        ]);
        expect(api.buatPiket).toHaveBeenCalledWith({ tanggal: '2026-08-05', guru_id: 'g2', keterangan: 'Sore' });
        expect(toast.error).toHaveBeenCalledWith('Baris 2: Tanggal dan Petugas Piket wajib diisi · Baris 3: Petugas "Tidak Ada" tidak ditemukan', { duration: 6000 });
        await importExcel([{ Tanggal: '' }]);
        expect(api.daftarPiket).toHaveBeenCalledTimes(2);

        api.opsiGuru!.mockRejectedValueOnce(new Error('x'));
        aksi('Tambah Data');
        await tunggu();
        expect(screen.getByText('Belum ada data guru yang bisa dipilih.')).toBeInTheDocument();
    });
});

describe('Jadwal Upacara', () => {
    beforeEach(() => {
        api.daftarUpacara!.mockImplementation(() => ok(UPACARA));
    });

    it('menampilkan upacara, ekspor, dan template', async () => {
        await tampilkan(<UpacaraIndex />);
        expect(screen.getByRole('heading', { name: 'Jadwal Upacara' })).toBeInTheDocument();
        expect(screen.queryByLabelText('Tahun Ajaran')).not.toBeInTheDocument();
        expect(screen.getAllByRole('row')).toHaveLength(3);
        expect(within(screen.getAllByRole('row')[2]!).getByText('-')).toBeInTheDocument();
        ubah('Cari tanggal, nama, atau tugas', 'pembina');
        expect(screen.getAllByRole('row')).toHaveLength(2);
        ubah('Cari tanggal, nama, atau tugas', '');
        aksi('Export Excel');
        expect(ekspor.mock.calls[0]![0][0]).toEqual(expect.objectContaining({ 'Petugas Upacara': 'Hotman Pardede', Tugas: 'Pembina', Keterangan: 'HUT RI' }));
        expect(ekspor.mock.calls[0]![0][1]).toEqual(expect.objectContaining({ 'Petugas Upacara': '-', Keterangan: '-' }));
        unduhTemplate();
        expect(template).toHaveBeenCalledWith(expect.objectContaining({ headers: ['Tanggal', 'Petugas Upacara', 'Tugas', 'Keterangan'] }));
    });

    it('menambah, mengubah, menghapus, dan impor upacara', async () => {
        await tampilkan(<UpacaraIndex />);
        aksi('Tambah Data');
        await tunggu();
        ubah(/Tanggal Upacara/, '2026-08-24');
        ubah(/Petugas Upacara/, 'g1');
        ubah(/Tugas/, 'Doa');
        ubah('Keterangan', 'Senin');
        api.buatUpacara!.mockImplementationOnce(() => ok({}));
        await klik('Simpan');
        expect(api.buatUpacara).toHaveBeenCalledWith({ tanggal: '2026-08-24', guru_id: 'g1', keterangan: 'Senin', tugas: 'Doa' });

        await menuBaris('- 2026-08-10', 'Edit');
        expect(screen.getByLabelText(/Petugas Upacara/)).toHaveValue('');
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));

        await menuBaris('- 2026-08-10', 'Hapus');
        expect(screen.getByText(/Menghapus jadwal tanggal/)).toHaveTextContent('dengan petugas -');
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        await menuBaris('Hotman Pardede 2026-08-17', 'Hapus');
        expect(screen.getByText(/Menghapus jadwal tanggal/)).toHaveTextContent('dengan petugas Hotman Pardede');
        api.__hapus = api.hapusUpacara!;
        await hapusHAPUS('Jadwal upacara tidak ditemukan');

        api.buatUpacara!.mockImplementation(() => ok({}));
        await importExcel([
            { Tanggal: '2026-08-17', 'Petugas Upacara': 'Hotman Pardede' },
            { Tanggal: '2026-08-17', 'Petugas Upacara': 'Hotman Pardede', Tugas: 'Pemimpin' },
        ]);
        expect(api.buatUpacara).toHaveBeenLastCalledWith({ tanggal: '2026-08-17', guru_id: 'g1', keterangan: null, tugas: 'Pemimpin' });
        expect(toast.error).toHaveBeenCalledWith('Baris 2: Tanggal, Petugas Upacara, dan Tugas wajib diisi', { duration: 6000 });
    });
});

describe('Pengumuman', () => {
    beforeEach(() => {
        api.daftarPengumuman!.mockImplementation(() => ok(PENGUMUMAN));
    });

    it('menampilkan, mencari, detail, ekspor, dan template', async () => {
        await tampilkan(<PengumumanIndex />);
        expect(screen.getByRole('heading', { name: 'Manajemen Pengumuman' })).toBeInTheDocument();
        ubah('Cari judul atau isi pengumuman', 'libur');
        expect(screen.getAllByRole('row')).toHaveLength(2);
        ubah('Cari judul atau isi pengumuman', 'zzz');
        expect(screen.getByText('Tidak ada pengumuman yang cocok')).toBeInTheDocument();
        ubah('Cari judul atau isi pengumuman', '');

        await menuBaris('Libur Semester', 'Detail');
        expect(screen.getByRole('dialog', { name: 'Detail Pengumuman' })).toHaveTextContent('Dibuat oleh: Tata Usaha');
        fireEvent.click(screen.getAllByRole('button', { name: 'Tutup' })[0]!);
        await menuBaris('Rapat Guru', 'Detail');
        expect(screen.getByRole('dialog', { name: 'Detail Pengumuman' })).toHaveTextContent('Berlaku sampai: - · Dibuat oleh: -');
        fireEvent.click(screen.getAllByRole('button', { name: 'Tutup' })[1]!);
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

        aksi('Export Excel');
        expect(ekspor.mock.calls[0]![0]).toEqual([
            { No: 1, Judul: 'Libur Semester', Isi: 'Sekolah libur.', 'Tanggal Berakhir': '2026-12-31' },
            { No: 2, Judul: 'Rapat Guru', Isi: '-', 'Tanggal Berakhir': '-' },
        ]);
        unduhTemplate();
        expect(template).toHaveBeenCalledWith(expect.objectContaining({ fileName: 'template-import-pengumuman' }));
    });

    it('menambah, mengubah, menghapus, dan impor', async () => {
        api.daftarPengumuman!.mockImplementationOnce(() => ok([]));
        await tampilkan(<PengumumanIndex />);
        expect(screen.getByText(/Belum ada data pengumuman/)).toBeInTheDocument();
        aksi('Tambah Data');
        ubah(/Judul Pengumuman/, 'Ujian');
        ubah(/Isi Pengumuman/, 'Ujian mulai Senin.');
        ubah('Tanggal Berakhir', '2026-12-20');
        ubah('Tanggal Berakhir', '');
        api.buatPengumuman!.mockImplementationOnce(() => ok({}));
        await klik('Simpan');
        expect(api.buatPengumuman).toHaveBeenCalledWith({ judul: 'Ujian', isi: 'Ujian mulai Senin.', tanggal_berakhir: null });
        expect(toast.success).toHaveBeenCalledWith('Pengumuman baru berhasil dipublikasikan!');

        await menuBaris('Libur Semester', 'Edit');
        expect(screen.getByLabelText('Tanggal Berakhir')).toHaveValue('2026-12-31');
        api.ubahPengumuman!.mockRejectedValueOnce(new Error('x'));
        await klik('Simpan');
        expect(toast.error).toHaveBeenCalledWith('Gagal menyimpan pengumuman.');
        api.ubahPengumuman!.mockImplementationOnce(() => ok({}));
        await klik('Simpan');
        expect(toast.success).toHaveBeenCalledWith('Pengumuman berhasil diperbarui!');

        await menuBaris('Rapat Guru', 'Edit');
        expect(screen.getByLabelText(/Isi Pengumuman/)).toHaveValue('');
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));

        await menuBaris('Rapat Guru', 'Hapus');
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        await menuBaris('Rapat Guru', 'Hapus');
        fireEvent.change(screen.getByPlaceholderText('Rapat Guru'), { target: { value: 'Rapat Guru' } });
        api.hapusPengumuman!.mockRejectedValueOnce(new Error('x'));
        await klik('Tetap Hapus');
        expect(toast.error).toHaveBeenCalledWith('Gagal menghapus pengumuman.');
        api.hapusPengumuman!.mockImplementationOnce(() => ok(null));
        await klik('Tetap Hapus');
        expect(toast.success).toHaveBeenCalledWith('Pengumuman dihapus!');

        api.buatPengumuman!.mockImplementation(() => ok({}));
        await importExcel([{ Judul: 'A' }, { Judul: 'B', Isi: 'Isi B', 'Tanggal Berakhir': '2026-12-31' }, { Judul: 'C', Isi: 'Isi C' }]);
        expect(api.buatPengumuman).toHaveBeenCalledWith({ judul: 'B', isi: 'Isi B', tanggal_berakhir: '2026-12-31' });
        expect(api.buatPengumuman).toHaveBeenCalledWith({ judul: 'C', isi: 'Isi C', tanggal_berakhir: null });
        const sebelum = api.daftarPengumuman!.mock.calls.length;
        await importExcel([{ Judul: '' }]);
        expect(api.daftarPengumuman!.mock.calls.length).toBe(sebelum);
    });
});

describe('Arsip Surat', () => {
    beforeEach(() => {
        api.daftarArsip!.mockImplementation(() => ok(ARSIP));
    });

    it('menampilkan arsip, revisi, dan surat BK; ekspor; import tidak tersedia', async () => {
        await tampilkan(<ArsipSuratIndex />);
        expect(screen.getByRole('heading', { name: 'Arsip Surat' })).toBeInTheDocument();
        expect(screen.getByText('Revisi dari 001/SMK/2026')).toBeInTheDocument();
        expect(screen.getByText('Sudah direvisi')).toBeInTheDocument();
        expect(screen.getByText(/Surat dari menu BK/)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Lihat file' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Aksi BK/001' })).not.toBeInTheDocument();

        ubah('Cari nomor surat, judul, atau file', 'revisi');
        expect(screen.getAllByRole('row')).toHaveLength(2);
        ubah('Cari nomor surat, judul, atau file', 'zzz');
        expect(screen.getByText('Tidak ada arsip surat yang cocok')).toBeInTheDocument();
        ubah('Cari nomor surat, judul, atau file', '');

        aksi('Export Excel');
        expect(ekspor.mock.calls[0]![0].map((r: Record<string, unknown>) => r['File Surat'])).toEqual(['edaran-revisi.pdf', '-', 'Surat dari menu BK']);
        aksi(/Import Excel/);
        expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('Import Excel tidak tersedia'), { duration: 6000 });
    });

    it('membuka, mengunduh, dan mengunggah revisi (arsip lama tidak diubah)', async () => {
        const buka = vi.spyOn(window, 'open').mockImplementation(() => null);
        await tampilkan(<ArsipSuratIndex />);
        fireEvent.click(screen.getByRole('button', { name: 'edaran-revisi.pdf' }));
        expect(buka).toHaveBeenLastCalledWith('/academic/api/arsip-surat/a2/berkas', '_blank', 'noopener');
        await menuBaris('001a/SMK/2026', 'Unduh');
        expect(buka).toHaveBeenLastCalledWith('/academic/api/arsip-surat/a2/berkas?unduh=1', '_self', 'noopener');
        await menuBaris('001/SMK/2026', 'Lihat');
        expect(buka).toHaveBeenLastCalledWith('/academic/api/arsip-surat/a1/berkas', '_blank', 'noopener');

        fireEvent.click(screen.getByRole('button', { name: 'Aksi 001/SMK/2026' }));
        expect(screen.queryByRole('menuitem', { name: 'Unggah Revisi' })).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Aksi 001/SMK/2026' }));

        await menuBaris('001a/SMK/2026', 'Unggah Revisi');
        expect(screen.getByRole('dialog', { name: 'Unggah Revisi Arsip Surat' })).toHaveTextContent('Arsip 001a/SMK/2026 tidak diubah');
        expect(screen.getByLabelText(/Judul \/ Perihal/)).toHaveValue('Edaran Ujian');
        expect(screen.getByLabelText('Kategori')).toHaveValue('Edaran');
        ubah(/Nomor Surat/, '001b/SMK/2026');
        ubah(/Tanggal Surat/, '2026-12-16');
        await klik('Simpan');
        expect(toast.error).toHaveBeenCalledWith('Harap unggah file surat terlebih dahulu!');

        const file = new File(['%PDF'], 'revisi.pdf', { type: 'application/pdf' });
        fireEvent.change(screen.getByLabelText(/Unggah File Surat/), { target: { files: [file] } });
        api.buatArsip!.mockRejectedValueOnce(galat('Nomor surat sudah dipakai'));
        await klik('Simpan');
        expect(toast.error).toHaveBeenCalledWith('Nomor surat sudah dipakai');
        api.buatArsip!.mockImplementationOnce(() => ok({}));
        await klik('Simpan');
        expect(api.buatArsip).toHaveBeenLastCalledWith({
            nomor_surat: '001b/SMK/2026',
            judul: 'Edaran Ujian',
            kategori: 'Edaran',
            tanggal_surat: '2026-12-16',
            menggantikan_id: 'a2',
            file,
        });
        expect(toast.success).toHaveBeenCalledWith('Arsip surat berhasil disimpan!');
    });

    it('menambah arsip baru', async () => {
        api.daftarArsip!.mockImplementationOnce(() => ok([]));
        await tampilkan(<ArsipSuratIndex />);
        expect(screen.getByText(/Belum ada arsip surat/)).toBeInTheDocument();
        aksi('Tambah Data');
        expect(screen.getByText(/tidak bisa diubah atau dihapus/)).toBeInTheDocument();
        expect(screen.getByLabelText('Kategori')).toHaveValue('');
        ubah(/Nomor Surat/, '002/SMK/2026');
        ubah(/Judul \/ Perihal/, 'Undangan Rapat');
        ubah(/Tanggal Surat/, '2026-12-16');
        ubah('Kategori', 'Undangan');
        expect(screen.getByLabelText('Kategori')).toHaveValue('Undangan');
        fireEvent.change(screen.getByLabelText(/Unggah File Surat/), { target: { files: [] } });
        await klik('Simpan');
        expect(toast.error).toHaveBeenCalledWith('Harap unggah file surat terlebih dahulu!');
        const file = new File(['%PDF'], 'undangan.pdf', { type: 'application/pdf' });
        fireEvent.change(screen.getByLabelText(/Unggah File Surat/), { target: { files: [file] } });
        api.buatArsip!.mockImplementationOnce(() => ok({}));
        await klik('Simpan');
        expect(api.buatArsip).toHaveBeenCalledWith(expect.objectContaining({ nomor_surat: '002/SMK/2026', kategori: 'Undangan', menggantikan_id: null, file }));
    });
});

describe('Detail pengumuman (semua peran)', () => {
    it('menampilkan isi, pembuat, dan masa berlaku', async () => {
        await tampilkan(<PengumumanShow pengumuman={{ ...PENGUMUMAN[0]!, created_at: '2026-12-01 08:00:00' }} />);
        expect(screen.getByRole('heading', { name: 'Libur Semester' })).toBeInTheDocument();
        expect(screen.getByText('Oleh: Tata Usaha')).toBeInTheDocument();
        expect(screen.getByText('Dibuat: 2026-12-01')).toBeInTheDocument();
        expect(screen.getByText('Berlaku s.d. 2026-12-31')).toBeInTheDocument();
        cleanup();

        await tampilkan(<PengumumanShow pengumuman={PENGUMUMAN[1]!} />);
        expect(screen.getByText('Dibuat: -')).toBeInTheDocument();
        expect(screen.queryByText(/Berlaku s.d./)).not.toBeInTheDocument();
        expect(screen.getByText('Tidak ada rincian isi pengumuman.')).toBeInTheDocument();
    });
});
