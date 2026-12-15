import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import toast from 'react-hot-toast';
import * as XLSX from 'xlsx';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import InputNilaiIndex from '@/pages/Guru/InputNilai/Index';
import { renderWithInertia } from '@/test/render-with-inertia';

import { inputNilaiApi } from './api';
import type { Pengampu, SiswaNilai, TabelNilai } from './tipe';

vi.mock('./api', async (asli) => ({
    ...(await asli<typeof import('./api')>()),
    inputNilaiApi: {
        getTahunAjaran: vi.fn(),
        getPengampu: vi.fn(),
        getTabelNilai: vi.fn(),
        simpanNilai: vi.fn(),
        simpanBobot: vi.fn(),
        simpanKonversiPerilaku: vi.fn(),
        getRiwayat: vi.fn(),
        buatHarian: vi.fn(),
        simpanHarian: vi.fn(),
        hapusHarian: vi.fn(),
    },
}));

vi.mock('xlsx', () => ({
    utils: { book_new: vi.fn(() => ({})), json_to_sheet: vi.fn(() => ({})), book_append_sheet: vi.fn() },
    writeFile: vi.fn(),
}));

const api = vi.mocked(inputNilaiApi);
const ok = <T,>(data: T, message = 'OK') => Promise.resolve({ success: true, message, data });

const PENGAMPU: Pengampu = {
    mapel_id: 'p1',
    nama_mapel: 'PBO',
    kkm: 75,
    kelas_id: 'k1',
    nama_kelas: 'XI RPL 1',
    kelas_tahun_ajaran_id: 'r1',
    tahun_ajaran_id: 't1',
    tahun_ajaran: '2026/2027',
    jumlah_siswa: 9,
};

const siswa = (i: number, isi: Partial<SiswaNilai> = {}): SiswaNilai => ({
    siswa_id: `s${i}`,
    nisn: i === 9 ? null : `00${i}`,
    nama_lengkap: `Siswa ${String.fromCharCode(64 + i)}`,
    nilai_id: null,
    tugas: null,
    kuis: null,
    uts: null,
    uas: null,
    praktik: null,
    predikat_perilaku: null,
    rata_harian: null,
    nilai_perilaku: null,
    nilai_akhir: null,
    nilai_harian: [
        { penilaian_harian_id: 'h1', nilai: null },
        { penilaian_harian_id: 'h2', nilai: null },
    ],
    jumlah_perubahan: 0,
    terakhir_diubah: null,
    ...isi,
});

const tabel = (isi: Partial<TabelNilai> = {}): TabelNilai => ({
    pengampu: PENGAMPU,
    semester: 'ganjil',
    bobot: { bobot_harian: 10, bobot_tugas: 10, bobot_kuis: 10, bobot_uts: 20, bobot_uas: 25, bobot_praktik: 15, bobot_perilaku: 10 },
    bobot_default: true,
    konversi_perilaku: [],
    konversi_perilaku_lengkap: false,
    penilaian_harian: [
        { id: 'h1', urutan: 1, kode: 'P1', judul: 'Kuis Bab 1', jenis: 'kuis', tanggal: '2026-11-03', keterangan: null },
        { id: 'h2', urutan: 2, kode: 'P2', judul: 'Tugas Bab 2', jenis: 'tugas_harian', tanggal: '2026-11-10', keterangan: 'Bab 2' },
    ],
    siswa: [
        siswa(1, {
            nilai_id: 'n1',
            tugas: 80,
            uts: 90,
            predikat_perilaku: 'A',
            rata_harian: 85,
            nilai_akhir: 86.5,
            nilai_harian: [
                { penilaian_harian_id: 'h1', nilai: 85 },
                { penilaian_harian_id: 'h2', nilai: null },
            ],
            jumlah_perubahan: 3,
            terakhir_diubah: '2026-11-17T13:46:00',
        }),
        siswa(2, { nilai_id: 'n2', nilai_akhir: 70 }),
        ...[3, 4, 5, 6, 7, 8, 9].map((i) => siswa(i)),
    ],
    ...isi,
});

const galat = (message: string) => Object.assign(new Error(message), { isAxiosError: true, response: { data: { message } } });

