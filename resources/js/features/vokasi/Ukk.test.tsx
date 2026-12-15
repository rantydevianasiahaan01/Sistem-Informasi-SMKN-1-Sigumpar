import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getDaftarTahunAjaran } from '@/features/bersama/api';
import { downloadExcelTemplate, readExcelFile } from '@/features/bersama/importExcel';
import VokasiUkkNilai from '@/pages/Vokasi/Ukk/Nilai';
import VokasiUkkProgres from '@/pages/Vokasi/Ukk/Progres';
import VokasiUkkSertifikat from '@/pages/Vokasi/Ukk/Sertifikat';
import VokasiUkkSoal from '@/pages/Vokasi/Ukk/Soal';
import { renderWithInertia } from '@/test/render-with-inertia';

import { type NilaiUkk, type ProgresUkk, type SertifikatUkk, type SoalUkk, vokasiApi } from './api';

vi.mock('./api', async (asli) => ({
    ...(await asli<typeof import('./api')>()),
    vokasiApi: Object.fromEntries(
        [
            'getKelas',
            'getSiswa',
            'getSoal',
            'simpanSoal',
            'getProgresUkk',
            'simpanProgresUkk',
            'hapusProgresUkk',
            'getBobotUkk',
            'simpanBobotUkk',
            'getNilaiUkk',
            'simpanNilaiUkk',
            'hapusNilaiUkk',
            'getSertifikat',
            'simpanSertifikat',
            'hapusSertifikat',
        ].map((n) => [n, vi.fn()]),
    ),
}));
vi.mock('@/features/bersama/api', () => ({ getDaftarTahunAjaran: vi.fn() }));
vi.mock('@/features/bersama/importExcel', async (asli) => ({
    ...(await asli<typeof import('@/features/bersama/importExcel')>()),
    readExcelFile: vi.fn(),
    downloadExcelTemplate: vi.fn(),
}));
vi.mock('xlsx', () => ({
    utils: { book_new: vi.fn(() => ({})), json_to_sheet: vi.fn(() => ({})), aoa_to_sheet: vi.fn(() => ({})), sheet_add_json: vi.fn(), book_append_sheet: vi.fn() },
    writeFile: vi.fn(),
}));

const api = vi.mocked(vokasiApi);
const taApi = vi.mocked(getDaftarTahunAjaran);
const bacaExcel = vi.mocked(readExcelFile);
const ok = <T,>(data: T) => Promise.resolve({ success: true, message: 'OK', data });
const galat = (message: string) =>
    Object.assign(new axios.AxiosError('x'), { response: { data: { message }, status: 400, statusText: '', headers: {}, config: {} } });

const KELAS = [
    { id: 'k1', nama_kelas: 'XII TKJ 1', tingkat: 'XII' },
    { id: 'k2', nama_kelas: 'XII RPL 1', tingkat: 'XII' },
];
const SISWA = [
    { id: 's1', nisn: '001', nama_lengkap: 'Andreas' },
    { id: 's2', nisn: null, nama_lengkap: 'Bunga' },
];
const soal = (ubah: Partial<SoalUkk>): SoalUkk => ({
    id: 'q1',
    kelas_id: 'k1',
    nama_kelas: 'XII TKJ 1',
    tahun_ajaran: '2026/2027',
    judul_tugas: 'Aplikasi Kasir',
    instruksi: 'Buat CRUD',
    lampiran: 'https://contoh.id',
    file_nama: 'soal.pdf',
    ada_file: true,
    ...ubah,
});
const Q1 = soal({});
const Q2 = soal({ id: 'q2', kelas_id: 'k2', nama_kelas: 'XII RPL 1', judul_tugas: 'Jaringan', lampiran: null, file_nama: null, ada_file: false });
const Q3 = soal({ id: 'q3', judul_tugas: 'Database', lampiran: null, file_nama: 'db.docx' });

