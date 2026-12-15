import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getDaftarTahunAjaran } from '@/features/bersama/api';
import { downloadExcelTemplate, readExcelFile } from '@/features/bersama/importExcel';
import VokasiPklLokasi from '@/pages/Vokasi/Pkl/Lokasi';
import VokasiPklNilai from '@/pages/Vokasi/Pkl/Nilai';
import VokasiPklPerpindahan from '@/pages/Vokasi/Pkl/Perpindahan';
import VokasiPklProgres from '@/pages/Vokasi/Pkl/Progres';
import { renderWithInertia } from '@/test/render-with-inertia';

import { type LokasiPkl, type NilaiPkl, type PerpindahanPkl, type ProgresPkl, vokasiApi } from './api';

vi.mock('./api', async (asli) => ({
    ...(await asli<typeof import('./api')>()),
    vokasiApi: Object.fromEntries(
        [
            'getKelas',
            'getSiswa',
            'getLokasi',
            'simpanLokasi',
            'hapusLokasi',
            'getPerpindahan',
            'simpanPerpindahan',
            'getProgres',
            'simpanProgres',
            'hapusProgres',
            'getNilai',
            'simpanNilai',
            'getSoal',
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

const lokasi = (ubah: Partial<LokasiPkl>): LokasiPkl => ({
    id: 'l1',
    siswa_id: 's1',
    nama_siswa: 'Andreas',
    nisn: '001',
    kelas_id: 'k1',
    nama_kelas: 'XII TKJ 1',
    tahun_ajaran_id: 't1',
    perusahaan_id: 'p1',
    nama_perusahaan: 'PT Toba',
    alamat: 'Balige',
    posisi: 'Teknisi',
    deskripsi_pekerjaan: 'Jaringan',
    pembimbing_industri: 'Pak Budi',
    kontak_pembimbing: '0812',
    tanggal: '2026-08-01',
    tanggal_selesai: '2026-10-31',
    tanggal_berakhir: null,
    ada_foto: true,
    status: 'aktif',
    terkunci: false,
    jumlah_pindah: 0,
    ...ubah,
});
const kosongkan = {
    nisn: null,
    kelas_id: null,
    nama_kelas: null,
    alamat: null,
    posisi: null,
    deskripsi_pekerjaan: null,
    pembimbing_industri: null,
    kontak_pembimbing: null,
    tanggal_selesai: null,
    ada_foto: false,
};
const L1 = lokasi({});
const L2 = lokasi({ id: 'l2', siswa_id: 's2', nama_siswa: 'Bunga', nama_perusahaan: 'PT Asal', status: 'dipindahkan', terkunci: true, jumlah_pindah: 1, ...kosongkan });
const L3 = lokasi({ id: 'l3', siswa_id: 's2', nama_siswa: 'Bunga', nama_perusahaan: 'PT Inalum', tanggal: '2026-09-01', terkunci: true, jumlah_pindah: 1, ...kosongkan, kelas_id: 'k1' });
const L4 = lokasi({ id: 'l4', siswa_id: 's9', nama_siswa: 'Citra', nama_perusahaan: 'PT Lama', status: 'selesai', tanggal: '2026-07-01', ada_foto: false, kelas_id: 'k2', nama_kelas: 'XII RPL 1' });

const PINDAH: PerpindahanPkl = {
    id: 'pp1',
    siswa_id: 's2',
    nama_siswa: 'Bunga',
    nisn: null,
    kelas_id: 'k1',
    nama_kelas: null,
    urutan: 1,
    lokasi_asal_id: 'l2',
    nama_perusahaan_asal: 'PT Asal',
    lokasi_tujuan_id: 'l3',
    nama_perusahaan_tujuan: 'PT Inalum',
    tanggal_pindah: '2026-09-01',
    alasan: 'Kompetensi',
    disetujui_oleh: 'waka_humas',
    ada_dokumen: true,
    dicatat_pada: '2026-09-01 10:00',
};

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
const menu = (nama: RegExp) => {
    fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
    fireEvent.click(screen.getByRole('menuitem', { name: nama }));
};
const pilih = (label: string, nilai: string) => fireEvent.change(screen.getByLabelText(label), { target: { value: nilai } });
const isi = (placeholder: string, nilai: string) => fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value: nilai } });
const tunggu = () => act(() => new Promise((r) => setTimeout(r, 60)));
/** Tunggu data tabel dan daftar kelas termuat. */
const siap = async (teks: string) => {
    await screen.findAllByText(teks);
    await screen.findAllByRole('option', { name: 'XII TKJ 1' });
};
/** Pastikan fungsi mock dipanggil lagi setelah `aksi`. */
const dipanggilLagi = async (fn: { mock: { calls: unknown[] } }, aksi: () => void) => {
    const n = fn.mock.calls.length;
    aksi();
    await waitFor(() => expect(fn.mock.calls.length).toBeGreaterThan(n));
};
const L5 = lokasi({ id: 'l5', siswa_id: 's5', nama_siswa: 'Eko', nisn: null, kelas_id: null, nama_kelas: null, alamat: null });
const SEMUA_LOKASI = () => [L1, L2, L3, L4, L5];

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
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    Element.prototype.scrollIntoView = vi.fn();
    window.history.replaceState({}, '', '/');
});
afterEach(() => vi.restoreAllMocks());