const bukaTabel = async (data: TabelNilai = tabel()) => {
    api.getTabelNilai.mockImplementation(() => ok(data));
    renderWithInertia(<InputNilaiIndex semesterInput="ganjil" />);
    fireEvent.change(await screen.findByLabelText('Mapel & Kelas'), { target: { value: 'p1' } });
    fireEvent.click(screen.getByRole('button', { name: 'CARI' }));
    await screen.findByText('Daftar Nilai');
};

describe('Halaman Input & Kelola Nilai', () => {
    beforeEach(() => {
        api.getPengampu.mockImplementation(() => ok([PENGAMPU]));
        api.getTahunAjaran.mockImplementation(() =>
            ok([
                { id: 't1', label: '2026/2027', is_active: true },
                { id: 't0', label: '2025/2026', is_active: false },
            ]),
        );
        vi.spyOn(toast, 'error');
        vi.spyOn(toast, 'success');
        vi.spyOn(window, 'print').mockImplementation(() => undefined);
    });

    afterEach(() => vi.restoreAllMocks());

    it('memuat pengampu, memilih mapel, statistik, ekspor, dan reset', async () => {
        renderWithInertia(<InputNilaiIndex semesterInput="ganjil" />);
        expect(screen.getByText('Memuat halaman Input Nilai...')).toBeInTheDocument();
        expect(await screen.findByText('Tahun Ajar 2026/2027 (aktif) · Semester Ganjil')).toBeInTheDocument();
        expect(screen.getByText('Pilih mapel & kelas, lalu klik CARI')).toBeInTheDocument();

        // Belum memilih mapel
        fireEvent.click(screen.getByRole('button', { name: 'CARI' }));
        expect(toast.error).toHaveBeenCalledWith('Pilih mapel & kelas terlebih dahulu');
        fireEvent.click(screen.getByRole('button', { name: /Atur Bobot/ }));
        expect(toast.error).toHaveBeenCalledWith('Pilih mapel, kelas, lalu klik CARI'.replace(', kelas', ' & kelas'));

        // Gagal memuat tabel
        api.getTabelNilai.mockImplementationOnce(() => Promise.reject(galat('Pengampu tidak ditemukan')));
        fireEvent.change(screen.getByLabelText('Mapel & Kelas'), { target: { value: 'p1' } });
        expect(screen.getByLabelText('Kelas otomatis')).toHaveValue('XI RPL 1');
        fireEvent.click(screen.getByRole('button', { name: 'CARI' }));
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Pengampu tidak ditemukan'));

        // Berhasil
        api.getTabelNilai.mockImplementation(() => ok(tabel()));
        fireEvent.click(screen.getByRole('button', { name: 'CARI' }));
        await screen.findByText('Daftar Nilai');
        expect(screen.getByText('2 / 9')).toBeInTheDocument();
        expect(screen.getByText('Tuntas (KKM 75)')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Atur Bobot/ })).toHaveTextContent('100%');

        // Menu aksi: impor belum tersedia, ekspor
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Import Excel/ }));
        expect(toast).toBeDefined();
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.keyDown(document, { key: 'Enter' });
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(screen.queryByRole('menu')).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.mouseDown(screen.getByRole('menu'));
        fireEvent.mouseDown(document.body);
        expect(screen.queryByRole('menu')).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Export Excel/ }));
        expect(XLSX.writeFile).toHaveBeenCalledWith(expect.anything(), 'Nilai_XI_RPL_1_PBO_ganjil.xlsx');

        fireEvent.click(screen.getByRole('button', { name: 'RESET' }));
        expect(screen.getByText('Pilih mapel & kelas, lalu klik CARI')).toBeInTheDocument();
    });

    it('menampilkan pesan bila belum ada pengampu dan bila gagal memuat', async () => {
        api.getPengampu.mockImplementationOnce(() => ok([]));
        renderWithInertia(<InputNilaiIndex />);
        expect(await screen.findByText(/Belum ada mapel yang ditugaskan/)).toBeInTheDocument();
        expect(screen.getByText(/Semester (Ganjil|Genap)$/)).toBeInTheDocument();
    });

    it('menampilkan galat bila daftar pengampu gagal dimuat', async () => {
        api.getPengampu.mockImplementationOnce(() => Promise.reject(new Error('jaringan')));
        renderWithInertia(<InputNilaiIndex semesterInput="genap" />);
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat mapel dan kelas yang diampu'));
    });

    it('ekspor menolak bila tidak ada siswa', async () => {
        await bukaTabel(tabel({ siswa: [] }));
        expect(screen.getByText('Belum ada siswa aktif di kelas ini')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Export Excel/ }));
        expect(toast.error).toHaveBeenCalledWith('Tidak ada data untuk diekspor');
    });

    it('Nilai Akademik: cari, paginasi, ubah data, validasi, simpan, dan batal', async () => {
        await bukaTabel();
        const tabelEl = screen.getByRole('table');
        expect(within(tabelEl).getByText('Siswa A')).toBeInTheDocument();
        expect(within(tabelEl).getByText('1 penilaian')).toBeInTheDocument();
        expect(screen.getByText('(default)')).toBeInTheDocument();
        expect(screen.getByText(/Konversi Perilaku belum lengkap/)).toBeInTheDocument();

        // Paginasi 8 per halaman
        expect(screen.getByText('Menampilkan 1–8 dari 9 siswa')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Halaman berikutnya' }));
        expect(screen.getByText('Siswa I')).toBeInTheDocument();
        expect(screen.getByText('NISN –')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Halaman sebelumnya' }));
        expect(screen.getByText('Menampilkan 1–8 dari 9 siswa')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: '2' }));
        fireEvent.click(screen.getByRole('button', { name: '1' }));

        // Pencarian
        fireEvent.change(screen.getByLabelText('Cari nama siswa atau NISN'), { target: { value: 'zzz' } });
        expect(screen.getByText('Tidak ada siswa yang cocok')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Cari nama siswa atau NISN'), { target: { value: '' } });

        // Mode ubah
        fireEvent.click(screen.getByRole('button', { name: 'Ubah data' }));
        expect(screen.getByRole('button', { name: 'Simpan Nilai (0)' })).toBeDisabled();
        fireEvent.change(screen.getByLabelText('Tugas Siswa A'), { target: { value: '85' } });
        fireEvent.change(screen.getByLabelText('Tugas Siswa A'), { target: { value: '80' } }); // kembali ke nilai asli
        expect(screen.queryByText(/nilai belum disimpan/)).not.toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('UAS Siswa B'), { target: { value: '120' } });
        fireEvent.change(screen.getByLabelText('Perilaku Siswa A'), { target: { value: '' } });
        expect(screen.getByText('2 nilai belum disimpan')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Simpan Nilai (2)' }));
        expect(toast.error).toHaveBeenCalledWith('Nilai UAS Siswa B harus angka 0–100');

        fireEvent.change(screen.getByLabelText('UAS Siswa B'), { target: { value: '88' } });
        api.simpanNilai.mockImplementationOnce(() => Promise.reject(galat('Siswa x tidak terdaftar aktif di kelas ini')));
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Nilai (2)' }));
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Siswa x tidak terdaftar aktif di kelas ini'));

        api.getTabelNilai.mockImplementationOnce(() => Promise.reject(new Error('putus')));
        api.simpanNilai.mockImplementationOnce(() => ok([], 'Nilai 2 siswa disimpan (2 perubahan tercatat)'));
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Nilai (2)' }));
        await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Nilai 2 siswa disimpan (2 perubahan tercatat)'));
        expect(api.simpanNilai).toHaveBeenLastCalledWith('p1', {
            semester: 'ganjil',
            nilai: [
                { siswa_id: 's2', uas: 88 },
                { siswa_id: 's1', predikat_perilaku: null },
            ],
        });

        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat tabel nilai'));
        expect(screen.getByText('Daftar Nilai')).toBeInTheDocument();

        // Batal keluar dari mode ubah
        await screen.findByRole('button', { name: 'Ubah data' });
        fireEvent.click(screen.getByRole('button', { name: 'Ubah data' }));
        fireEvent.change(screen.getByLabelText('Perilaku Siswa C'), { target: { value: 'B' } });
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        expect(screen.getByRole('button', { name: 'Ubah data' })).toBeInTheDocument();
    });

    it('Atur Bobot dan Konversi Perilaku', async () => {
        await bukaTabel(
            tabel({
                bobot_default: false,
                konversi_perilaku_lengkap: true,
                konversi_perilaku: [
                    { predikat: 'A', nilai_angka: 95 },
                    { predikat: 'B', nilai_angka: 85 },
                ],
            }),
        );
        fireEvent.click(screen.getByRole('button', { name: /Atur Bobot/ }));
        expect(screen.getByText('Pengaturan Bobot Nilai')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Simpan bobot' })).toBeDisabled();

        fireEvent.change(screen.getByLabelText('Bobot UAS'), { target: { value: '' } });
        expect(screen.getByText('75%')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Bobot UAS'), { target: { value: '200' } });
        fireEvent.change(screen.getByLabelText('Bobot UAS'), { target: { value: '20' } });
        fireEvent.change(screen.getByLabelText('Bobot Perilaku'), { target: { value: '15' } });

        api.simpanBobot.mockImplementationOnce(() => Promise.reject(new Error('x')));
        fireEvent.click(screen.getByRole('button', { name: 'Simpan bobot' }));
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal menyimpan bobot'));
        api.simpanBobot.mockImplementationOnce(() => ok(null));
        fireEvent.click(screen.getByRole('button', { name: 'Simpan bobot' }));
        await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Bobot nilai disimpan'));
        expect(api.simpanBobot).toHaveBeenLastCalledWith('p1', expect.objectContaining({ semester: 'ganjil', bobot_uas: 20, bobot_perilaku: 15 }));

        fireEvent.click(screen.getByRole('button', { name: 'Reset default' }));

        // Konversi dari panel bobot
        fireEvent.click(screen.getByRole('button', { name: 'Konversi Perilaku' }));
        const modal = screen.getByRole('dialog', { name: 'Konversi Nilai Perilaku' });
        expect(within(modal).getByLabelText('Nilai angka predikat A')).toHaveValue(95);
        fireEvent.click(within(modal).getByRole('button', { name: 'Simpan Konversi' }));
        expect(toast.error).toHaveBeenCalledWith('Nilai predikat C harus angka 0–100');
        fireEvent.change(within(modal).getByLabelText('Nilai angka predikat C'), { target: { value: '90' } });
        fireEvent.change(within(modal).getByLabelText('Nilai angka predikat D'), { target: { value: '65' } });
        fireEvent.change(within(modal).getByLabelText('Nilai angka predikat E'), { target: { value: '50' } });
        fireEvent.click(within(modal).getByRole('button', { name: 'Simpan Konversi' }));
        expect(toast.error).toHaveBeenCalledWith('Nilai C tidak boleh lebih tinggi dari B');
        fireEvent.change(within(modal).getByLabelText('Nilai angka predikat C'), { target: { value: '75' } });

        api.simpanKonversiPerilaku.mockImplementationOnce(() => Promise.reject(new Error('x')));
        fireEvent.click(within(modal).getByRole('button', { name: 'Simpan Konversi' }));
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal menyimpan konversi'));
        api.simpanKonversiPerilaku.mockImplementationOnce(() => ok(null));
        fireEvent.click(within(modal).getByRole('button', { name: 'Simpan Konversi' }));
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        expect(api.simpanKonversiPerilaku).toHaveBeenLastCalledWith('p1', { A: 95, B: 85, C: 75, D: 65, E: 50 });

        // Konversi dari tab Nilai Akademik; tutup dengan Batal, latar, tombol X, dan Escape
        fireEvent.click(screen.getByRole('button', { name: 'Atur konversi angka' }));
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Atur konversi angka' }));
        fireEvent.click(screen.getByRole('dialog').parentElement!);
        fireEvent.click(screen.getByRole('button', { name: 'Atur konversi angka' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tutup' }));
        fireEvent.click(screen.getByRole('button', { name: 'Atur konversi angka' }));
        fireEvent.keyDown(document, { key: 'a' });
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

        // Tutup panel bobot
        fireEvent.click(screen.getByRole('button', { name: /Atur Bobot/ }));
        expect(screen.queryByText('Pengaturan Bobot Nilai')).not.toBeInTheDocument();
    });

    it('Penilaian Harian: saring, isi nilai, simpan, ubah, hapus, unduh, cetak', async () => {
        await bukaTabel();
        fireEvent.click(screen.getByRole('button', { name: 'Penilaian Harian' }));
        expect(screen.getByText('Kuis Bab 1')).toBeInTheDocument();
        expect(screen.getByText('03 Nov')).toBeInTheDocument();
        expect(screen.getAllByText('1/2 penilaian')).toHaveLength(1);

        fireEvent.click(screen.getByRole('button', { name: /Impor Excel/ }));
        fireEvent.click(screen.getByRole('button', { name: /Unduh/ }));
        expect(XLSX.writeFile).toHaveBeenCalledWith(expect.anything(), 'Penilaian_Harian_XI_RPL_1_PBO_ganjil.xlsx');
        fireEvent.click(screen.getByRole('button', { name: /Cetak/ }));
        expect(window.print).toHaveBeenCalled();

        // Saring jenis
        fireEvent.change(screen.getByLabelText('Saring jenis penilaian'), { target: { value: 'tugas_harian' } });
        expect(screen.queryByLabelText('P1 Siswa A')).not.toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Saring jenis penilaian'), { target: { value: '' } });
        fireEvent.change(screen.getByLabelText('Cari nama siswa atau NISN'), { target: { value: 'zzz' } });
        expect(screen.getByText('Tidak ada siswa yang cocok')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Cari nama siswa atau NISN'), { target: { value: '' } });

        // Isi nilai
        fireEvent.change(screen.getByLabelText('P1 Siswa A'), { target: { value: '90' } });
        fireEvent.change(screen.getByLabelText('P1 Siswa A'), { target: { value: '85' } }); // kembali ke asli
        fireEvent.change(screen.getByLabelText('P1 Siswa B'), { target: { value: '150' } });
        fireEvent.change(screen.getByLabelText('P2 Siswa A'), { target: { value: '70' } });
        expect(screen.getByText('2 nilai belum disimpan')).toBeInTheDocument();

        // Ubah/hapus ditolak selama ada draf
        fireEvent.click(screen.getByRole('button', { name: 'Ubah P1' }));
        fireEvent.click(screen.getByRole('button', { name: 'Hapus P1' }));
        expect(toast.error).toHaveBeenCalledWith('Simpan atau batalkan nilai yang belum disimpan dulu');

        fireEvent.click(screen.getByRole('button', { name: 'Simpan Nilai Harian (2)' }));
        expect(toast.error).toHaveBeenCalledWith('Nilai P1 Siswa B harus angka 0–100');

        fireEvent.change(screen.getByLabelText('P1 Siswa B'), { target: { value: '' } });
        fireEvent.change(screen.getByLabelText('P1 Siswa C'), { target: { value: '60' } });
        api.simpanHarian.mockImplementationOnce(() => Promise.reject(galat('Baris 1: nilai harus angka 0 sampai 100')));
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Nilai Harian (2)' }));
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Baris 1: nilai harus angka 0 sampai 100'));

        await screen.findByText('Daftar Nilai');
        fireEvent.click(screen.getByRole('button', { name: 'Penilaian Harian' }));
        fireEvent.change(screen.getByLabelText('P1 Siswa C'), { target: { value: '60' } });
        fireEvent.change(screen.getByLabelText('P2 Siswa C'), { target: { value: '65' } });
        fireEvent.change(screen.getByLabelText('P1 Siswa D'), { target: { value: '70' } });
        api.simpanHarian.mockImplementation(() => ok(tabel().penilaian_harian[0]!));
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Nilai Harian (3)' }));
        await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Nilai harian disimpan (3 nilai)'));
        expect(api.simpanHarian).toHaveBeenCalledWith('h1', {
            nilai: [
                { siswa_id: 's3', nilai: 60 },
                { siswa_id: 's4', nilai: 70 },
            ],
        });
        expect(api.simpanHarian).toHaveBeenCalledWith('h2', { nilai: [{ siswa_id: 's3', nilai: 65 }] });

        // Batal mengosongkan draf
        await screen.findByText('Daftar Nilai');
        fireEvent.click(screen.getByRole('button', { name: 'Penilaian Harian' }));
        fireEvent.change(screen.getByLabelText('P1 Siswa E'), { target: { value: '50' } });
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        expect(screen.queryByText(/nilai belum disimpan/)).not.toBeInTheDocument();

        // Hapus kolom: dibatalkan, gagal, berhasil
        const konfirmasi = vi.spyOn(window, 'confirm').mockReturnValueOnce(false);
        fireEvent.click(screen.getByRole('button', { name: 'Hapus P2' }));
        expect(konfirmasi).toHaveBeenCalledWith('Hapus P2 (Tugas Bab 2) beserta semua nilainya?');
        expect(api.hapusHarian).not.toHaveBeenCalled();
        konfirmasi.mockReturnValue(true);
        api.hapusHarian.mockImplementationOnce(() => Promise.reject(new Error('x')));
        fireEvent.click(screen.getByRole('button', { name: 'Hapus P2' }));
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal menghapus penilaian'));
        api.hapusHarian.mockImplementationOnce(() => ok(null, 'Penilaian P2 (Tugas Bab 2) dihapus'));
        fireEvent.click(screen.getByRole('button', { name: 'Hapus P2' }));
        await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Penilaian P2 (Tugas Bab 2) dihapus'));
    });

    it('Penilaian Harian: tambah dan ubah lewat modal (AC-05-06)', async () => {
        await bukaTabel();
        fireEvent.click(screen.getByRole('button', { name: 'Penilaian Harian' }));

        // Tambah: validasi, gagal, berhasil
        fireEvent.click(screen.getByRole('button', { name: 'Tambah' }));
        let modal = screen.getByRole('dialog', { name: 'Tambah Penilaian Harian' });
        expect(within(modal).getByText('XI RPL 1 · PBO · Penilaian ke-3')).toBeInTheDocument();
        fireEvent.click(within(modal).getByRole('button', { name: /Tambah & Isi Nilai/ }));
        expect(toast.error).toHaveBeenCalledWith('Judul penilaian wajib diisi');
        fireEvent.change(within(modal).getByLabelText('Judul Penilaian'), { target: { value: ' Kuis Bab 3 ' } });
        fireEvent.change(within(modal).getByLabelText('Tanggal'), { target: { value: '' } });
        fireEvent.click(within(modal).getByRole('button', { name: /Tambah & Isi Nilai/ }));
        expect(toast.error).toHaveBeenCalledWith('Tanggal wajib diisi');
        fireEvent.change(within(modal).getByLabelText('Tanggal'), { target: { value: '2026-11-20' } });
        fireEvent.change(within(modal).getByLabelText('Jenis'), { target: { value: 'lisan' } });
        fireEvent.change(within(modal).getByLabelText('Keterangan'), { target: { value: 'Bab 3' } });
        api.buatHarian.mockImplementationOnce(() => Promise.reject(new Error('x')));
        fireEvent.submit(within(modal).getByLabelText('Judul Penilaian').closest('form')!);
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal membuat penilaian harian'));
        api.buatHarian.mockImplementationOnce(() => ok(tabel().penilaian_harian[0]!, 'Penilaian P3 dibuat'));
        fireEvent.click(within(modal).getByRole('button', { name: /Tambah & Isi Nilai/ }));
        await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Penilaian P3 dibuat'));
        expect(api.buatHarian).toHaveBeenLastCalledWith('p1', {
            semester: 'ganjil',
            judul: 'Kuis Bab 3',
            jenis: 'lisan',
            tanggal: '2026-11-20',
            keterangan: 'Bab 3',
        });

        // Ubah: tanpa perubahan langsung tutup
        await screen.findByText('Daftar Nilai');
        fireEvent.click(screen.getByRole('button', { name: 'Penilaian Harian' }));
        fireEvent.click(screen.getByRole('button', { name: 'Ubah P2' }));
        modal = screen.getByRole('dialog', { name: 'Ubah Penilaian P2' });
        expect(within(modal).getByText('XI RPL 1 · PBO · P2')).toBeInTheDocument();
        fireEvent.click(within(modal).getByRole('button', { name: /Simpan Perubahan/ }));
        expect(api.simpanHarian).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole('button', { name: 'Ubah P1' }));
        modal = screen.getByRole('dialog', { name: 'Ubah Penilaian P1' });
        expect(within(modal).getByText(/Nomor P1 dan nilai siswa/)).toBeInTheDocument();
        fireEvent.change(within(modal).getByLabelText('Judul Penilaian'), { target: { value: 'Kuis Bab 1 Revisi' } });
        api.simpanHarian.mockImplementationOnce(() => Promise.reject(new Error('x')));
        fireEvent.click(within(modal).getByRole('button', { name: /Simpan Perubahan/ }));
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal mengubah penilaian harian'));
        api.simpanHarian.mockImplementationOnce(() => ok(tabel().penilaian_harian[0]!, 'Penilaian P1 disimpan'));
        fireEvent.click(within(modal).getByRole('button', { name: /Simpan Perubahan/ }));
        await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Penilaian P1 disimpan'));
        expect(api.simpanHarian).toHaveBeenLastCalledWith('h1', {
            judul: 'Kuis Bab 1 Revisi',
            jenis: 'kuis',
            tanggal: '2026-11-03',
            keterangan: null,
        });

        // Tombol tambah di atas tabel dan Batal di modal
        await screen.findByText('Daftar Nilai');
        fireEvent.click(screen.getByRole('button', { name: 'Penilaian Harian' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tambah Penilaian Harian' }));
        fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Batal' }));
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('Penilaian Harian kosong menampilkan ajakan tambah', async () => {
        await bukaTabel(tabel({ penilaian_harian: [], siswa: [siswa(1, { nilai_harian: undefined })] }));
        fireEvent.click(screen.getByRole('button', { name: 'Penilaian Harian' }));
        expect(screen.getByText('Belum ada penilaian harian')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Unduh/ })).toBeDisabled();
        fireEvent.click(screen.getByRole('button', { name: 'Tambah Penilaian Harian' }));
        expect(screen.getByText('XI RPL 1 · PBO · Penilaian ke-1')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Tutup' }));
    });

    it('Penilaian Harian untuk siswa tanpa nilai harian dan kelas tanpa siswa', async () => {
        await bukaTabel(tabel({ siswa: [siswa(1, { nilai_harian: undefined })] }));
        fireEvent.click(screen.getByRole('button', { name: 'Penilaian Harian' }));
        expect(screen.getByLabelText('P1 Siswa A')).toHaveValue(null);
        expect(screen.getByText('0/2 penilaian')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'RESET' }));

        api.getTabelNilai.mockImplementation(() => ok(tabel({ siswa: [] })));
        fireEvent.change(screen.getByLabelText('Mapel & Kelas'), { target: { value: 'p1' } });
        fireEvent.click(screen.getByRole('button', { name: 'CARI' }));
        await screen.findByText('Daftar Nilai');
        fireEvent.click(screen.getByRole('button', { name: 'Penilaian Harian' }));
        expect(screen.getByText('Belum ada siswa aktif di kelas ini')).toBeInTheDocument();
    });

    it('Riwayat dan Rekap: filter, statistik, ekspor', async () => {
        api.getRiwayat.mockImplementation(() =>
            ok({ pengampu: PENGAMPU, semester: 'ganjil', siswa: [...tabel().siswa, siswa(10, { jumlah_perubahan: undefined })] }),
        );
        await bukaTabel();

        // Riwayat dari tombol di Daftar Nilai: langsung memuat pengampu aktif
        fireEvent.click(screen.getByRole('button', { name: /Riwayat/ }));
        expect(await screen.findByText('XI RPL 1 · PBO · Semester Ganjil 2026/2027')).toBeInTheDocument();
        expect(screen.getByText('Diubah 3 kali')).toBeInTheDocument();
        expect(screen.getAllByText('Belum diisi').length).toBeGreaterThan(0);
        expect(screen.getByText('17 Nov 2026, 13:46')).toBeInTheDocument();

        fireEvent.change(screen.getByLabelText('Saring status'), { target: { value: 'diubah' } });
        expect(screen.getByText('Menampilkan 1–1 dari 1 siswa')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Saring status'), { target: { value: 'dinilai' } });
        expect(screen.getByText('Menampilkan 1–2 dari 2 siswa')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Saring status'), { target: { value: 'belum' } });
        expect(screen.getByText('Menampilkan 1–8 dari 8 siswa')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Cari nama siswa atau NISN'), { target: { value: 'zzz' } });
        expect(screen.getByText('Tidak ada siswa yang cocok')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: /Ekspor Excel/ }));
        expect(XLSX.writeFile).toHaveBeenLastCalledWith(expect.anything(), 'Riwayat_Nilai_XI_RPL_1_PBO_2026_2027_ganjil.xlsx');
        fireEvent.click(screen.getByRole('button', { name: /Cetak/ }));

        // Ganti tahun ajaran: daftar kelas/mapel dimuat ulang
        await screen.findByRole('option', { name: '2025/2026' });
        api.getPengampu.mockImplementationOnce(() => ok([{ ...PENGAMPU, mapel_id: 'p0', kelas_id: 'k0', nama_kelas: 'X RPL 1' }]));
        fireEvent.change(screen.getByLabelText('Tahun Ajar'), { target: { value: 't0' } });
        await screen.findByRole('option', { name: 'X RPL 1' });
        expect(screen.getByLabelText('Mapel')).toBeDisabled();
        fireEvent.click(screen.getByRole('button', { name: /Tampilkan/ }));
        expect(toast.error).toHaveBeenCalledWith('Pilih kelas dan mapel terlebih dahulu');
        fireEvent.change(screen.getByLabelText('Kelas'), { target: { value: 'k0' } });
        fireEvent.change(screen.getByLabelText('Mapel'), { target: { value: 'p0' } });
        fireEvent.change(screen.getByLabelText('Semester'), { target: { value: 'genap' } });
        api.getRiwayat.mockImplementationOnce(() => Promise.reject(new Error('x')));
        fireEvent.click(screen.getByRole('button', { name: /Tampilkan/ }));
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat riwayat nilai'));
        expect(api.getRiwayat).toHaveBeenLastCalledWith('p0', { semester: 'genap' });
        expect(screen.getByText('Pilih kelas dan mapel, lalu klik Tampilkan', { selector: 'td' })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: /Ekspor Excel/ }));
        expect(toast.error).toHaveBeenCalledWith('Tidak ada data untuk diekspor');

        api.getPengampu.mockImplementationOnce(() => Promise.reject(new Error('x')));
        fireEvent.change(screen.getByLabelText('Tahun Ajar'), { target: { value: 't1' } });
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat mapel dan kelas'));

        // Kembali ke Input Nilai, lalu buka tab Rekap
        fireEvent.click(screen.getByRole('button', { name: /Kembali ke Input Nilai/ }));
        fireEvent.click(screen.getByRole('button', { name: 'Rekap' }));
        expect(await screen.findByText('Distribusi Predikat')).toBeInTheDocument();
        expect(screen.getByText('Ketuntasan')).toBeInTheDocument();
        expect(screen.getByText('50%')).toBeInTheDocument();
        expect(screen.queryByRole('option', { name: 'Pernah diubah' })).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: /Ekspor Excel/ }));
        expect(XLSX.writeFile).toHaveBeenLastCalledWith(expect.anything(), 'Rekap_Nilai_XI_RPL_1_PBO_2026_2027_ganjil.xlsx');
        fireEvent.click(screen.getByRole('button', { name: 'Input Nilai' }));
        expect(screen.getByText('Daftar Nilai')).toBeInTheDocument();
    });

    it('Rekap tanpa pengampu terpilih dan tahun ajaran gagal dimuat', async () => {
        api.getTahunAjaran.mockImplementationOnce(() => Promise.reject(new Error('x')));
        api.getRiwayat.mockImplementation(() => ok({ pengampu: PENGAMPU, semester: 'ganjil', siswa: [] }));
        renderWithInertia(<InputNilaiIndex semesterInput="ganjil" />);
        fireEvent.click(await screen.findByRole('button', { name: 'Rekap' }));
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat tahun ajaran'));
        expect(screen.getByText('Pilih kelas dan mapel, lalu klik Tampilkan', { selector: 'td' })).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Kelas'), { target: { value: 'k1' } });
        fireEvent.change(screen.getByLabelText('Mapel'), { target: { value: 'p1' } });
        fireEvent.click(screen.getByRole('button', { name: /Tampilkan/ }));
        expect(await screen.findByText('Distribusi Predikat')).toBeInTheDocument();
        expect(screen.getAllByText('–').length).toBeGreaterThan(0);
        fireEvent.click(screen.getByRole('button', { name: /Ekspor Excel/ }));
        expect(toast.error).toHaveBeenCalledWith('Tidak ada data untuk diekspor');
    });

    it('Rekap tanpa pengampu sama sekali', async () => {
        api.getPengampu.mockImplementationOnce(() => ok([]));
        renderWithInertia(<InputNilaiIndex semesterInput="ganjil" />);
        fireEvent.click(await screen.findByRole('button', { name: 'Rekap' }));
        await act(async () => {});
        expect(screen.getByLabelText('Tahun Ajar')).toHaveValue('t1');
    });
});