async function importExcel(baris: Record<string, unknown>[] | Error) {
    bacaExcel.mockReset();
    if (baris instanceof Error) bacaExcel.mockRejectedValueOnce(baris);
    else bacaExcel.mockResolvedValueOnce(baris);
    fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Import Excel/ }));
    fireEvent.change(screen.getByLabelText('File Excel'), { target: { files: [new File(['x'], 'data.xlsx')] } });
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Import' }));
    });
}
const template = (nama: string) => {
    fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Import Excel/ }));
    fireEvent.click(screen.getByRole('button', { name: /Unduh Template/ }));
    expect(downloadExcelTemplate).toHaveBeenCalledWith(expect.objectContaining({ fileName: nama }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Batal' }));
};
const menu = (nama: RegExp) => {
    fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
    fireEvent.click(screen.getByRole('menuitem', { name: nama }));
};
const pilih = (label: string, nilai: string) => fireEvent.change(screen.getByLabelText(label), { target: { value: nilai } });
const isi = (placeholder: string, nilai: string) => fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value: nilai } });
const siap = async (teks: string) => {
    await screen.findAllByText(teks);
    await screen.findAllByRole('option', { name: 'XII TKJ 1' });
};
const dipanggilLagi = async (fn: { mock: { calls: unknown[] } }, aksi: () => void) => {
    const n = fn.mock.calls.length;
    aksi();
    await waitFor(() => expect(fn.mock.calls.length).toBeGreaterThan(n));
};
/** Pilih kelas k1 di form lalu tunggu siswa & soal termuat. */
const pilihKelasForm = async () => {
    pilih('Kelas', 'k1');
    await screen.findByRole('option', { name: 'Andreas' });
};