describe('Vokasi — Lokasi PKL', () => {
    beforeEach(() => {
        api.getLokasi.mockImplementation(() => ok(SEMUA_LOKASI()));
        api.simpanLokasi.mockImplementation(() => ok({ id: 'baru' }));
        api.hapusLokasi.mockImplementation(() => ok(null));
    });

    it('menampilkan daftar, status, dan filter', async () => {
        renderWithInertia(<VokasiPklLokasi />);
        await siap('PT Toba');
        const tabel = screen.getByRole('table');
        expect(within(tabel).getAllByText('Bunga')).toHaveLength(2);
        expect(within(tabel).getAllByText('1× pindah')).toHaveLength(2);
        expect(screen.getByRole('link', { name: 'Riwayat' })).toHaveAttribute('href', '/vokasi/perpindahan-pkl?tab=riwayat&siswa=s2');
        expect(screen.getAllByRole('link', { name: 'Pindah' })[0]).toHaveAttribute('href', '/vokasi/perpindahan-pkl?lokasi=l1');
        expect(screen.getByText(/Tombol Hapus dinonaktifkan/)).toBeInTheDocument();

        pilih('Saring status PKL', 'selesai');
        expect(within(screen.getAllByRole('table')[0]!).getByText('Citra')).toBeInTheDocument();
        expect(within(screen.getAllByRole('table')[0]!).queryByText('Andreas')).not.toBeInTheDocument();
        fireEvent.change(screen.getAllByLabelText('Cari siswa, kelas, atau perusahaan')[0]!, { target: { value: 'zzz' } });
        expect(screen.getByText('Tidak ada lokasi yang cocok')).toBeInTheDocument();

        // Foto
        pilih('Saring status PKL', '');
        fireEvent.change(screen.getAllByLabelText('Cari siswa, kelas, atau perusahaan')[0]!, { target: { value: '' } });
        fireEvent.click(screen.getByRole('button', { name: 'Foto lokasi Andreas' }));
        expect(screen.getByRole('dialog', { name: 'Foto lokasi PT Toba' })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: '✕ Tutup' }));

        // Rekap
        fireEvent.click(screen.getByRole('button', { name: 'Rekap' }));
        pilih('Filter Kelas', 'k2');
        pilih('Filter Siswa', 's9');
        expect(within(screen.getByRole('table')).getByText('Citra')).toBeInTheDocument();
        pilih('Filter Kelas', '');
        fireEvent.change(screen.getByLabelText('Mulai Dari'), { target: { value: '2026-08-15' } });
        fireEvent.change(screen.getByLabelText('Sampai'), { target: { value: '2026-08-20' } });
        expect(screen.getByText('Tidak ada data rekap lokasi PKL.')).toBeInTheDocument();
        fireEvent.change(screen.getAllByLabelText('Cari siswa, kelas, atau perusahaan')[1]!, { target: { value: 'x' } });
        expect(screen.getByText('Tidak ada data rekap yang cocok')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Menu aksi' })).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Mulai Dari'), { target: { value: '' } });
        fireEvent.change(screen.getByLabelText('Sampai'), { target: { value: '' } });
        fireEvent.change(screen.getAllByLabelText('Cari siswa, kelas, atau perusahaan')[1]!, { target: { value: '' } });
        menu(/Export Excel/);
        fireEvent.click(screen.getByRole('button', { name: 'Input Lokasi' }));
        fireEvent.click(screen.getByRole('button', { name: 'Rekap' }));
        menu(/Tambah Data/);
        await tunggu();
        expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
        menu(/Export Excel/);
    });

    it('menyimpan, mengubah, dan menghapus lokasi', async () => {
        renderWithInertia(<VokasiPklLokasi />);
        await siap('PT Toba');
        const form = screen.getByRole('form', { name: 'Form lokasi PKL' });
        const simpan = () => act(async () => fireEvent.submit(form));

        await simpan();
        expect(toast.error).toHaveBeenLastCalledWith('Pilih kelas terlebih dahulu');
        pilih('Kelas', 'k1');
        await screen.findByRole('option', { name: 'Andreas' });
        await simpan();
        expect(toast.error).toHaveBeenLastCalledWith('Pilih siswa terlebih dahulu');
        pilih('Siswa', 's1');
        expect(screen.getByDisplayValue('001')).toBeInTheDocument();
        await simpan();
        expect(toast.error).toHaveBeenLastCalledWith('Nama perusahaan wajib diisi');
        isi('Contoh: PT Maju Jaya', 'PT Baru');
        fireEvent.change(screen.getByLabelText('Tanggal Mulai'), { target: { value: '' } });
        await simpan();
        expect(toast.error).toHaveBeenLastCalledWith('Tanggal mulai wajib diisi');
        fireEvent.change(screen.getByLabelText('Tanggal Mulai'), { target: { value: '2026-08-10' } });
        fireEvent.change(screen.getByLabelText('Estimasi Tanggal Selesai'), { target: { value: '2026-08-01' } });
        await simpan();
        expect(toast.error).toHaveBeenLastCalledWith('Tanggal selesai tidak boleh lebih awal dari tanggal mulai');
        fireEvent.change(screen.getByLabelText('Estimasi Tanggal Selesai'), { target: { value: '2026-10-01' } });
        const foto = new File(['x'], 'f.jpg', { type: 'image/jpeg' });
        fireEvent.change(screen.getByLabelText('Foto Lokasi'), { target: { files: [foto] } });
        fireEvent.change(screen.getByLabelText('Foto Lokasi'), { target: { files: [] } });
        fireEvent.change(screen.getByLabelText('Foto Lokasi'), { target: { files: [foto] } });
        ['Contoh: Teknisi / Admin / Operator', 'Nama pembimbing', 'No. HP / Email', 'Alamat lokasi PKL', 'Deskripsikan pekerjaan atau bidang tugas siswa selama PKL...'].forEach((p) => isi(p, 'x'));
        await simpan();
        expect(api.simpanLokasi).toHaveBeenLastCalledWith(expect.objectContaining({ kelas_id: 'k1', siswa_id: 's1', nama_perusahaan: 'PT Baru', foto }), null);
        expect(toast.success).toHaveBeenLastCalledWith('Lokasi PKL berhasil disimpan');

        // Gagal simpan
        api.simpanLokasi.mockRejectedValueOnce(galat('Siswa tidak terdaftar aktif di kelas ini'));
        pilih('Kelas', 'k1');
        await screen.findByRole('option', { name: 'Andreas' });
        pilih('Siswa', 's2');
        expect(screen.getByPlaceholderText('Otomatis')).toHaveValue('');
        isi('Contoh: PT Maju Jaya', 'PT Gagal');
        await simpan();
        expect(toast.error).toHaveBeenLastCalledWith('Siswa tidak terdaftar aktif di kelas ini');

        // Edit (data lengkap lalu data kosong) dan batal
        fireEvent.click(screen.getAllByRole('button', { name: 'Edit' })[0]!);
        expect(screen.getByText('Edit Lokasi PKL')).toBeInTheDocument();
        expect(screen.getByDisplayValue('PT Toba')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getAllByRole('button', { name: 'Edit' })[1]!);
        expect(screen.getByDisplayValue('PT Inalum')).toBeInTheDocument();
        await simpan();
        expect(api.simpanLokasi).toHaveBeenLastCalledWith(expect.objectContaining({ alamat: '', tanggal_selesai: '' }), 'l3');
        expect(toast.success).toHaveBeenLastCalledWith('Lokasi PKL berhasil diperbarui');
        fireEvent.click(screen.getAllByRole('button', { name: 'Edit' })[2]!);
        expect(screen.getByLabelText('Kelas')).toHaveValue('k2');
        fireEvent.click(screen.getAllByRole('button', { name: 'Edit' })[3]!);
        expect(screen.getByLabelText('Kelas')).toHaveValue('');

        // Hapus
        vi.mocked(window.confirm).mockReturnValueOnce(false);
        fireEvent.click(screen.getAllByRole('button', { name: 'Hapus' })[0]!);
        expect(api.hapusLokasi).not.toHaveBeenCalled();
        await act(async () => fireEvent.click(screen.getAllByRole('button', { name: 'Hapus' })[0]!));
        expect(toast.success).toHaveBeenLastCalledWith('Lokasi PKL berhasil dihapus');
        api.hapusLokasi.mockRejectedValueOnce(galat('Terkunci'));
        await act(async () => fireEvent.click(screen.getAllByRole('button', { name: 'Hapus' })[0]!));
        expect(toast.error).toHaveBeenLastCalledWith('Terkunci');

        await dipanggilLagi(api.getLokasi, () => fireEvent.click(screen.getByRole('button', { name: 'Refresh' })));
    });

    it('memuat kosong, gagal, dan berganti tahun ajaran', async () => {
        api.getLokasi.mockRejectedValueOnce(galat('Gagal'));
        api.getKelas.mockRejectedValueOnce(galat('Kelas gagal'));
        renderWithInertia(<VokasiPklLokasi />);
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal'));
        expect(toast.error).toHaveBeenCalledWith('Kelas gagal');
        api.getLokasi.mockImplementation(() => ok([]));
        pilih('Tahun Ajaran', 't0');
        expect(await screen.findByText('Belum ada data lokasi PKL.')).toBeInTheDocument();
        expect(api.getLokasi).toHaveBeenLastCalledWith({ tahun_ajaran_id: 't0' });
        api.getSiswa.mockRejectedValueOnce(galat('Siswa gagal'));
        pilih('Kelas', 'k1');
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Siswa gagal'));
    });

    it('mengimpor lokasi dari Excel', async () => {
        renderWithInertia(<VokasiPklLokasi />);
        await siap('PT Toba');
        await importExcel([
            { Kelas: 'XII TKJ 1', NISN: '001', 'Nama Perusahaan': 'PT A', 'Tanggal Mulai': '2026-08-01' },
            { Kelas: 'XII TKJ 1', 'Nama Siswa': 'bunga', 'Nama Perusahaan': 'PT B' },
            { Kelas: 'X', 'Nama Perusahaan': 'PT C' },
            { Kelas: 'XII TKJ 1', 'Nama Siswa': 'Tidak Ada', 'Nama Perusahaan': 'PT D' },
            { Kelas: 'XII TKJ 1', NISN: '999', 'Nama Perusahaan': 'PT D' },
            { Kelas: 'XII TKJ 1' },
        ]);
        expect(api.simpanLokasi).toHaveBeenCalledTimes(2);
        expect(api.getSiswa).toHaveBeenCalledTimes(1);
        expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('Baris 4: Kelas "X" tidak ditemukan'), expect.anything());
        expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('Siswa "Tidak Ada" tidak ditemukan'), expect.anything());

        await importExcel([]);
        expect(toast.error).toHaveBeenLastCalledWith('File Excel kosong atau tidak berisi data');
        await importExcel(new Error('rusak'));
        expect(toast.error).toHaveBeenLastCalledWith('Gagal membaca file Excel');

        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Import Excel/ }));
        fireEvent.click(screen.getByRole('button', { name: /Unduh Template/ }));
        expect(downloadExcelTemplate).toHaveBeenCalledWith(expect.objectContaining({ fileName: 'template-import-lokasi-pkl' }));
    });
});

