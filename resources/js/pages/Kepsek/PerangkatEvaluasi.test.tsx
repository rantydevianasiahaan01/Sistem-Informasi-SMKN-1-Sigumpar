import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import axios from 'axios';
import toast from 'react-hot-toast';
import * as XLSX from 'xlsx';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getDaftarTahunAjaran } from '@/features/bersama/api';
import { type HasilEvaluasi, kepsekApi, type PerangkatKepsek, urlBerkasPerangkatKepsek } from '@/features/kepsek/api';
import KepsekEvaluasiKinerja, { eksporEvaluasi, hitungTotal, jamInput, predikat, tanggalInput } from '@/pages/Kepsek/EvaluasiKinerja';
import KepsekPerangkatAjar, { tanggalJam } from '@/pages/Kepsek/PerangkatAjar';
import { renderWithInertia } from '@/test/render-with-inertia';

vi.mock('@/features/kepsek/api', async (asli) => ({
    ...(await asli<typeof import('@/features/kepsek/api')>()),
    kepsekApi: Object.fromEntries(['getPerangkat', 'review', 'getRiwayat', 'getGuruEvaluasi', 'getEvaluasi', 'simpanEvaluasi'].map((n) => [n, vi.fn()])),
}));
vi.mock('@/features/bersama/api', () => ({ getDaftarTahunAjaran: vi.fn() }));
vi.mock('xlsx', () => ({
    utils: { book_new: vi.fn(() => ({})), json_to_sheet: vi.fn(() => ({})), aoa_to_sheet: vi.fn(() => ({})), sheet_add_json: vi.fn(), book_append_sheet: vi.fn() },
    writeFile: vi.fn(),
}));

const api = vi.mocked(kepsekApi);
const taApi = vi.mocked(getDaftarTahunAjaran);
const ok = <T,>(data: T) => Promise.resolve({ success: true, message: 'OK', data });
const galat = (message: string) =>
    Object.assign(new axios.AxiosError('x'), { response: { data: { message }, status: 400, statusText: '', headers: {}, config: {} } });
const aksi = () => fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));

const dok = (isi: Partial<PerangkatKepsek> = {}): PerangkatKepsek => ({
    id: 'd1',
    nama_dokumen: 'RPP Matematika',
    jenis_dokumen: 'RPP',
    file_name: 'rpp.pdf',
    file_mime: 'application/pdf',
    versi: 1,
    guru_nama: 'Hotman Pardede',
    nama_mapel: 'Matematika',
    tanggal_upload: '2026-12-01 07:30',
    status_review: 'menunggu',
    catatan_review: null,
    peran_reviewer: null,
    ...isi,
});

beforeEach(() => {
    Object.values(api).forEach((f) => f.mockReset());
    taApi.mockReset().mockImplementation(() =>
        ok([
            { id: 't1', label: '2026/2027', is_active: true },
            { id: 't0', label: '2025/2026', is_active: false },
        ]),
    );
    vi.spyOn(toast, 'error');
    vi.spyOn(toast, 'success');
});
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