beforeEach(() => {
    Object.values(api).forEach((f) => f.mockReset());
    taApi.mockReset();
    taApi.mockImplementation(() => ok([{ id: 't1', label: '2026/2027', is_active: true }]));
    api.getKelas.mockImplementation(() => ok(KELAS));
    api.getSiswa.mockImplementation(() => ok(SISWA));
    api.getSoal.mockImplementation((p) => ok([Q1, Q2, Q3].filter((q) => !p.kelas_id || q.kelas_id === p.kelas_id)));
    vi.spyOn(toast, 'error');
    vi.spyOn(toast, 'success');
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => vi.restoreAllMocks());

describe('Vokasi — Soal UKK', () => {
    beforeEach(() => api.simpanSoal.mockImplementation(() => ok({ id: 'q9' })));

    it('mengisi soal, melihat berkas, dan import', async () => {
        renderWithInertia(<VokasiUkkSoal />);
        await siap('Aplikasi Kasir');
        const tabel = screen.getByRole('table');
        expect(within(tabel).getByRole('link', { name: 'Buka Link' })).toHaveAttribute('href', 'https://contoh.id');
        expect(within(tabel).getByRole('link', { name: 'Unduh soal.pdf' })).toHaveAttribute('href', '/vokasi/api/ukk/soal/q1/berkas?unduh=1');
        expect(within(tabel).getByText('—')).toBeInTheDocument();
        fireEvent.click(within(tabel).getByRole('button', { name: 'Lihat soal.pdf' }));
        expect(screen.getByRole('dialog', { name: 'soal.pdf' })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: '✕ Tutup' }));

        const form = screen.getByRole('form', { name: 'Form soal UKK' });
        await act(async () => fireEvent.submit(form));
        expect(toast.error).toHaveBeenLastCalledWith('Harap isi semua kolom wajib!');
        pilih('Kelas', 'k1');
        isi('Contoh: Membuat Aplikasi Manajemen Toko', 'Kasir');
        isi('Detail instruksi langkah demi langkah untuk dikerjakan siswa...', 'CRUD');
        isi('https://...', 'https://x.id');
        const berkas = new File(['x'], 'a.pdf', { type: 'application/pdf' });
        fireEvent.change(screen.getByLabelText(/Dokumen Pendukung \(PDF/), { target: { files: [berkas] } });
        fireEvent.change(screen.getByLabelText(/Dokumen Pendukung \(PDF/), { target: { files: [] } });
        fireEvent.change(screen.getByLabelText(/Dokumen Pendukung \(PDF/), { target: { files: [berkas] } });
        api.simpanSoal.mockRejectedValueOnce(galat('Dokumen harus PDF'));
        await act(async () => fireEvent.submit(form));
        expect(toast.error).toHaveBeenLastCalledWith('Dokumen harus PDF');
        await act(async () => fireEvent.submit(form));
        expect(api.simpanSoal).toHaveBeenLastCalledWith({ kelas_id: 'k1', judul_tugas: 'Kasir', instruksi: 'CRUD', lampiran: 'https://x.id', file: berkas });
        expect(toast.success).toHaveBeenLastCalledWith('Soal UKK berhasil disimpan!');
        expect(screen.getByLabelText('Kelas')).toHaveValue('');

        fireEvent.change(screen.getByLabelText('Cari judul, kelas, atau instruksi'), { target: { value: 'zzz' } });
        expect(screen.getByText('Tidak ada soal yang cocok')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Cari judul, kelas, atau instruksi'), { target: { value: '' } });
        menu(/Export Excel/);
        menu(/Tambah Data/);

        await importExcel([
            { Kelas: 'XII TKJ 1', 'Judul Tugas': 'A', Instruksi: 'B', 'Link Lampiran': 'https://l' },
            { Kelas: 'X', 'Judul Tugas': 'A', Instruksi: 'B' },
            { Kelas: 'XII TKJ 1', 'Judul Tugas': 'A' },
        ]);
        expect(api.simpanSoal).toHaveBeenLastCalledWith({ kelas_id: 'k1', judul_tugas: 'A', instruksi: 'B', lampiran: 'https://l' });
        expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('Judul dan instruksi wajib diisi'), expect.anything());
        template('template-import-soal-ukk');
    });

    it('kosong dan gagal memuat', async () => {
        api.getSoal.mockRejectedValueOnce(galat('Soal gagal'));
        renderWithInertia(<VokasiUkkSoal />);
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Soal gagal'));
        expect(screen.getByText('Belum ada soal UKK yang ditambahkan.')).toBeInTheDocument();
    });
});

describe('Vokasi — Progres UKK', () => {
    const P1: ProgresUkk = {
        id: 'u1',
        siswa_id: 's1',
        nama_siswa: 'Andreas',
        nisn: '001',
        kelas_id: 'k1',
        nama_kelas: 'XII TKJ 1',
        soal_id: 'q1',
        judul_tugas: 'Aplikasi Kasir',
        tahap: 'Desain DB',
        deskripsi: 'ERD',
        link_bukti: 'https://bukti.id',
        tanggal: '2026-11-01',
    };
    const P2: ProgresUkk = { ...P1, id: 'u2', nama_siswa: 'Bunga', tahap: 'Coding', deskripsi: null, link_bukti: null };

    beforeEach(() => {
        api.getProgresUkk.mockImplementation(() => ok([P1, P2]));
        api.simpanProgresUkk.mockImplementation(() => ok({ id: 'u9' }));
        api.hapusProgresUkk.mockImplementation(() => ok(null));
    });

    it('mengisi progres dengan soal, filter, hapus, dan import', async () => {
        renderWithInertia(<VokasiUkkProgres />);
        await siap('Desain DB');
        expect(screen.getByRole('link', { name: 'Lihat bukti' })).toHaveAttribute('href', 'https://bukti.id');
        expect(screen.getByLabelText('Soal UKK')).toBeDisabled();
        const form = screen.getByRole('form', { name: 'Form progres UKK' });
        await act(async () => fireEvent.submit(form));
        expect(toast.error).toHaveBeenLastCalledWith('Harap isi semua kolom wajib!');

        await pilihKelasForm();
        expect(await screen.findByRole('option', { name: 'Database' })).toBeInTheDocument();
        pilih('Siswa', 's1');
        pilih('Soal UKK', 'q3');
        isi('Contoh: Persiapan Alat & Bahan', 'Uji');
        isi('Deskripsikan pekerjaan yang telah diselesaikan siswa...', 'Uji coba');
        isi('https://...', 'https://b.id');
        api.simpanProgresUkk.mockRejectedValueOnce(galat('Soal UKK tidak sesuai'));
        await act(async () => fireEvent.submit(form));
        expect(toast.error).toHaveBeenLastCalledWith('Soal UKK tidak sesuai');
        await act(async () => fireEvent.submit(form));
        expect(api.simpanProgresUkk).toHaveBeenLastCalledWith({ kelas_id: 'k1', siswa_id: 's1', soal_id: 'q3', tahap: 'Uji', deskripsi: 'Uji coba', link_bukti: 'https://b.id' });
        expect(toast.success).toHaveBeenLastCalledWith('Progres UKK berhasil disimpan!');
        isi('Contoh: Persiapan Alat & Bahan', 'X');
        fireEvent.click(screen.getByRole('button', { name: /Batal/ }));
        expect(screen.getByPlaceholderText('Contoh: Persiapan Alat & Bahan')).toHaveValue('');

        // Kelas dengan satu soal: soal terpilih otomatis
        pilih('Kelas', 'k2');
        await waitFor(() => expect(screen.getByLabelText('Soal UKK')).toHaveValue('q2'));
        // Kelas tanpa soal
        api.getSoal.mockImplementationOnce(() => ok([]));
        pilih('Kelas', 'k1');
        expect(await screen.findByRole('option', { name: 'Belum ada soal untuk kelas ini' })).toBeInTheDocument();
        api.getSoal.mockRejectedValueOnce(galat('Soal gagal'));
        pilih('Kelas', 'k2');
        await waitFor(() => expect(toast.error).toHaveBeenLastCalledWith('Soal gagal'));

        await dipanggilLagi(api.getProgresUkk, () => pilih('Saring kelas', 'k1'));
        expect(api.getProgresUkk).toHaveBeenLastCalledWith({ kelas_id: 'k1', tahun_ajaran_id: 't1' });
        fireEvent.change(screen.getByLabelText('Cari siswa, tahap, atau deskripsi'), { target: { value: 'zzz' } });
        expect(screen.getByText('Tidak ada progres yang cocok')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Cari siswa, tahap, atau deskripsi'), { target: { value: '' } });
        menu(/Export Excel/);
        menu(/Tambah Data/);

        vi.mocked(window.confirm).mockReturnValueOnce(false);
        fireEvent.click(screen.getAllByRole('button', { name: /Hapus/ })[0]!);
        await act(async () => fireEvent.click(screen.getAllByRole('button', { name: /Hapus/ })[0]!));
        expect(toast.success).toHaveBeenLastCalledWith('Progres berhasil dihapus');
        api.hapusProgresUkk.mockRejectedValueOnce(galat('Tidak ditemukan'));
        await act(async () => fireEvent.click(screen.getAllByRole('button', { name: /Hapus/ })[0]!));
        expect(toast.error).toHaveBeenLastCalledWith('Tidak ditemukan');

        await importExcel([
            { Kelas: 'XII TKJ 1', NISN: '001', 'Judul Soal': 'database', Tahap: 'A', Deskripsi: 'B', 'Link Bukti': 'https://l' },
            { Kelas: 'XII RPL 1', 'Nama Siswa': 'Bunga', Tahap: 'A', Deskripsi: 'B' },
            { Kelas: 'XII TKJ 1', 'Nama Siswa': 'Bunga', Tahap: 'A', Deskripsi: 'B' },
            { Kelas: 'XII TKJ 1', 'Nama Siswa': 'Bunga', 'Judul Soal': 'Tidak Ada', Tahap: 'A', Deskripsi: 'B' },
            { Kelas: 'XII TKJ 1', NISN: '999', Tahap: 'A', Deskripsi: 'B' },
            { Kelas: 'XII TKJ 1', Tahap: 'A' },
        ]);
        expect(api.simpanProgresUkk).toHaveBeenCalledTimes(4);
        expect(api.simpanProgresUkk).toHaveBeenLastCalledWith(expect.objectContaining({ soal_id: 'q2', link_bukti: '' }));
        expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('Isi kolom Judul Soal (kelas XII TKJ 1 punya 2 soal)'), expect.anything());
        template('template-import-progres-ukk');
    });

    it('kosong dan gagal memuat', async () => {
        api.getProgresUkk.mockRejectedValueOnce(galat('Progres gagal'));
        renderWithInertia(<VokasiUkkProgres />);
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Progres gagal'));
        expect(screen.getByText('Belum ada data progres UKK yang diinputkan.')).toBeInTheDocument();
    });
});

describe('Vokasi — Nilai UKK', () => {
    const N1: NilaiUkk = {
        id: 'v1',
        siswa_id: 's1',
        nama_siswa: 'Andreas',
        nisn: '001',
        kelas_id: 'k1',
        nama_kelas: 'XII TKJ 1',
        soal_id: 'q1',
        judul_tugas: 'Aplikasi Kasir',
        nilai_praktik: 90,
        nilai_sikap: 80,
        bobot_praktik: 70,
        bobot_sikap: 30,
        nilai_akhir: 87,
        catatan_penguji: 'Rapi',
    };
    const N2: NilaiUkk = { ...N1, id: 'v2', nama_siswa: 'Bunga', nilai_praktik: null, nilai_sikap: null, nilai_akhir: 0, catatan_penguji: null };

    beforeEach(() => {
        api.getBobotUkk.mockImplementation(() => ok({ bobot_praktik: 70, bobot_sikap: 30, tersimpan: true }));
        api.getNilaiUkk.mockImplementation(() => ok([N1, N2]));
        api.simpanNilaiUkk.mockImplementation(() => ok({ nilai_akhir: 88 }));
        api.hapusNilaiUkk.mockImplementation(() => ok(null));
        api.simpanBobotUkk.mockImplementation(() => ok({ bobot_praktik: 80, bobot_sikap: 20, tersimpan: true }));
    });

    it('mengatur bobot, mengisi nilai, dan menghapus', async () => {
        renderWithInertia(<VokasiUkkNilai />);
        await siap('Rapi');
        const form = screen.getByRole('form', { name: 'Form nilai UKK' });
        await act(async () => fireEvent.submit(form));
        expect(toast.error).toHaveBeenLastCalledWith('Harap isi semua kolom wajib!');

        // Bobot
        fireEvent.click(screen.getByRole('button', { name: /Atur Bobot/ }));
        expect(screen.getByRole('button', { name: 'Simpan Bobot' })).toBeDisabled();
        fireEvent.change(screen.getByLabelText('Bobot Nilai Praktik (%)'), { target: { value: '200' } });
        expect(screen.getByText('Total bobot harus tepat 100% sebelum nilai bisa disimpan.')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Simpan Nilai/ })).toBeDisabled();
        fireEvent.click(screen.getByRole('button', { name: /Atur Bobot/ }));
        fireEvent.click(screen.getByRole('button', { name: /Atur Bobot/ }));
        fireEvent.change(screen.getByLabelText('Bobot Nilai Praktik (%)'), { target: { value: 'x' } });
        fireEvent.change(screen.getByLabelText('Bobot Nilai Praktik (%)'), { target: { value: '80' } });
        fireEvent.change(screen.getByLabelText('Bobot Nilai Sikap (%)'), { target: { value: '20' } });
        expect(screen.getByText(/Perubahan bobot belum disimpan/)).toBeInTheDocument();

        // Simpan nilai ditolak sebelum bobot disimpan
        await pilihKelasForm();
        pilih('Siswa', 's1');
        pilih('Soal UKK', 'q1');
        fireEvent.change(screen.getAllByPlaceholderText('0 - 100')[0]!, { target: { value: '90' } });
        fireEvent.change(screen.getAllByPlaceholderText('0 - 100')[1]!, { target: { value: '80' } });
        expect(screen.getByText('88.00')).toBeInTheDocument();
        await act(async () => fireEvent.submit(form));
        expect(toast.error).toHaveBeenLastCalledWith('Simpan bobot terlebih dahulu supaya nilai akhir memakai bobot yang sama untuk semua penguji');
        await importExcel([{ Kelas: 'XII TKJ 1' }]);
        expect(toast.error).toHaveBeenLastCalledWith('Simpan bobot terlebih dahulu sebelum import');

        api.simpanBobotUkk.mockRejectedValueOnce(galat('Total bobot harus 100%'));
        await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Simpan Bobot' })));
        expect(toast.error).toHaveBeenLastCalledWith('Total bobot harus 100%');
        api.getBobotUkk.mockImplementation(() => ok({ bobot_praktik: 80, bobot_sikap: 20, tersimpan: true }));
        await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Simpan Bobot' })));
        expect(api.simpanBobotUkk).toHaveBeenLastCalledWith({ tahun_ajaran_id: 't1', bobot_praktik: 80, bobot_sikap: 20 });
        expect(toast.success).toHaveBeenLastCalledWith('Bobot UKK tersimpan dan berlaku untuk semua penguji');
        fireEvent.click(screen.getByRole('button', { name: /Reset ke 70\/30/ }));
        fireEvent.change(screen.getByLabelText('Bobot Nilai Praktik (%)'), { target: { value: '80' } });
        fireEvent.change(screen.getByLabelText('Bobot Nilai Sikap (%)'), { target: { value: '20' } });

        api.simpanNilaiUkk.mockRejectedValueOnce(galat('Nilai harus 0-100'));
        await act(async () => fireEvent.submit(form));
        expect(toast.error).toHaveBeenLastCalledWith('Nilai harus 0-100');
        isi('Catatan atau evaluasi tambahan mengenai kompetensi siswa...', 'Bagus');
        await act(async () => fireEvent.submit(form));
        expect(api.simpanNilaiUkk).toHaveBeenLastCalledWith({ kelas_id: 'k1', siswa_id: 's1', soal_id: 'q1', nilai_praktik: '90', nilai_sikap: '80', catatan_penguji: 'Bagus' });
        expect(toast.success).toHaveBeenLastCalledWith('Nilai UKK berhasil disimpan!');
        fireEvent.change(screen.getAllByPlaceholderText('0 - 100')[0]!, { target: { value: '1' } });
        fireEvent.click(screen.getByRole('button', { name: /Bersihkan/ }));
        expect(screen.getAllByPlaceholderText('0 - 100')[0]).toHaveValue(null);

        await dipanggilLagi(api.getNilaiUkk, () => pilih('Saring kelas', 'k1'));
        fireEvent.change(screen.getByLabelText('Cari siswa, kelas, atau catatan'), { target: { value: 'zzz' } });
        expect(screen.getByText('Tidak ada nilai yang cocok')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Cari siswa, kelas, atau catatan'), { target: { value: '' } });
        menu(/Export Excel/);
        menu(/Tambah Data/);

        vi.mocked(window.confirm).mockReturnValueOnce(false);
        fireEvent.click(screen.getAllByRole('button', { name: /Hapus/ })[0]!);
        await act(async () => fireEvent.click(screen.getAllByRole('button', { name: /Hapus/ })[0]!));
        expect(toast.success).toHaveBeenLastCalledWith('Nilai berhasil dihapus');
        api.hapusNilaiUkk.mockRejectedValueOnce(galat('Tidak ditemukan'));
        await act(async () => fireEvent.click(screen.getAllByRole('button', { name: /Hapus/ })[0]!));
        expect(toast.error).toHaveBeenLastCalledWith('Tidak ditemukan');
    });

    it('import nilai, kosong, dan gagal memuat', async () => {
        api.getNilaiUkk.mockRejectedValueOnce(galat('Nilai gagal'));
        renderWithInertia(<VokasiUkkNilai />);
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Nilai gagal'));
        expect(screen.getByText('Belum ada data nilai UKK.')).toBeInTheDocument();
        await siap('Belum ada data nilai UKK.');
        await importExcel([
            { Kelas: 'XII RPL 1', NISN: '', 'Nama Siswa': 'Andreas', 'Nilai Praktik': '90', 'Nilai Sikap': '80', Catatan: 'Ok' },
            { Kelas: 'XII RPL 1', 'Nama Siswa': 'Zed', 'Nilai Praktik': '90', 'Nilai Sikap': '80' },
            { Kelas: 'XII RPL 1', NISN: '999', 'Nilai Praktik': '90', 'Nilai Sikap': '80' },
            { Kelas: 'XII RPL 1', 'Nilai Praktik': '90' },
        ]);
        expect(api.simpanNilaiUkk).toHaveBeenCalledWith({ kelas_id: 'k2', siswa_id: 's1', soal_id: 'q2', nilai_praktik: '90', nilai_sikap: '80', catatan_penguji: 'Ok' });
        expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('Siswa "999" tidak ditemukan'), expect.anything());
        template('template-import-nilai-ukk');
    });
});