describe('Vokasi — Perpindahan PKL', () => {
    beforeEach(() => {
        api.getLokasi.mockImplementation((p) => ok(SEMUA_LOKASI().filter((l) => !p.siswa_id || l.siswa_id === p.siswa_id)));
        api.getPerpindahan.mockImplementation(() => ok([PINDAH, { ...PINDAH, id: 'pp2', nisn: '001', nama_kelas: 'XII TKJ 1', ada_dokumen: false, disetujui_oleh: 'kepala_sekolah' }]));
        api.simpanPerpindahan.mockImplementation(() => ok({ id: 'pp9' }));
    });

    it('mencatat perpindahan dari tombol Pindah', async () => {
        window.history.replaceState({}, '', '/vokasi/perpindahan-pkl?lokasi=l1');
        renderWithInertia(<VokasiPklPerpindahan />);
        expect(await screen.findByDisplayValue('PT Toba — Balige')).toBeInTheDocument();
        expect(screen.getByLabelText('NISN siswa')).toHaveValue('001');
        expect(screen.getByText(/pada Tahun Ajaran 2026\/2027\./)).toBeInTheDocument();

        // Mitra mengisi alamat & pembimbing otomatis, lalu validasi
        fireEvent.change(screen.getByLabelText('Lokasi tujuan baru'), { target: { value: 'pt toba' } });
        fireEvent.change(screen.getByLabelText('Tanggal pindah'), { target: { value: '2026-07-01' } });
        fireEvent.click(screen.getByRole('button', { name: /Simpan Perpindahan Lokasi/ }));
        expect(toast.error).toHaveBeenLastCalledWith('Periksa kembali 4 isian yang belum valid');
        expect(screen.getByText('Lokasi tujuan tidak boleh sama dengan lokasi asal.')).toBeInTheDocument();
        expect(screen.getByText(/Tanggal pindah tidak boleh sebelum tanggal mulai lokasi asal \(01 Agu 2026\)/)).toBeInTheDocument();
        expect(screen.getByLabelText('Alamat tujuan')).toHaveValue('Balige');

        fireEvent.change(screen.getByLabelText('Lokasi tujuan baru'), { target: { value: 'PT Inalum' } });
        fireEvent.change(screen.getByLabelText('Tanggal pindah'), { target: { value: '2026-09-15' } });
        fireEvent.change(screen.getByLabelText('Posisi baru'), { target: { value: 'Operator' } });
        fireEvent.change(screen.getByLabelText('Pembimbing industri baru'), { target: { value: 'Bu Rina' } });
        fireEvent.change(screen.getByLabelText('Kontak pembimbing baru'), { target: { value: '0813' } });
        fireEvent.change(screen.getByLabelText('Alasan perpindahan'), { target: { value: 'Kompetensi' } });
        pilih('Pihak yang menyetujui', 'kepala_sekolah');

        // Dokumen: terlalu besar, batal, lalu dipilih
        const besar = new File(['x'], 'besar.pdf', { type: 'application/pdf' });
        Object.defineProperty(besar, 'size', { value: 6 * 1024 * 1024 });
        fireEvent.click(screen.getByRole('button', { name: 'Pilih dokumen' }));
        fireEvent.change(screen.getByLabelText('Berkas dokumen pendukung'), { target: { files: [besar] } });
        expect(toast.error).toHaveBeenLastCalledWith('Ukuran dokumen maksimal 5 MB');
        fireEvent.change(screen.getByLabelText('Berkas dokumen pendukung'), { target: { files: [] } });
        const dok = new File(['x'], 'surat.pdf', { type: 'application/pdf' });
        fireEvent.change(screen.getByLabelText('Berkas dokumen pendukung'), { target: { files: [dok] } });
        fireEvent.click(screen.getByRole('button', { name: 'Batalkan dokumen' }));
        expect(screen.getByText('Belum ada dokumen')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Berkas dokumen pendukung'), { target: { files: [dok] } });
        expect(screen.getByText('surat.pdf')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: /Simpan Perpindahan Lokasi/ }));
        const dialog = screen.getByRole('dialog', { name: 'Konfirmasi Perpindahan Lokasi' });
        expect(within(dialog).getByText('Andreas · 001')).toBeInTheDocument();
        expect(within(dialog).getByText('Kepala Sekolah')).toBeInTheDocument();
        fireEvent.click(within(dialog).getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getByRole('button', { name: /Simpan Perpindahan Lokasi/ }));

        api.simpanPerpindahan.mockRejectedValueOnce(galat('Lokasi asal sudah pernah dipindahkan'));
        const ya = screen.getByRole('button', { name: /Ya, Simpan Perpindahan/ });
        expect(ya).toBeDisabled();
        fireEvent.click(screen.getByRole('checkbox'));
        await act(async () => fireEvent.click(ya));
        expect(toast.error).toHaveBeenLastCalledWith('Lokasi asal sudah pernah dipindahkan');
        await act(async () => fireEvent.click(screen.getByRole('button', { name: /Ya, Simpan Perpindahan/ })));
        expect(api.simpanPerpindahan).toHaveBeenLastCalledWith(
            expect.objectContaining({ lokasi_asal_id: 'l1', nama_perusahaan: 'PT Inalum', disetujui_oleh: 'kepala_sekolah', dokumen: dok }),
        );
        expect(toast.success).toHaveBeenLastCalledWith('Perpindahan lokasi PKL disimpan');
        await waitFor(() => expect(api.getLokasi).toHaveBeenCalledTimes(2));
        expect(screen.getByLabelText('Kelas perpindahan')).toHaveValue('');
    });

    it('form kosong, kelas tanpa siswa aktif, reset, dan tabel terbaru', async () => {
        window.history.replaceState({}, '', '/vokasi/perpindahan-pkl?lokasi=l5');
        renderWithInertia(<VokasiPklPerpindahan />);
        await screen.findByText('Perpindahan Terbaru');
        expect(screen.getByLabelText('Kelas perpindahan')).toHaveValue('');
        expect(screen.getByLabelText('Lokasi asal')).toHaveValue('PT Toba');
        fireEvent.change(screen.getByLabelText('Tanggal pindah'), { target: { value: '' } });
        fireEvent.click(screen.getByRole('button', { name: /Simpan Perpindahan Lokasi/ }));
        expect(toast.error).toHaveBeenLastCalledWith('Periksa kembali 6 isian yang belum valid');
        expect(screen.getByText('Lokasi tujuan wajib diisi')).toBeInTheDocument();
        expect(screen.getByText('Tanggal pindah wajib diisi')).toBeInTheDocument();
        pilih('Kelas perpindahan', 'k2');
        expect(screen.getByText('Tidak ada siswa berstatus PKL Aktif di kelas ini')).toBeInTheDocument();
        pilih('Kelas perpindahan', 'k1');
        pilih('Siswa perpindahan', 's2');
        expect(screen.getByLabelText('Lokasi asal')).toHaveValue('PT Inalum');
        expect(screen.getByLabelText('NISN siswa')).toHaveValue('');
        fireEvent.change(screen.getByLabelText('Lokasi tujuan baru'), { target: { value: 'PT Baru' } });
        fireEvent.change(screen.getByLabelText('Posisi baru'), { target: { value: 'Staf' } });
        fireEvent.change(screen.getByLabelText('Tanggal pindah'), { target: { value: '2026-10-01' } });
        fireEvent.change(screen.getByLabelText('Alamat tujuan'), { target: { value: 'Medan' } });
        fireEvent.change(screen.getByLabelText('Alasan perpindahan'), { target: { value: 'Dekat rumah' } });
        fireEvent.click(screen.getByRole('button', { name: /Simpan Perpindahan Lokasi/ }));
        expect(within(screen.getByRole('dialog')).getByText('Bunga · –')).toBeInTheDocument();
        fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
        expect(screen.getByLabelText('Lokasi tujuan baru')).toHaveValue('');

        const tabel = screen.getByRole('table');
        expect(within(tabel).getAllByText('PT Inalum')).toHaveLength(2);
        expect(within(tabel).getByText('Waka Humas')).toBeInTheDocument();
        expect(within(tabel).getByText('001 · XII TKJ 1')).toBeInTheDocument();
        menu(/Export Excel/);
        menu(/Import Excel/);
        menu(/Catat Perpindahan/);
        await dipanggilLagi(api.getPerpindahan, () => fireEvent.click(screen.getByRole('button', { name: 'Refresh' })));

        // Riwayat dari tabel
        api.getLokasi.mockImplementation(() => ok([L3, L2]));
        api.getPerpindahan.mockImplementation(() => ok([PINDAH]));
        await act(async () => fireEvent.click(screen.getAllByRole('button', { name: /Lihat Riwayat/ })[0]!));
        expect(await screen.findByText('Linimasa Lokasi PKL')).toBeInTheDocument();
        expect(screen.getByText('Perpindahan #1')).toBeInTheDocument();
        expect(screen.getByText('Penempatan awal')).toBeInTheDocument();
        expect(screen.getByText('Lokasi aktif saat ini')).toBeInTheDocument();
        expect(screen.getByText('Selesai (Dipindahkan)')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Dokumen pendukung/ })).toHaveAttribute('href', '/vokasi/api/pkl/perpindahan/pp1/dokumen');
        expect(screen.getAllByText('1× Pindah')).toHaveLength(1);
        expect(screen.getByText(/Sejak 01 Sep 2026/)).toBeInTheDocument();
        expect(screen.getByText('NISN – · XII TKJ 1')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Catat Perpindahan Lokasi' }));
        fireEvent.click(screen.getByRole('button', { name: 'Riwayat Lokasi Siswa' }));
        expect(await screen.findByText('Linimasa Lokasi PKL')).toBeInTheDocument();
    });

    it('membuka riwayat dari tombol Riwayat dan mencari siswa', async () => {
        window.history.replaceState({}, '', '/vokasi/perpindahan-pkl?tab=riwayat&siswa=s1');
        api.getPerpindahan.mockImplementation(() => ok([]));
        api.getLokasi.mockImplementation((p) => ok(p.siswa_id ? [L1, { ...L4, siswa_id: 's1' }, { ...L2, siswa_id: 's1', tanggal: '2026-07-15' }] : SEMUA_LOKASI()));
        renderWithInertia(<VokasiPklPerpindahan />);
        expect(await screen.findByText('Belum ada riwayat perpindahan')).toBeInTheDocument();
        expect(screen.getByText('Lokasi aktif saat ini')).toBeInTheDocument();
        expect(screen.getByText('Penempatan awal')).toBeInTheDocument();
        expect(screen.getByText('Penempatan ke-2')).toBeInTheDocument();
        expect(screen.getByText('Selesai')).toBeInTheDocument();
        expect(screen.getByText('PT Lama')).toBeInTheDocument();

        // Cari tanpa teks
        const cari = screen.getByLabelText('Cari siswa riwayat');
        fireEvent.change(cari, { target: { value: '' } });
        fireEvent.click(screen.getByRole('button', { name: /Tampilkan/ }));
        expect(toast.error).toHaveBeenLastCalledWith('Ketik nama atau NISN siswa');

        // Tanpa kelas: dari daftar lokasi; banyak cocok → pilihan
        pilih('Kelas riwayat', '');
        fireEvent.change(cari, { target: { value: 'a' } });
        await act(async () => fireEvent.click(screen.getByRole('button', { name: /Tampilkan/ })));
        expect(screen.getByText('Ditemukan 3 siswa. Pilih salah satu:')).toBeInTheDocument();
        api.getLokasi.mockImplementation(() => ok([L4]));
        await act(async () => fireEvent.click(screen.getByRole('button', { name: /Citra/ })));
        expect(screen.getByText('Tidak Ada Lokasi Aktif', { exact: false })).toBeInTheDocument();
        expect(screen.getByText('PKL sudah selesai')).toBeInTheDocument();

        // Tidak cocok
        fireEvent.change(cari, { target: { value: 'zzz' } });
        await act(async () => fireEvent.click(screen.getByRole('button', { name: /Tampilkan/ })));
        expect(toast.error).toHaveBeenLastCalledWith('Siswa tidak ditemukan. Coba pilih kelasnya.');

        // Dengan kelas: siswa kelas, nama persis lewat Enter → belum ada penempatan
        const n = api.getSiswa.mock.calls.length;
        pilih('Kelas riwayat', 'k1');
        await waitFor(() => expect(api.getSiswa.mock.calls.length).toBeGreaterThan(n));
        await act(async () => {});
        api.getLokasi.mockImplementation(() => ok([]));
        fireEvent.change(cari, { target: { value: 'andreas' } });
        await act(async () => fireEvent.keyDown(cari, { key: 'Enter' }));
        expect(screen.getByText('Siswa belum memiliki penempatan PKL')).toBeInTheDocument();
        expect(screen.getByText('Belum Ada Penempatan', { exact: false })).toBeInTheDocument();
        expect(screen.getByText('NISN 001 · XII TKJ 1')).toBeInTheDocument();
        expect(screen.getByText('—')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Input Lokasi PKL/ })).toHaveAttribute('href', '/vokasi/lokasi-pkl');
        fireEvent.keyDown(cari, { key: 'a' });
        fireEvent.change(cari, { target: { value: 'zzz' } });
        await act(async () => fireEvent.click(screen.getByRole('button', { name: /Tampilkan/ })));
        expect(toast.error).toHaveBeenLastCalledWith('Siswa tidak ditemukan di kelas ini');

        // Satu cocok (NISN) dengan TA lain; gagal memuat
        pilih('Tahun ajaran riwayat', 't0');
        api.getLokasi.mockRejectedValueOnce(galat('Riwayat gagal'));
        fireEvent.change(cari, { target: { value: '001' } });
        await act(async () => fireEvent.click(screen.getByRole('button', { name: /Tampilkan/ })));
        expect(toast.error).toHaveBeenLastCalledWith('Riwayat gagal');
        expect(api.getLokasi).toHaveBeenLastCalledWith({ siswa_id: 's1', tahun_ajaran_id: 't0' });

        // Tanpa kelas & gagal mencari; satu hasil dengan siswa tanpa kelas
        pilih('Kelas riwayat', '');
        api.getLokasi.mockRejectedValueOnce(galat('Cari gagal'));
        await act(async () => fireEvent.click(screen.getByRole('button', { name: /Tampilkan/ })));
        expect(toast.error).toHaveBeenLastCalledWith('Cari gagal');
        api.getLokasi.mockImplementation(() => ok([{ ...L2, status: 'aktif', terkunci: false }]));
        fireEvent.change(cari, { target: { value: 'bung' } });
        await act(async () => fireEvent.click(screen.getByRole('button', { name: /Tampilkan/ })));
        expect(screen.getByText('Lokasi aktif saat ini · Penempatan tunggal')).toBeInTheDocument();
        expect(screen.getByText('NISN – · –')).toBeInTheDocument();
    });

    it('gagal memuat data PKL', async () => {
        window.history.replaceState({}, '', '/vokasi/perpindahan-pkl?tab=riwayat&siswa=zzz');
        api.getLokasi.mockRejectedValueOnce(galat('Gagal PKL'));
        taApi.mockImplementation(() => ok([]));
        renderWithInertia(<VokasiPklPerpindahan />);
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal PKL'));
        expect(await screen.findByText(/Cari siswa lalu klik Tampilkan/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Catat Perpindahan Lokasi' }));
        expect(screen.getByText('Belum ada perpindahan lokasi yang tercatat.')).toBeInTheDocument();
        expect(screen.getByText(/Catatan perpindahan yang tersimpan\./)).toBeInTheDocument();
    });
});