describe('Kepala Sekolah — Pemeriksaan Perangkat Ajar', () => {
    const DAFTAR = [
        dok(),
        dok({ id: 'd2', nama_dokumen: 'Modul Jaringan', jenis_dokumen: 'Modul', file_name: 'modul.docx', file_mime: null, versi: 2, guru_nama: 'Sari', status_review: 'revisi', catatan_review: 'Lengkapi' }),
        dok({ id: 'd3', nama_dokumen: 'Foto Kegiatan', jenis_dokumen: 'Lainnya', file_name: 'foto.png', file_mime: 'image/png', status_review: 'disetujui' }),
        dok({ id: 'd4', nama_dokumen: 'Silabus', jenis_dokumen: 'Silabus', status_review: 'aneh' }),
    ];

    it('statistik, filter, pratinjau, unduh, dan ekspor', async () => {
        api.getPerangkat.mockImplementation(() => ok(DAFTAR));
        renderWithInertia(<KepsekPerangkatAjar />, { auth: { user: { id: 'u', username: 'k', nama_lengkap: 'Mangatas', email: null, foto_profil: null, peran: ['kepala-sekolah'], guru_id: null } } });
        expect(screen.getByRole('heading', { name: 'PEMERIKSAAN PERANGKAT AJAR' })).toBeInTheDocument();
        expect(screen.getByText(/· Mangatas/)).toBeInTheDocument();
        expect(await screen.findByText('RPP Matematika')).toBeInTheDocument();
        expect(api.getPerangkat).toHaveBeenCalledWith('t1');
        expect(screen.getByTestId('stat-Total')).toHaveTextContent('4');
        expect(screen.getByTestId('stat-Revisi')).toHaveTextContent('1');
        expect(screen.getByText('4 dokumen ditemukan')).toBeInTheDocument();
        expect(screen.getByText('v2')).toBeInTheDocument();
        expect(screen.getAllByText('Menunggu').length).toBeGreaterThan(1);
        expect(screen.getByText('Lengkapi')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: /Revisi\s*1/ }));
        expect(screen.getByText('1 dokumen ditemukan')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: /Total\s*4/ }));

        fireEvent.change(screen.getByLabelText('Jenis Dokumen'), { target: { value: 'Modul' } });
        expect(screen.getByText('4 dokumen ditemukan')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Cari' }));
        expect(screen.getByText('1 dokumen ditemukan')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
        fireEvent.change(screen.getByLabelText('Status Review'), { target: { value: 'disetujui' } });
        fireEvent.change(screen.getByLabelText('Cari nama dokumen atau nama guru'), { target: { value: 'zzz' } });
        fireEvent.submit(screen.getByRole('button', { name: 'Cari' }).closest('form')!);
        expect(screen.getByText('Tidak ada dokumen ditemukan')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Cari nama dokumen atau nama guru'), { target: { value: 'sari' } });
        fireEvent.change(screen.getByLabelText('Status Review'), { target: { value: '' } });
        fireEvent.click(screen.getByRole('button', { name: 'Cari' }));
        expect(screen.getByText('Modul Jaringan')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Reset' }));

        expect(screen.getByRole('link', { name: 'Download RPP Matematika' })).toHaveAttribute('href', '/kepsek/api/perangkat/d1/berkas?unduh=1');
        fireEvent.click(screen.getByRole('button', { name: 'Lihat RPP Matematika' }));
        let dialog = screen.getByRole('dialog', { name: 'Pratinjau RPP Matematika' });
        expect(dialog.querySelector('iframe')).toHaveAttribute('src', '/kepsek/api/perangkat/d1/berkas');
        fireEvent.click(within(dialog).getByRole('button', { name: '✕ Tutup' }));
        fireEvent.click(screen.getByRole('button', { name: 'Lihat Foto Kegiatan' }));
        expect(screen.getByAltText('Foto Kegiatan')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('dialog').parentElement!);
        fireEvent.click(screen.getByRole('button', { name: 'Lihat Modul Jaringan' }));
        dialog = screen.getByRole('dialog');
        expect(within(dialog).getByText('Versi 2')).toBeInTheDocument();
        expect(within(dialog).getByRole('link', { name: '⬇ Download untuk membuka' })).toHaveAttribute('href', '/kepsek/api/perangkat/d2/berkas?unduh=1');
        fireEvent.click(dialog);
        expect(screen.getByRole('dialog')).toBeInTheDocument();
        fireEvent.click(within(dialog).getByRole('button', { name: '✕ Tutup' }));

        aksi();
        fireEvent.click(screen.getByRole('menuitem', { name: /Export Excel/ }));
        const baris = vi.mocked(XLSX.utils.json_to_sheet).mock.calls.at(-1)![0] as Record<string, unknown>[];
        expect(baris[1]).toMatchObject({ No: 2, Dokumen: 'Modul Jaringan', Versi: 2, Status: 'revisi', 'Catatan Kepsek': 'Lengkapi' });
        expect(baris[0]).toMatchObject({ 'Catatan Kepsek': '-' });

        api.getPerangkat.mockImplementationOnce(() => Promise.reject(new Error('x')));
        fireEvent.click(screen.getByRole('button', { name: '↻ Refresh' }));
        expect(screen.getByText('Memuat dokumen...')).toBeInTheDocument();
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat daftar dokumen perangkat ajar'));
    });

    it('keputusan review dengan validasi catatan', async () => {
        api.getPerangkat.mockImplementation(() => ok(DAFTAR));
        renderWithInertia(<KepsekPerangkatAjar />);
        await screen.findByText('RPP Matematika');
        expect(screen.getByText(/· Kepala Sekolah/)).toBeInTheDocument();

        const baris = within(screen.getByRole('row', { name: /RPP Matematika/ }));
        fireEvent.click(baris.getByRole('button', { name: '✏️ Review' }));
        let dialog = screen.getByRole('dialog', { name: 'Keputusan Review Dokumen' });
        expect(within(dialog).getByText('👤 Hotman Pardede')).toBeInTheDocument();
        fireEvent.click(within(dialog).getByRole('button', { name: /Minta Revisi/ }));
        expect(within(dialog).getByPlaceholderText('Jelaskan bagian yang perlu diperbaiki guru...')).toBeInTheDocument();
        fireEvent.click(within(dialog).getByRole('button', { name: 'Kirim Catatan Revisi' }));
        expect(toast.error).toHaveBeenCalledWith('Catatan revisi wajib diisi agar guru tahu apa yang harus diperbaiki.');
        fireEvent.click(within(dialog).getByRole('button', { name: /Tolak/ }));
        fireEvent.click(within(dialog).getByRole('button', { name: 'Tolak Dokumen' }));
        expect(toast.error).toHaveBeenCalledWith('Alasan penolakan wajib diisi.');
        fireEvent.change(within(dialog).getByRole('textbox'), { target: { value: 'Format salah' } });
        api.review.mockImplementationOnce(() => Promise.reject(galat('Komentar wajib diisi untuk revisi atau penolakan')));
        await act(async () => fireEvent.click(within(dialog).getByRole('button', { name: 'Tolak Dokumen' })));
        expect(toast.error).toHaveBeenCalledWith('Komentar wajib diisi untuk revisi atau penolakan');
        expect(api.review).toHaveBeenLastCalledWith('d1', { status: 'ditolak', komentar: 'Format salah' });

        let selesai: (v: unknown) => void = () => undefined;
        api.review.mockImplementationOnce(() => new Promise((r) => (selesai = r)) as never);
        fireEvent.click(within(dialog).getByRole('button', { name: 'Tolak Dokumen' }));
        expect(within(dialog).getByRole('button', { name: 'Menyimpan...' })).toBeDisabled();
        await act(async () => selesai(ok(dok({ status_review: 'ditolak' }))));
        expect(toast.success).toHaveBeenCalledWith('Dokumen berhasil ditolak');
        expect(api.getPerangkat).toHaveBeenCalledTimes(2);

        fireEvent.click(within(screen.getByRole('row', { name: /Modul Jaringan/ })).getByRole('button', { name: '✏️ Ubah' }));
        dialog = screen.getByRole('dialog', { name: 'Keputusan Review Dokumen' });
        expect(within(dialog).getByRole('textbox')).toHaveValue('Lengkapi');
        api.review.mockImplementationOnce(() => ok(dok()));
        await act(async () => fireEvent.click(within(dialog).getByRole('button', { name: 'Setujui Dokumen' })));
        expect(toast.success).toHaveBeenCalledWith('Dokumen berhasil disetujui');

        fireEvent.click(within(screen.getByRole('row', { name: /Modul Jaringan/ })).getByRole('button', { name: '✏️ Ubah' }));
        dialog = screen.getByRole('dialog', { name: 'Keputusan Review Dokumen' });
        fireEvent.click(within(dialog).getByRole('button', { name: /Minta Revisi/ }));
        api.review.mockImplementationOnce(() => ok(dok()));
        await act(async () => fireEvent.click(within(dialog).getByRole('button', { name: 'Kirim Catatan Revisi' })));
        expect(toast.success).toHaveBeenCalledWith('Dokumen berhasil diminta revisi');

        fireEvent.click(within(screen.getByRole('row', { name: /RPP Matematika/ })).getByRole('button', { name: '✏️ Review' }));
        dialog = screen.getByRole('dialog', { name: 'Keputusan Review Dokumen' });
        fireEvent.click(dialog);
        fireEvent.click(within(dialog).getByRole('button', { name: 'Batal' }));
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        fireEvent.click(within(screen.getByRole('row', { name: /RPP Matematika/ })).getByRole('button', { name: '✏️ Review' }));
        fireEvent.click(screen.getByRole('dialog').parentElement!);
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('riwayat versi dan review, lalu pratinjau versi lama', async () => {
        api.getPerangkat.mockImplementation(() => ok(DAFTAR));
        api.getRiwayat.mockImplementation(() => ok({ versi: [], review: [] }));
        api.getRiwayat.mockImplementationOnce(() =>
            ok({
                versi: [
                    { id: 'v1', nama_dokumen: 'Modul Jaringan', jenis_dokumen: 'Modul', file_name: 'modul-1.pdf', file_mime: 'application/pdf', versi: 1, tanggal_upload: '2026-11-01T01:00:00+00:00', status_review: 'revisi' },
                    { id: 'd2', nama_dokumen: 'Modul Jaringan', jenis_dokumen: 'Modul', file_name: 'modul.docx', file_mime: null, versi: 2, tanggal_upload: null, status_review: 'menunggu' },
                ],
                review: [
                    { id: 'r1', status: 'revisi', komentar: 'Lengkapi', peran_reviewer: 'waka-sekolah', reviewer_nama: null, versi: 1, created_at: '2026-11-02T01:00:00+00:00' },
                    { id: 'r2', status: 'lain', komentar: null, peran_reviewer: 'kepala-sekolah', reviewer_nama: null, versi: 1, created_at: null },
                    { id: 'r3', status: 'disetujui', komentar: null, peran_reviewer: 'kepala-sekolah', reviewer_nama: 'Mangatas', versi: 1, created_at: null },
                ],
            }),
        );
        renderWithInertia(<KepsekPerangkatAjar />);
        await screen.findByText('Modul Jaringan');
        fireEvent.click(within(screen.getByRole('row', { name: /Modul Jaringan/ })).getByRole('button', { name: '📋 Riwayat' }));
        let dialog = screen.getByRole('dialog', { name: 'Riwayat Dokumen & Review' });
        expect(within(dialog).getByText('Memuat riwayat...')).toBeInTheDocument();
        expect(await within(dialog).findByText('Versi Upload (2)')).toBeInTheDocument();
        expect(within(dialog).getByText('01 Nov 2026, 08.00')).toBeInTheDocument();
        expect(within(dialog).getByText('💬 Lengkapi')).toBeInTheDocument();
        expect(within(dialog).getByText(/oleh Wakil Kepala Sekolah · Versi 1/)).toBeInTheDocument();
        expect(within(dialog).getByText(/oleh Kepala Sekolah · Versi 1/)).toBeInTheDocument();
        expect(within(dialog).getByText(/oleh Mangatas/)).toBeInTheDocument();
        fireEvent.click(dialog);
        fireEvent.click(within(dialog).getByRole('button', { name: 'Lihat versi 1' }));
        expect(screen.getByRole('dialog', { name: 'Pratinjau Modul Jaringan' }).querySelector('iframe')).toHaveAttribute('src', '/kepsek/api/perangkat/v1/berkas');
        fireEvent.click(screen.getByRole('button', { name: '✕ Tutup' }));

        api.getRiwayat.mockImplementationOnce(() => Promise.reject(new Error('x')));
        fireEvent.click(within(screen.getByRole('row', { name: /Modul Jaringan/ })).getByRole('button', { name: '📋 Riwayat' }));
        dialog = screen.getByRole('dialog');
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat riwayat'));
        expect(within(dialog).getByText('Tidak ada data versi.')).toBeInTheDocument();
        expect(within(dialog).getByText('Belum ada review dari kepala sekolah.')).toBeInTheDocument();
        fireEvent.click(within(dialog).getByRole('button', { name: '✕ Tutup' }));
        fireEvent.click(within(screen.getByRole('row', { name: /Modul Jaringan/ })).getByRole('button', { name: '📋 Riwayat' }));
        fireEvent.click(screen.getByRole('dialog').parentElement!);
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('format tanggal dan url berkas', () => {
        expect(tanggalJam(null)).toBe('—');
        expect(tanggalJam('2026-12-01 07:30')).toBe('01 Des 2026, 07.30');
        expect(urlBerkasPerangkatKepsek('x')).toBe('/kepsek/api/perangkat/x/berkas');
    });
});

describe('API Kepala Sekolah', () => {
    it('memanggil endpoint /kepsek/api', async () => {
        const { kepsekApi: asli } = await vi.importActual<typeof import('@/features/kepsek/api')>('@/features/kepsek/api');
        const get = vi.spyOn(axios, 'get').mockResolvedValue({ data: { success: true, message: 'OK', data: [] } });
        const post = vi.spyOn(axios, 'post').mockResolvedValue({ data: { success: true, message: 'OK', data: {} } });
        await asli.getPerangkat('t1');
        await asli.getPerangkat('');
        await asli.getRiwayat('d1');
        await asli.getGuruEvaluasi('t1');
        await asli.getEvaluasi('t1');
        await asli.review('d1', { status: 'disetujui', komentar: '' });
        await asli.simpanEvaluasi({ guru_id: 'g1', tahun_ajaran_id: 't1', penilaian: {}, catatan: '' });
        expect(get.mock.calls.map((c) => [c[0], c[1]?.params])).toEqual([
            ['/kepsek/api/perangkat', { tahun_ajaran_id: 't1' }],
            ['/kepsek/api/perangkat', {}],
            ['/kepsek/api/perangkat/d1/riwayat', undefined],
            ['/kepsek/api/evaluasi/guru', { tahun_ajaran_id: 't1' }],
            ['/kepsek/api/evaluasi', { tahun_ajaran_id: 't1' }],
        ]);
        expect(post.mock.calls.map((c) => c[0])).toEqual(['/kepsek/api/perangkat/d1/review', '/kepsek/api/evaluasi']);
    });
});

describe('Kepala Sekolah — Evaluasi Kinerja Guru', () => {
    const GURU = [
        { id: 'g1', nama_lengkap: 'Hotman Pardede', email: 'hotman@demo.local', mapel: [{ nama_mapel: 'PBO', nama_kelas: 'XI RPL 1' }] },
        { id: 'g2', nama_lengkap: 'Sari', email: null, mapel: [] },
    ];
    const hasil = (isi: Partial<HasilEvaluasi> = {}): HasilEvaluasi => ({
        id: 'e1',
        guru_id: 'g1',
        nama_guru: 'Hotman Pardede',
        mapel: 'PBO (XI RPL 1)',
        semester: 'ganjil',
        penilaian: { perencanaan: 90, pelaksanaan: 95, penilaian: 90, pengembangan: 85, kedisiplinan: 100 },
        skor: 92.3,
        predikat: 'Sangat Baik',
        catatan: 'Pertahankan',
        evaluator_nama: 'Mangatas',
        created_at: '2026-12-01T02:00:00+00:00',
        ...isi,
    });

    it('memilih guru, mengisi kriteria, menyimpan, mencari, dan mengekspor', async () => {
        api.getGuruEvaluasi.mockImplementation(() => ok(GURU));
        api.getEvaluasi.mockImplementation(() =>
            ok([
                hasil(),
                hasil({ id: 'e2', nama_guru: 'Sari', mapel: null, skor: 55, predikat: 'Perlu Peningkatan', catatan: null, evaluator_nama: null, created_at: null }),
                hasil({ id: 'e3', nama_guru: 'Budi', skor: 80, predikat: 'Baik' }),
                hasil({ id: 'e4', nama_guru: 'Rina', skor: 65, predikat: 'Cukup' }),
            ]),
        );
        const gulir = vi.fn();
        Element.prototype.scrollIntoView = gulir;
        renderWithInertia(<KepsekEvaluasiKinerja />);
        expect(screen.getByRole('heading', { name: 'EVALUASI KINERJA GURU' })).toBeInTheDocument();
        expect(screen.getByRole('option', { name: 'Memuat guru-mapel...' })).toBeInTheDocument();
        expect(await screen.findByRole('option', { name: 'Hotman Pardede — hotman@demo.local' })).toBeInTheDocument();
        expect(api.getGuruEvaluasi).toHaveBeenCalledWith('t1');
        expect(await screen.findByText('92.3')).toHaveClass('text-green-600');
        expect(screen.getByText('55.0')).toHaveClass('text-red-500');
        expect(screen.getByText('65.0')).toHaveClass('text-yellow-600');
        expect(screen.getByText('Cukup')).toHaveClass('bg-yellow-100');
        expect(screen.getByText('Baik')).toHaveClass('bg-blue-100');

        aksi();
        fireEvent.click(screen.getByRole('menuitem', { name: /Input Evaluasi/ }));
        expect(gulir).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' });
        aksi();
        fireEvent.click(screen.getByRole('menuitem', { name: /Import Excel/ }));
        expect(toast.error).toHaveBeenCalledWith('Import Excel tidak tersedia. Evaluasi memerlukan pemilihan guru dan nilai per kriteria.');
        aksi();
        fireEvent.click(screen.getByRole('menuitem', { name: /Export Excel/ }));
        expect(XLSX.writeFile).toHaveBeenCalled();
        expect(toast.success).toHaveBeenCalledWith('Data berhasil diekspor ke Excel');

        fireEvent.change(screen.getByLabelText('Pilih Guru Mapel'), { target: { value: 'g1' } });
        expect(screen.getByText('Mata Pelajaran yang Diampu')).toBeInTheDocument();
        expect(screen.getByText('Mapel: PBO (XI RPL 1)')).toBeInTheDocument();
        expect(screen.getByText('Email: hotman@demo.local')).toBeInTheDocument();
        expect(screen.getByTestId('nilai-akhir')).toHaveTextContent('0.0 (Perlu Peningkatan)');
        fireEvent.change(screen.getByLabelText('Perencanaan Pembelajaran'), { target: { value: '150' } });
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Evaluasi' }));
        expect(toast.error).toHaveBeenCalledWith('Nilai Perencanaan Pembelajaran harus antara 0 sampai 100');
        for (const [label, v] of [
            ['Perencanaan Pembelajaran', '80'],
            ['Pelaksanaan Pembelajaran', '80'],
            ['Penilaian Hasil Belajar', '80'],
            ['Pengembangan Profesional', '80'],
            ['Kedisiplinan', '80'],
        ] as const) {
            fireEvent.change(screen.getByLabelText(label), { target: { value: v } });
        }
        expect(screen.getByTestId('nilai-akhir')).toHaveTextContent('80.0 (Baik)');
        expect(screen.getByTestId('nilai-akhir')).toHaveClass('text-blue-600');
        fireEvent.change(screen.getByPlaceholderText('Catatan evaluasi dan rekomendasi pengembangan...'), { target: { value: 'Bagus' } });

        api.simpanEvaluasi.mockImplementationOnce(() => Promise.reject(galat('Guru tidak ditemukan')));
        await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Simpan Evaluasi' })));
        expect(toast.error).toHaveBeenCalledWith('Guru tidak ditemukan');

        let selesai: (v: unknown) => void = () => undefined;
        api.simpanEvaluasi.mockImplementationOnce(() => new Promise((r) => (selesai = r)) as never);
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Evaluasi' }));
        expect(screen.getByRole('button', { name: 'Menyimpan...' })).toBeDisabled();
        await act(async () => selesai(ok({ id: 'e3', skor: 80, predikat: 'Baik' })));
        expect(api.simpanEvaluasi).toHaveBeenLastCalledWith({
            guru_id: 'g1',
            tahun_ajaran_id: 't1',
            penilaian: { perencanaan: '80', pelaksanaan: '80', penilaian: '80', pengembangan: '80', kedisiplinan: '80' },
            catatan: 'Bagus',
        });
        expect(toast.success).toHaveBeenCalledWith('Evaluasi kinerja berhasil disimpan');
        expect(screen.getByLabelText('Pilih Guru Mapel')).toHaveValue('');

        fireEvent.change(screen.getByLabelText('Pilih Guru Mapel'), { target: { value: 'g2' } });
        expect(screen.getByText('Mapel: -')).toBeInTheDocument();
        expect(screen.queryByText(/^Email:/)).not.toBeInTheDocument();

        fireEvent.change(screen.getByLabelText('Cari nama guru, mapel, predikat, atau catatan'), { target: { value: 'pertahankan' } });
        expect(screen.queryByText('55.0')).not.toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Cari nama guru, mapel, predikat, atau catatan'), { target: { value: 'zzz' } });
        expect(screen.getByText('Tidak ada evaluasi yang cocok')).toBeInTheDocument();
    });

    it('tanpa guru, gagal memuat, dan tanpa guru dipilih', async () => {
        api.getGuruEvaluasi.mockImplementation(() => ok([]));
        api.getEvaluasi.mockImplementation(() => ok([]));
        renderWithInertia(<KepsekEvaluasiKinerja />);
        expect(await screen.findByText('Belum ada guru yang mengampu mata pelajaran pada tahun ajaran ini.')).toBeInTheDocument();
        expect(await screen.findByText('Belum ada data evaluasi kinerja guru.')).toBeInTheDocument();

        api.getGuruEvaluasi.mockImplementationOnce(() => Promise.reject(new Error('x')));
        api.getEvaluasi.mockImplementationOnce(() => Promise.reject(new Error('x')));
        fireEvent.change(screen.getByLabelText('Tahun Ajaran'), { target: { value: 't0' } });
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal mengambil data guru-mapel'));
        expect(toast.error).toHaveBeenCalledWith('Gagal mengambil hasil evaluasi');
    });

    it('helper skor, predikat, tanggal, dan ekspor dua sheet', () => {
        expect(hitungTotal({ perencanaan: '100', pelaksanaan: 'x' })).toBe(20);
        expect(predikat(60)).toBe('Cukup');
        expect(predikat(95)).toBe('Sangat Baik');
        expect(predikat(75)).toBe('Baik');
        expect(tanggalInput(null)).toBe('-');
        expect(jamInput(null)).toBe('-');
        expect(tanggalInput('2026-12-01T02:00:00+00:00')).toBe('01 Desember 2026');
        expect(jamInput('2026-12-01T02:00:00+00:00')).toBe('09.00.00');

        eksporEvaluasi([hasil(), hasil({ id: 'e2', mapel: null, catatan: null, evaluator_nama: null })], new Date(2026, 11, 1, 9, 5));
        const sheet = vi.mocked(XLSX.utils.aoa_to_sheet).mock.calls;
        const rekap = sheet.at(-2)![0] as unknown[][];
        expect(rekap[3]).toContain('Perencanaan Pembelajaran (20%)');
        expect(rekap[4]).toEqual([1, 'Hotman Pardede', 'PBO (XI RPL 1)', 'ganjil', 90, 95, 90, 85, 100, '92.3', 'Sangat Baik', 'Pertahankan', 'Mangatas', '01 Desember 2026', '09.00.00']);
        expect(rekap[5]!.slice(2, 3)).toEqual(['-']);
        const detail = sheet.at(-1)![0] as unknown[][];
        expect(detail[4]).toEqual([1, 'Hotman Pardede', 'PBO (XI RPL 1)', 'Perencanaan Pembelajaran', 20, 90, '18.00', '01 Desember 2026', '09.00.00']);
        expect(detail[5]!.slice(0, 4)).toEqual(['', '', '', 'Pelaksanaan Pembelajaran']);
        expect(detail[9]).toEqual(['', '', '', 'NILAI AKHIR', 100, '', '92.3', '', '']);
        expect(detail[11]![2]).toBe('-');
        expect(vi.mocked(XLSX.writeFile).mock.calls.at(-1)![1]).toBe('Evaluasi_Kinerja_Guru_20261201_0905.xlsx');
    });
});