describe('Vokasi — Sertifikat UKK', () => {
    const S1: SertifikatUkk = {
        id: 'c1',
        siswa_id: 's1',
        nama_siswa: 'Andreas',
        nisn: '001',
        kelas_id: 'k1',
        nama_kelas: 'XII TKJ 1',
        nomor_sertifikat: 'UKK/001',
        tanggal_terbit: '2026-12-01',
        predikat: null,
        catatan: null,
        file_nama: 'sertifikat.pdf',
        ada_file: true,
    };
    const S2: SertifikatUkk = { ...S1, id: 'c2', nama_siswa: 'Bunga', nomor_sertifikat: 'UKK/002', tanggal_terbit: null, file_nama: 'scan.JPG' };
    const S3: SertifikatUkk = { ...S1, id: 'c3', nama_siswa: 'Citra', nomor_sertifikat: 'UKK/003', file_nama: null, ada_file: false };

    beforeEach(() => {
        api.getSertifikat.mockImplementation(() => ok([S1, S2, S3]));
        api.simpanSertifikat.mockImplementation(() => ok({ id: 'c9' }));
        api.hapusSertifikat.mockImplementation(() => ok(null));
    });

    it('mengisi, melihat, menghapus, dan import sertifikat', async () => {
        renderWithInertia(<VokasiUkkSertifikat />);
        await siap('UKK/001');
        expect(screen.getByText('Tidak ada berkas')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Lihat sertifikat.pdf' }));
        expect(screen.getByRole('dialog', { name: 'sertifikat.pdf' }).querySelector('iframe')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', { name: '✕ Tutup' }));
        fireEvent.click(screen.getByRole('button', { name: 'Lihat scan.JPG' }));
        expect(screen.getByRole('dialog', { name: 'scan.JPG' }).querySelector('img')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', { name: '✕ Tutup' }));

        const form = screen.getByRole('form', { name: 'Form sertifikat UKK' });
        await act(async () => fireEvent.submit(form));
        expect(toast.error).toHaveBeenLastCalledWith('Kelas, siswa, dan nomor sertifikat wajib diisi!');
        await pilihKelasForm();
        pilih('Siswa', 's2');
        isi('Contoh: UKK/2027/RPL/001', 'UKK/009');
        isi('Opsional', 'Kompeten');
        const berkas = new File(['x'], 's.pdf', { type: 'application/pdf' });
        fireEvent.change(screen.getByLabelText(/Berkas Sertifikat/), { target: { files: [berkas] } });
        fireEvent.change(screen.getByLabelText(/Berkas Sertifikat/), { target: { files: [] } });
        fireEvent.change(screen.getByLabelText(/Berkas Sertifikat/), { target: { files: [berkas] } });
        api.simpanSertifikat.mockRejectedValueOnce(galat('Nomor sertifikat sudah dipakai'));
        await act(async () => fireEvent.submit(form));
        expect(toast.error).toHaveBeenLastCalledWith('Nomor sertifikat sudah dipakai');
        await act(async () => fireEvent.submit(form));
        expect(api.simpanSertifikat).toHaveBeenLastCalledWith({ kelas_id: 'k1', siswa_id: 's2', nomor_sertifikat: 'UKK/009', catatan: 'Kompeten', file: berkas });
        expect(toast.success).toHaveBeenLastCalledWith('Sertifikat UKK berhasil disimpan!');
        isi('Contoh: UKK/2027/RPL/001', 'X');
        fireEvent.click(screen.getByRole('button', { name: /Bersihkan/ }));
        expect(screen.getByPlaceholderText('Contoh: UKK/2027/RPL/001')).toHaveValue('');

        await dipanggilLagi(api.getSertifikat, () => pilih('Saring kelas', 'k1'));
        fireEvent.change(screen.getByLabelText('Cari siswa, kelas, atau nomor sertifikat'), { target: { value: 'zzz' } });
        expect(screen.getByText('Tidak ada sertifikat yang cocok')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Cari siswa, kelas, atau nomor sertifikat'), { target: { value: '' } });
        menu(/Export Excel/);
        menu(/Tambah Data/);

        vi.mocked(window.confirm).mockReturnValueOnce(false);
        fireEvent.click(screen.getAllByRole('button', { name: /Hapus/ })[0]!);
        await act(async () => fireEvent.click(screen.getAllByRole('button', { name: /Hapus/ })[0]!));
        expect(toast.success).toHaveBeenLastCalledWith('Sertifikat berhasil dihapus');
        api.hapusSertifikat.mockRejectedValueOnce(galat('Tidak ditemukan'));
        await act(async () => fireEvent.click(screen.getAllByRole('button', { name: /Hapus/ })[0]!));
        expect(toast.error).toHaveBeenLastCalledWith('Tidak ditemukan');

        await importExcel([
            { Kelas: 'XII TKJ 1', NISN: '001', 'Nomor Sertifikat': 'A/1', Catatan: 'Ok' },
            { Kelas: 'XII TKJ 1', 'Nama Siswa': 'Zed', 'Nomor Sertifikat': 'A/2' },
            { Kelas: 'XII TKJ 1', NISN: '999', 'Nomor Sertifikat': 'A/3' },
            { Kelas: 'XII TKJ 1' },
        ]);
        expect(api.simpanSertifikat).toHaveBeenLastCalledWith({ kelas_id: 'k1', siswa_id: 's1', nomor_sertifikat: 'A/1', catatan: 'Ok' });
        template('template-import-sertifikat-ukk');
    });

    it('kosong dan gagal memuat', async () => {
        api.getSertifikat.mockRejectedValueOnce(galat('Sertifikat gagal'));
        renderWithInertia(<VokasiUkkSertifikat />);
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Sertifikat gagal'));
        expect(screen.getByText('Belum ada sertifikat UKK yang diinput.')).toBeInTheDocument();
        await siap('Belum ada sertifikat UKK yang diinput.');
        const n = api.getSertifikat.mock.calls.length;
        await importExcel([{ Kelas: 'XII TKJ 1' }]);
        expect(api.simpanSertifikat).not.toHaveBeenCalled();
        expect(api.getSertifikat).toHaveBeenCalledTimes(n);
    });
});