describe('Vokasi — Progres PKL', () => {
    const P1: ProgresPkl = {
        id: 'p1',
        penempatan_id: 'l1',
        siswa_id: 's1',
        nama_siswa: 'Andreas',
        nisn: '001',
        kelas_id: 'k1',
        nama_kelas: 'XII TKJ 1',
        nama_perusahaan: 'PT Toba',
        minggu_ke: 1,
        deskripsi: 'Orientasi',
    };
    const P2: ProgresPkl = { ...P1, id: 'p2', siswa_id: 's2', nama_siswa: 'Bunga', nisn: null, kelas_id: null, nama_kelas: null, minggu_ke: 2, deskripsi: '' };

    beforeEach(() => {
        api.getProgres.mockImplementation(() => ok([P1, P2]));
        api.simpanProgres.mockImplementation(() => ok({ id: 'p9' }));
        api.hapusProgres.mockImplementation(() => ok(null));
    });

    it('mengisi, mengubah, dan menghapus progres', async () => {
        renderWithInertia(<VokasiPklProgres />);
        await siap('Minggu 2');
        const form = screen.getByRole('form', { name: 'Form progres PKL' });
        await act(async () => fireEvent.submit(form));
        expect(toast.error).toHaveBeenLastCalledWith('Pilih siswa terlebih dahulu');
        pilih('Kelas', 'k1');
        await screen.findByRole('option', { name: 'Andreas' });
        pilih('Siswa', 's1');
        expect(screen.getByText('Siswa terpilih:')).toBeInTheDocument();
        expect(screen.queryByText('Minggu 2')).not.toBeInTheDocument();
        await act(async () => fireEvent.submit(form));
        expect(toast.error).toHaveBeenLastCalledWith('Minggu ke wajib diisi');
        isi('Contoh: 1', '3');
        isi('Tuliskan aktivitas/progres siswa selama minggu ini...', 'Kabel');
        await act(async () => fireEvent.submit(form));
        expect(api.simpanProgres).toHaveBeenLastCalledWith({ kelas_id: 'k1', siswa_id: 's1', minggu_ke: '3', deskripsi: 'Kabel' }, null);
        expect(toast.success).toHaveBeenLastCalledWith('Progres PKL berhasil disimpan');

        fireEvent.click(screen.getAllByRole('button', { name: 'Edit' })[1]!);
        expect(screen.getByText('Edit Progres PKL')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getAllByRole('button', { name: 'Edit' })[0]!);
        await screen.findByRole('option', { name: 'Andreas' });
        api.simpanProgres.mockRejectedValueOnce(galat('Progres minggu ke-1 untuk siswa ini sudah ada'));
        await act(async () => fireEvent.submit(form));
        expect(toast.error).toHaveBeenLastCalledWith('Progres minggu ke-1 untuk siswa ini sudah ada');
        await act(async () => fireEvent.submit(form));
        expect(api.simpanProgres).toHaveBeenLastCalledWith(expect.objectContaining({ minggu_ke: '1' }), 'p1');
        expect(toast.success).toHaveBeenLastCalledWith('Progres PKL berhasil diperbarui');

        fireEvent.change(screen.getByLabelText('Cari siswa, minggu, atau deskripsi'), { target: { value: 'zzz' } });
        expect(screen.getByText('Tidak ada progres yang cocok')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Cari siswa, minggu, atau deskripsi'), { target: { value: '' } });
        menu(/Export Excel/);
        fireEvent.change(screen.getByLabelText('Cari siswa, minggu, atau deskripsi'), { target: { value: 'orient' } });
        menu(/Tambah Data/);

        vi.mocked(window.confirm).mockReturnValueOnce(false);
        fireEvent.click(screen.getByRole('button', { name: 'Hapus' }));
        await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Hapus' })));
        expect(toast.success).toHaveBeenLastCalledWith('Progres PKL berhasil dihapus');
        api.hapusProgres.mockRejectedValueOnce(galat('Tidak ditemukan'));
        await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Hapus' })));
        expect(toast.error).toHaveBeenLastCalledWith('Tidak ditemukan');
        await dipanggilLagi(api.getProgres, () => fireEvent.click(screen.getByRole('button', { name: 'Refresh' })));
    });

    it('kosong, gagal, dan import', async () => {
        api.getProgres.mockRejectedValueOnce(galat('Progres gagal'));
        renderWithInertia(<VokasiPklProgres />);
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Progres gagal'));
        expect(screen.getByText('Belum ada progres PKL.')).toBeInTheDocument();
        await importExcel([
            { Kelas: 'XII TKJ 1', NISN: '001', 'Minggu Ke': '1', Deskripsi: 'A' },
            { Kelas: 'XII TKJ 1', 'Nama Siswa': 'Bunga', 'Minggu Ke': '2' },
            { Kelas: 'XII TKJ 1', 'Nama Siswa': 'Zed', 'Minggu Ke': '2' },
            { Kelas: 'XII TKJ 1', NISN: '999', 'Minggu Ke': '2' },
            { Kelas: 'XII TKJ 1' },
        ]);
        expect(api.simpanProgres).toHaveBeenCalledTimes(2);
        expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('Siswa "Zed" tidak ditemukan di XII TKJ 1'), expect.anything());
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Import Excel/ }));
        fireEvent.click(screen.getByRole('button', { name: /Unduh Template/ }));
        expect(downloadExcelTemplate).toHaveBeenCalledWith(expect.objectContaining({ fileName: 'template-import-progres-pkl' }));
    });
});

