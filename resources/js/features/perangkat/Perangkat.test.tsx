import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import axios from 'axios';
import toast from 'react-hot-toast';
import * as XLSX from 'xlsx';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { inputNilaiApi } from '@/features/input-nilai/api';
import PerangkatPembelajaranIndex from '@/pages/Guru/PerangkatPembelajaran/Index';
import { renderWithInertia } from '@/test/render-with-inertia';
import type { SharedProps } from '@/types';

import { type Perangkat, perangkatApi } from './api';

vi.mock('./api', async (asli) => ({
    ...(await asli<typeof import('./api')>()),
    perangkatApi: { getDaftar: vi.fn(), unggah: vi.fn(), hapus: vi.fn() },
}));

vi.mock('@/features/input-nilai/api', async (asli) => ({
    ...(await asli<typeof import('@/features/input-nilai/api')>()),
    inputNilaiApi: { getTahunAjaran: vi.fn() },
}));

vi.mock('xlsx', () => ({
    utils: { book_new: vi.fn(() => ({})), json_to_sheet: vi.fn(() => ({})), book_append_sheet: vi.fn() },
    writeFile: vi.fn(),
}));

const api = vi.mocked(perangkatApi);
const nilaiApi = vi.mocked(inputNilaiApi);
const ok = <T,>(data: T, message = 'OK') => Promise.resolve({ success: true, message, data });

const doc = (isi: Partial<Perangkat> = {}): Perangkat => ({
    id: 'd1',
    nama_dokumen: 'RPP Bab 1',
    jenis_dokumen: 'RPP',
    file_name: 'rpp-bab-1.pdf',
    file_mime: 'application/pdf',
    versi: 1,
    parent_id: null,
    tanggal_upload: '2026-12-14 08:05',
    status_review: 'menunggu',
    catatan_review: null,
    peran_reviewer: null,
    ...isi,
});

const DAFTAR = [
    doc(),
    doc({
        id: 'd2',
        nama_dokumen: 'Silabus TKJ',
        jenis_dokumen: 'Silabus',
        file_name: 'silabus.docx',
        status_review: 'revisi',
        catatan_review: 'Lengkapi asesmen',
        peran_reviewer: 'kepala-sekolah',
    }),
    doc({
        id: 'd3',
        nama_dokumen: 'Modul Jaringan',
        jenis_dokumen: 'Modul',
        file_name: '',
        versi: 2,
        parent_id: 'd0',
        status_review: 'ditolak',
        catatan_review: 'Tidak sesuai kurikulum',
        peran_reviewer: 'waka-sekolah',
    }),
    doc({ id: 'd4', nama_dokumen: 'Prota Lama', jenis_dokumen: 'Prota', status_review: 'disetujui', catatan_review: 'Bagus' }),
    doc({ id: 'd5', nama_dokumen: 'Aneh', status_review: 'arsip' }),
];

const galat = (message: string) =>
    Object.assign(new axios.AxiosError('x'), { response: { data: { message }, status: 400, statusText: '', headers: {}, config: {} } });

const berkas = (nama = 'rpp.pdf') => new File(['%PDF'], nama, { type: 'application/pdf' });

const AUTH = { auth: { user: { nama_lengkap: 'Bu Rina' } } } as unknown as Partial<SharedProps>;