describe('Vokasi — Nilai PKL', () => {
    const nilai = (ubah: Partial<NilaiPkl>): NilaiPkl => ({
        id: 'n1',
        siswa_id: 's1',
        nama_siswa: 'Andreas',
        nisn: '001',
        kelas_id: 'k1',
        nama_kelas: 'XII TKJ 1',
        nilai_praktik: 90,
        nilai_sikap: 80,
        nilai_laporan: 70,
        nilai_akhir: 83,
        predikat: 'Baik',
        catatan: 'Rajin',
        ...ubah,
    });
    const N1 = nilai({});
    const N2 = nilai({
        id: null,
        siswa_id: 's2',
        nama_siswa: 'Bunga',
        nisn: null,
        nilai_praktik: null,
        nilai_sikap: null,
        nilai_laporan: null,
        nilai_akhir: null,
        predikat: null,
        catatan: null,
    });
    const N3 = nilai({ id: 'n3', siswa_id: 's3', nama_siswa: 'Citra', nisn: null, nilai_akhir: 95, predikat: 'Sangat Baik', catatan: null });

    beforeEach(() => {
        api.getNilai.mockImplementation(() => ok({ bobot: { praktik: 50, sikap: 30, laporan: 20, tersimpan: true }, siswa: [N1, N2] }));
        api.simpanNilai.mockImplementation(() => ok({ jumlah: 2 }));
    });

    it('mengisi nilai, bobot, dan menyimpan', async () => {
        renderWithInertia(<VokasiPklNilai />);
        await siap('Pilih kelas terlebih dahulu.');
        pilih('Kelas', 'k1');
        expect(await screen.findByLabelText('Nilai praktik Andreas')).toHaveValue(90);
        expect(screen.getByText(/XII TKJ 1 • isi nilai/)).toBeInTheDocument();
        expect(screen.getByText('83.00')).toBeInTheDocument();
        expect(screen.getAllByText('Rata-rata:')[0]!.querySelector('b')).toHaveTextContent('83');

        // Validasi
        await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Simpan Nilai PKL' })));
        expect(toast.error).toHaveBeenLastCalledWith('Nilai Bunga belum lengkap');
        ['praktik', 'sikap', 'laporan'].forEach((k) => fireEvent.change(screen.getByLabelText(`Nilai ${k} Bunga`), { target: { value: '150' } }));
        fireEvent.change(screen.getByLabelText('Catatan Bunga'), { target: { value: 'Cek' } });
        await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Simpan Nilai PKL' })));
        expect(toast.error).toHaveBeenLastCalledWith('Semua nilai harus angka antara 0 sampai 100');
        ['praktik', 'sikap', 'laporan'].forEach((k) => fireEvent.change(screen.getByLabelText(`Nilai ${k} Bunga`), { target: { value: '60' } }));
        fireEvent.change(screen.getByLabelText('Bobot Praktik'), { target: { value: '60' } });
        expect(screen.getByText('Total Bobot: 110%')).toBeInTheDocument();
        await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Simpan Nilai PKL' })));
        expect(toast.error).toHaveBeenLastCalledWith('Total bobot harus 100%');
        await importExcel([{ NISN: '001' }]);
        expect(toast.error).toHaveBeenLastCalledWith('Total bobot harus 100%');
        fireEvent.change(screen.getByLabelText('Bobot Sikap'), { target: { value: '20' } });

        api.simpanNilai.mockRejectedValueOnce(galat('Total bobot praktik, sikap, dan laporan harus 100%'));
        await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Simpan Nilai PKL' })));
        expect(toast.error).toHaveBeenLastCalledWith('Total bobot praktik, sikap, dan laporan harus 100%');
        await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Simpan Nilai PKL' })));
        expect(api.simpanNilai).toHaveBeenLastCalledWith({
            kelas_id: 'k1',
            bobot: { praktik: 60, sikap: 20, laporan: 20 },
            data_nilai: [
                { siswa_id: 's1', nilai_praktik: 90, nilai_sikap: 80, nilai_laporan: 70, catatan: 'Rajin' },
                { siswa_id: 's2', nilai_praktik: 60, nilai_sikap: 60, nilai_laporan: 60, catatan: 'Cek' },
            ],
        });
        expect(toast.success).toHaveBeenLastCalledWith('Nilai PKL berhasil disimpan');

        fireEvent.change(screen.getByLabelText('Bobot Laporan'), { target: { value: '0' } });
        fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
        await waitFor(() => expect(screen.getByLabelText('Bobot Laporan')).toHaveValue(20));

        fireEvent.change(screen.getByLabelText('Cari nama siswa atau NISN'), { target: { value: 'zzz' } });
        expect(screen.getByText('Tidak ada siswa yang cocok')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Cari nama siswa atau NISN'), { target: { value: '' } });
        menu(/Export Excel/);
        menu(/Tambah Data/);
    });

    it('riwayat nilai, filter, dan import', async () => {
        api.getNilai.mockImplementation(() => ok({ bobot: { praktik: 50, sikap: 30, laporan: 20, tersimpan: false }, siswa: [N1, N2, N3] }));
        renderWithInertia(<VokasiPklNilai />);
        await siap('Pilih kelas terlebih dahulu.');
        await importExcel([{ NISN: '001' }]);
        expect(toast.error).toHaveBeenLastCalledWith('Pilih kelas di tab Input Nilai terlebih dahulu');

        fireEvent.click(screen.getByRole('button', { name: /Riwayat Nilai/ }));
        expect(screen.getByText('Belum ada nilai yang tersimpan. Pilih kelas lalu klik Tampilkan.')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Tampilkan' })).toBeDisabled();
        pilih('Filter Kelas', 'k1');
        api.getNilai.mockRejectedValueOnce(galat('Riwayat gagal'));
        await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Tampilkan' })));
        expect(toast.error).toHaveBeenLastCalledWith('Riwayat gagal');
        await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Tampilkan' })));
        const tabel = screen.getByRole('table');
        expect(within(tabel).getByText('Citra')).toBeInTheDocument();
        expect(within(tabel).queryByText('Bunga')).not.toBeInTheDocument();
        expect(screen.getByText('Tertinggi:').querySelector('b')).toHaveTextContent('95');
        pilih('Filter Predikat', 'Baik');
        expect(within(tabel).queryByText('Citra')).not.toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Cari nama siswa atau NISN riwayat'), { target: { value: 'zzz' } });
        expect(screen.getByText('Coba ubah filter untuk melihat data lainnya.')).toBeInTheDocument();
                fireEvent.change(screen.getByLabelText('Cari nama siswa atau NISN riwayat'), { target: { value: '001' } });
        expect(within(tabel).getByText('Andreas')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Cari nama siswa atau NISN riwayat'), { target: { value: '' } });
        pilih('Filter Predikat', '');
        menu(/Export Excel/);

        // Kembali ke input: kelas sama dengan riwayat → riwayat ikut dimuat ulang setelah simpan
        fireEvent.click(screen.getByRole('button', { name: 'Input Nilai' }));
        pilih('Kelas', 'k1');
        await screen.findByLabelText('Nilai praktik Andreas');
        await importExcel([
            { NISN: '001', 'Nilai Praktik': '100', 'Nilai Sikap': '100', 'Nilai Laporan': '100', Catatan: 'Hebat' },
            { 'Nama Siswa': 'Zed', 'Nilai Praktik': '1', 'Nilai Sikap': '1', 'Nilai Laporan': '1' },
            { 'Nama Siswa': 'Bunga', 'Nilai Praktik': '1' },
            { NISN: '999', 'Nilai Praktik': '1' },
        ]);
        expect(api.simpanNilai).toHaveBeenLastCalledWith(
            expect.objectContaining({
                data_nilai: [
                    { siswa_id: 's1', nilai_praktik: 100, nilai_sikap: 100, nilai_laporan: 100, catatan: 'Hebat' },
                    { siswa_id: 's2', nilai_praktik: 0, nilai_sikap: 0, nilai_laporan: 0, catatan: '' },
                    expect.objectContaining({ siswa_id: 's3' }),
                ],
            }),
        );
        expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('Siswa "Zed" tidak ada di kelas ini'), expect.anything());
        expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('Nilai praktik, sikap, dan laporan wajib diisi'), expect.anything());
        await importExcel([{ 'Nama Siswa': 'Zed' }]);
        expect(api.simpanNilai).toHaveBeenCalledTimes(1);
        await importExcel([]);
        expect(toast.error).toHaveBeenLastCalledWith('File Excel kosong atau tidak berisi data');
        api.simpanNilai.mockRejectedValueOnce(galat('Server gagal'));
        await importExcel([{ NISN: '001', 'Nilai Praktik': '1', 'Nilai Sikap': '1', 'Nilai Laporan': '1' }]);
        expect(toast.error).toHaveBeenLastCalledWith('Server gagal');
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Import Excel/ }));
        fireEvent.click(screen.getByRole('button', { name: /Unduh Template/ }));
        expect(downloadExcelTemplate).toHaveBeenCalledWith(expect.objectContaining({ fileName: 'template-import-nilai-pkl' }));
    });

    it('kelas kosong, gagal memuat, dan simpan setelah riwayat', async () => {
        api.getNilai.mockImplementation(() => ok({ bobot: { praktik: 50, sikap: 30, laporan: 20, tersimpan: true }, siswa: [] }));
        renderWithInertia(<VokasiPklNilai />);
        await siap('Pilih kelas terlebih dahulu.');
        pilih('Kelas', 'k2');
        expect(await screen.findByText('Tidak ada siswa di kelas ini.')).toBeInTheDocument();
        api.getNilai.mockRejectedValueOnce(galat('Nilai gagal'));
        pilih('Kelas', 'k1');
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Nilai gagal'));
        // Simpan dari kelas yang juga dibuka di riwayat
        api.getNilai.mockImplementation(() => ok({ bobot: { praktik: 50, sikap: 30, laporan: 20, tersimpan: true }, siswa: [N1] }));
        pilih('Kelas', 'k2');
        await screen.findByLabelText('Nilai praktik Andreas');
        fireEvent.click(screen.getByRole('button', { name: /Riwayat Nilai/ }));
        pilih('Filter Kelas', 'k2');
        await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Tampilkan' })));
        expect(screen.getByRole('button', { name: /Riwayat Nilai/ })).toHaveTextContent('1');
        fireEvent.click(screen.getByRole('button', { name: 'Input Nilai' }));
        await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Simpan Nilai PKL' })));
        expect(api.getNilai).toHaveBeenCalledTimes(6);
        pilih('Kelas', '');
        await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' })));
        // validasi kelas kosong tidak terjangkau dari tombol; tombol simpan disembunyikan saat tidak ada siswa
        expect(screen.queryByRole('button', { name: 'Simpan Nilai PKL' })).not.toBeInTheDocument();
        pilih('Tahun Ajaran', 't0');
        await waitFor(() => expect(api.getKelas).toHaveBeenLastCalledWith('t0'));
    });
});