describe('Halaman Perangkat Pembelajaran', () => {
    beforeEach(() => {
        nilaiApi.getTahunAjaran.mockImplementation(() =>
            ok([
                { id: 't0', label: '2025/2026', is_active: false },
                { id: 't1', label: '2026/2027', is_active: true },
            ]),
        );
        api.getDaftar.mockImplementation(() => ok(DAFTAR));
        vi.spyOn(toast, 'error');
        vi.spyOn(toast, 'success');
    });

    afterEach(() => vi.restoreAllMocks());

    it('menampilkan daftar, status review, filter, dan ekspor', async () => {
        renderWithInertia(<PerangkatPembelajaranIndex />, AUTH);
        expect(screen.getByText(/· Bu Rina/)).toBeInTheDocument();
        expect(screen.getByText('Memuat data...')).toBeInTheDocument();
        expect(await screen.findByText('RPP Bab 1')).toBeInTheDocument();
        expect(api.getDaftar).toHaveBeenCalledWith({ tahun_ajaran_id: 't1' });

        // Status dan catatan
        expect(screen.getByText('2 dokumen memerlukan revisi atau perlu diunggah ulang')).toBeInTheDocument();
        expect(screen.getAllByText(/Menunggu Review/)).toHaveLength(2); // status tak dikenal = menunggu
        expect(screen.getByText('Lengkapi asesmen')).toHaveClass('text-blue-700');
        expect(screen.getByText('Tidak sesuai kurikulum')).toHaveClass('text-red-600');
        expect(screen.getByText('Bagus')).toHaveClass('text-gray-500');
        expect(screen.getByText('Versi 2')).toBeInTheDocument();
        expect(screen.getByText('Prota')).toHaveClass('bg-gray-100');
        expect(screen.getByText('5 FILE')).toBeInTheDocument();

        // Tautan lihat dan unduh
        expect(screen.getByRole('link', { name: 'Lihat RPP Bab 1' })).toHaveAttribute('href', '/guru/perangkat/d1/berkas');
        expect(screen.getByRole('link', { name: 'Lihat RPP Bab 1' })).toHaveAttribute('target', '_blank');
        expect(screen.getByRole('link', { name: 'Download RPP Bab 1' })).toHaveAttribute('href', '/guru/perangkat/d1/berkas?unduh=1');
        expect(screen.queryByRole('button', { name: 'Upload revisi RPP Bab 1' })).not.toBeInTheDocument();

        // Lihat Sekarang menyaring status revisi
        fireEvent.click(screen.getByRole('button', { name: 'Lihat Sekarang' }));
        expect(screen.getByLabelText('Saring status')).toHaveValue('revisi');
        expect(screen.getByText('1 FILE')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Saring status'), { target: { value: '' } });
        fireEvent.change(screen.getByLabelText('Saring jenis'), { target: { value: 'Modul' } });
        expect(screen.getByText('Modul Jaringan')).toBeInTheDocument();
        expect(screen.queryByText('RPP Bab 1')).not.toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Saring jenis'), { target: { value: '' } });

        // Pencarian (termasuk catatan) dan ekspor
        fireEvent.change(screen.getByLabelText('Cari nama dokumen, file, jenis, atau status'), { target: { value: 'kurikulum' } });
        expect(screen.getByText('1 FILE')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Export Excel/ }));
        expect(XLSX.utils.json_to_sheet).toHaveBeenCalledWith([
            {
                No: 1,
                'Nama Dokumen': 'Modul Jaringan',
                'Nama File': '-',
                Versi: 2,
                Jenis: 'Modul',
                'Tanggal Upload': '2026-12-14 08:05',
                'Status Review': 'ditolak',
                'Catatan Kepsek': 'Tidak sesuai kurikulum',
            },
        ]);
        expect(XLSX.writeFile).toHaveBeenCalledWith(expect.anything(), 'perangkat-ajar-saya.xlsx');
        fireEvent.change(screen.getByLabelText('Cari nama dokumen, file, jenis, atau status'), { target: { value: 'aneh' } });
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Export Excel/ }));
        expect(XLSX.utils.json_to_sheet).toHaveBeenLastCalledWith([expect.objectContaining({ 'Catatan Kepsek': '-' })]);
        fireEvent.change(screen.getByLabelText('Cari nama dokumen, file, jenis, atau status'), { target: { value: 'zzz' } });
        expect(screen.getByText('Tidak ada dokumen yang cocok')).toBeInTheDocument();

        // Menu: impor tidak tersedia; Upload Dokumen menggulir ke form
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Import Excel/ }));
        expect(toast.error).toHaveBeenCalledWith('Import Excel tidak tersedia. Perangkat memerlukan unggah file dokumen.');
        const gulir = vi.fn();
        Element.prototype.scrollIntoView = gulir;
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Upload Dokumen/ }));
        expect(gulir).toHaveBeenCalled();

        // Ganti tahun ajaran dan gagal memuat
        api.getDaftar.mockImplementationOnce(() => Promise.reject(galat('Tahun ajaran tidak ditemukan')));
        fireEvent.change(screen.getByLabelText('Tahun Ajaran'), { target: { value: 't0' } });
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Tahun ajaran tidak ditemukan'));
        api.getDaftar.mockImplementationOnce(() => ok([]));
        fireEvent.change(screen.getByLabelText('Tahun Ajaran'), { target: { value: '' } });
        await waitFor(() => expect(api.getDaftar).toHaveBeenLastCalledWith({}));
        fireEvent.change(screen.getByLabelText('Cari nama dokumen, file, jenis, atau status'), { target: { value: '' } });
        expect(await screen.findByText('Belum ada dokumen yang sesuai filter')).toBeInTheDocument();
        expect(screen.queryByText(/memerlukan revisi/)).not.toBeInTheDocument();
    });

    it('mengunggah dokumen baru', async () => {
        renderWithInertia(<PerangkatPembelajaranIndex />);
        expect(screen.getByText(/· Guru/)).toBeInTheDocument();
        await screen.findByText('RPP Bab 1');
        const form = screen.getByRole('form', { name: 'Upload Dokumen Baru' });

        fireEvent.click(within(form).getByRole('button', { name: 'Upload Dokumen' }));
        expect(toast.error).toHaveBeenCalledWith('Nama dokumen wajib diisi');
        fireEvent.change(within(form).getByLabelText('Nama Dokumen'), { target: { value: '  Modul Bab 2 ' } });
        fireEvent.click(within(form).getByRole('button', { name: 'Upload Dokumen' }));
        expect(toast.error).toHaveBeenCalledWith('Pilih file terlebih dahulu');

        fireEvent.change(within(form).getByLabelText('Jenis Dokumen'), { target: { value: 'Modul' } });
        const input = within(form).getByLabelText('File (PDF/DOCX/Gambar)');
        fireEvent.change(input, { target: { files: [berkas('modul.pdf')] } });

        api.unggah.mockImplementationOnce(() => Promise.reject(galat('File harus PDF, DOC, DOCX, JPG, atau PNG maksimal 20 MB')));
        fireEvent.click(within(form).getByRole('button', { name: 'Upload Dokumen' }));
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('File harus PDF, DOC, DOCX, JPG, atau PNG maksimal 20 MB'));

        api.unggah.mockImplementationOnce(() => ok(doc({ id: 'd9' })));
        fireEvent.click(within(form).getByRole('button', { name: 'Upload Dokumen' }));
        expect(within(form).getByRole('button', { name: 'Mengupload...' })).toBeDisabled();
        await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Dokumen berhasil diupload!'));
        expect(api.unggah).toHaveBeenLastCalledWith({ nama_dokumen: 'Modul Bab 2', jenis_dokumen: 'Modul', file: expect.any(File) });
        expect(within(form).getByLabelText('Nama Dokumen')).toHaveValue('');
        expect(within(form).getByLabelText('Jenis Dokumen')).toHaveValue('RPP');
        expect(api.getDaftar).toHaveBeenCalledTimes(2);

        // File dikosongkan lagi
        fireEvent.change(input, { target: { files: [] } });
        fireEvent.change(within(form).getByLabelText('Nama Dokumen'), { target: { value: 'Lagi' } });
        fireEvent.click(within(form).getByRole('button', { name: 'Upload Dokumen' }));
        expect(toast.error).toHaveBeenLastCalledWith('Pilih file terlebih dahulu');
    });

    it('mengunggah revisi dan menghapus dokumen', async () => {
        renderWithInertia(<PerangkatPembelajaranIndex />);
        await screen.findByText('RPP Bab 1');

        // Revisi dokumen versi pertama: parent_id = id dokumen itu.
        fireEvent.click(screen.getByRole('button', { name: 'Upload revisi Silabus TKJ' }));
        let modal = screen.getByRole('dialog', { name: 'Upload Revisi Dokumen' });
        expect(within(modal).getByText('Catatan dari Kepala Sekolah')).toBeInTheDocument();
        expect(within(modal).getByText('Lengkapi asesmen')).toBeInTheDocument();
        fireEvent.click(within(modal).getByRole('button', { name: 'Upload Revisi' }));
        expect(toast.error).toHaveBeenCalledWith('Pilih file revisi terlebih dahulu');
        fireEvent.change(within(modal).getByLabelText('File Revisi'), { target: { files: [berkas('silabus-v2.pdf')] } });
        fireEvent.change(within(modal).getByLabelText('Nama Dokumen'), { target: { value: '   ' } });

        api.unggah.mockImplementationOnce(() => Promise.reject(new Error('putus')));
        fireEvent.click(within(modal).getByRole('button', { name: 'Upload Revisi' }));
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal mengunggah revisi'));

        api.unggah.mockImplementationOnce(() => ok(doc(), 'Revisi berhasil diunggah. Menunggu review ulang kepala sekolah.'));
        fireEvent.click(within(modal).getByRole('button', { name: 'Upload Revisi' }));
        expect(within(modal).getByRole('button', { name: 'Mengunggah...' })).toBeDisabled();
        await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Revisi berhasil diunggah. Menunggu review ulang kepala sekolah.'));
        expect(api.unggah).toHaveBeenLastCalledWith({
            nama_dokumen: 'Silabus TKJ',
            jenis_dokumen: 'Silabus',
            file: expect.any(File),
            parent_id: 'd2',
        });
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

        // Revisi dari revisi: parent_id = dokumen akar. Catatan dari waka. Tutup lewat latar dan Batal.
        fireEvent.click(screen.getByRole('button', { name: 'Upload revisi Modul Jaringan' }));
        modal = screen.getByRole('dialog', { name: 'Upload Revisi Dokumen' });
        expect(within(modal).getByText('Catatan dari Wakil Kepala Sekolah')).toBeInTheDocument();
        fireEvent.click(modal);
        fireEvent.click(modal.parentElement!);
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Upload revisi Modul Jaringan' }));
        modal = screen.getByRole('dialog');
        fireEvent.change(within(modal).getByLabelText('File Revisi'), { target: { files: [berkas()] } });
        fireEvent.change(within(modal).getByLabelText('File Revisi'), { target: { files: [] } });
        fireEvent.change(within(modal).getByLabelText('Nama Dokumen'), { target: { value: 'Modul Jaringan v3' } });
        fireEvent.change(within(modal).getByLabelText('File Revisi'), { target: { files: [berkas()] } });
        api.unggah.mockImplementationOnce(() => ok(doc()));
        fireEvent.click(within(modal).getByRole('button', { name: 'Upload Revisi' }));
        await waitFor(() => expect(api.unggah).toHaveBeenLastCalledWith(expect.objectContaining({ nama_dokumen: 'Modul Jaringan v3', parent_id: 'd0' })));
        fireEvent.click(screen.getByRole('button', { name: 'Upload revisi Silabus TKJ' }));
        fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Batal' }));
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

        // Revisi tanpa catatan
        api.getDaftar.mockImplementation(() => ok([doc({ status_review: 'ditolak' })]));
        fireEvent.change(screen.getByLabelText('Tahun Ajaran'), { target: { value: 't0' } });
        fireEvent.click(await screen.findByRole('button', { name: 'Upload revisi RPP Bab 1' }));
        expect(screen.queryByText(/Catatan dari/)).not.toBeInTheDocument();
        fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Batal' }));

        // Hapus: batal, gagal, berhasil
        const konfirmasi = vi.spyOn(window, 'confirm').mockReturnValueOnce(false);
        fireEvent.click(screen.getByRole('button', { name: 'Hapus RPP Bab 1' }));
        expect(konfirmasi).toHaveBeenCalledWith('Hapus dokumen "RPP Bab 1"?');
        expect(api.hapus).not.toHaveBeenCalled();
        konfirmasi.mockReturnValue(true);
        api.hapus.mockImplementationOnce(() => Promise.reject(galat('Dokumen tidak ditemukan')));
        fireEvent.click(screen.getByRole('button', { name: 'Hapus RPP Bab 1' }));
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Dokumen tidak ditemukan'));
        api.hapus.mockImplementationOnce(() => ok(null));
        fireEvent.click(screen.getByRole('button', { name: 'Hapus RPP Bab 1' }));
        await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Dokumen berhasil dihapus'));
        expect(api.hapus).toHaveBeenLastCalledWith('d1');
    });

    it('tahun ajaran gagal dimuat atau tanpa tahun aktif: semua tahun', async () => {
        nilaiApi.getTahunAjaran.mockImplementationOnce(() => Promise.reject(new Error('x')));
        const { unmount } = renderWithInertia(<PerangkatPembelajaranIndex />);
        await waitFor(() => expect(api.getDaftar).toHaveBeenCalledWith({}));
        unmount();

        nilaiApi.getTahunAjaran.mockImplementationOnce(() => ok([{ id: 't0', label: '2025/2026', is_active: false }]));
        renderWithInertia(<PerangkatPembelajaranIndex />);
        await waitFor(() => expect(api.getDaftar).toHaveBeenCalledTimes(2));
        expect(api.getDaftar).toHaveBeenLastCalledWith({});
    });
});
