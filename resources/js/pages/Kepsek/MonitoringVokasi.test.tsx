import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import axios from 'axios';
import toast from 'react-hot-toast';
import * as XLSX from 'xlsx';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getDaftarTahunAjaran } from '@/features/bersama/api';
import { monitoringVokasiApi, urlBerkasPimpinan } from '@/features/pimpinan/api';
import type { LokasiPkl, NilaiPkl, NilaiUkk, ProgresPkl, ProgresUkk, SertifikatUkk, SoalUkk } from '@/features/vokasi/api';
import KepsekPkl, { statusNilai } from '@/pages/Kepsek/Pkl';
import KepsekUkk from '@/pages/Kepsek/Ukk';
import { renderWithInertia } from '@/test/render-with-inertia';

vi.mock('@/features/pimpinan/api', async (asli) => ({
    ...(await asli<typeof import('@/features/pimpinan/api')>()),
    monitoringVokasiApi: Object.fromEntries(
        ['getKelas', 'getSiswa', 'getLokasi', 'getProgres', 'getNilai', 'getSoalUkk', 'getProgresUkk', 'getNilaiUkk', 'getSertifikat'].map((n) => [n, vi.fn()]),
    ),
}));
vi.mock('@/features/bersama/api', () => ({ getDaftarTahunAjaran: vi.fn() }));
vi.mock('xlsx', () => ({
    utils: { book_new: vi.fn(() => ({})), json_to_sheet: vi.fn(() => ({})), aoa_to_sheet: vi.fn(() => ({})), sheet_add_json: vi.fn(), book_append_sheet: vi.fn() },
    writeFile: vi.fn(),
}));

const api = vi.mocked(monitoringVokasiApi);
const taApi = vi.mocked(getDaftarTahunAjaran);
const ok = <T,>(data: T) => Promise.resolve({ success: true, message: 'OK', data });
const galat = (message: string) =>
    Object.assign(new axios.AxiosError('x'), { response: { data: { message }, status: 400, statusText: '', headers: {}, config: {} } });
const barisExcel = () => vi.mocked(XLSX.utils.json_to_sheet).mock.calls.at(-1)![0] as Record<string, unknown>[];
const namaFile = () => vi.mocked(XLSX.writeFile).mock.calls.at(-1)![1];
const ekspor = () => {
    fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Export Excel/ }));
};

const KELAS = [
    { id: 'r1', nama_kelas: 'XII TKJ 1', tingkat: 'XII' },
    { id: 'r2', nama_kelas: 'XII RPL 1', tingkat: 'XII' },
];
const SISWA = [
    { id: 's1', nisn: '001', nama_lengkap: 'Andreas' },
    { id: 's2', nisn: null, nama_lengkap: 'Bunga' },
];
const lokasi = (isi: Partial<LokasiPkl> = {}): LokasiPkl => ({
    id: 'l1',
    siswa_id: 's1',
    nama_siswa: 'Andreas',
    nisn: '001',
    kelas_id: 'r1',
    nama_kelas: 'XII TKJ 1',
    tahun_ajaran_id: 't1',
    perusahaan_id: 'p1',
    nama_perusahaan: 'PT Telkom',
    alamat: null,
    posisi: 'Teknisi',
    deskripsi_pekerjaan: null,
    pembimbing_industri: 'Pak Budi',
    kontak_pembimbing: null,
    tanggal: '2026-07-14',
    tanggal_selesai: null,
    tanggal_berakhir: null,
    ada_foto: true,
    status: 'aktif',
    terkunci: false,
    jumlah_pindah: 0,
    ...isi,
});
const progres = (isi: Partial<ProgresPkl> = {}): ProgresPkl => ({
    id: 'g1',
    penempatan_id: 'l1',
    siswa_id: 's1',
    nama_siswa: 'Andreas',
    nisn: '001',
    kelas_id: 'r1',
    nama_kelas: 'XII TKJ 1',
    nama_perusahaan: 'PT Telkom',
    minggu_ke: 1,
    deskripsi: 'Instalasi jaringan',
    ...isi,
});
const nilaiPkl = (isi: Partial<NilaiPkl> = {}): NilaiPkl => ({
    id: 'n1',
    siswa_id: 's1',
    nama_siswa: 'Andreas',
    nisn: '001',
    kelas_id: 'r1',
    nama_kelas: 'XII TKJ 1',
    nilai_praktik: 90,
    nilai_sikap: 80,
    nilai_laporan: 70,
    nilai_akhir: 83,
    predikat: 'B',
    catatan: null,
    ...isi,
});
const BOBOT = { praktik: 50, sikap: 30, laporan: 20, tersimpan: true };

beforeEach(() => {
    Object.values(api).forEach((f) => f.mockReset());
    taApi.mockReset().mockImplementation(() =>
        ok([
            { id: 't1', label: '2026/2027', is_active: true },
            { id: 't0', label: '2025/2026', is_active: false },
        ]),
    );
    api.getKelas.mockImplementation(() => ok(KELAS));
    api.getSiswa.mockImplementation(() => ok(SISWA));
    vi.spyOn(toast, 'error');
});
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

describe('Kepala Sekolah — Monitoring PKL', () => {
    beforeEach(() => {
        api.getLokasi.mockImplementation(() =>
            ok([lokasi(), lokasi({ id: 'l2', siswa_id: 's2', nama_siswa: 'Bunga', ada_foto: false, posisi: null, pembimbing_industri: null }), lokasi({ id: 'l9', kelas_id: 'r2', nama_siswa: 'Lain' })]),
        );
        api.getProgres.mockImplementation(() => ok([progres(), progres({ id: 'g2', minggu_ke: 2 })]));
        api.getNilai.mockImplementation(() =>
            ok({ bobot: BOBOT, siswa: [nilaiPkl(), nilaiPkl({ id: null, siswa_id: 's2', nama_siswa: 'Bunga', nisn: null, nilai_praktik: null, nilai_sikap: null, nilai_laporan: null, nilai_akhir: null, predikat: null })] }),
        );
    });

    it('menampilkan rekap, lokasi, progres, nilai, mencari, dan mengekspor', async () => {
        renderWithInertia(<KepsekPkl />);
        expect(screen.getByRole('heading', { name: 'MONITORING PKL' })).toBeInTheDocument();
        expect(screen.getByText('Pilih Kelas dan klik Tampilkan Data')).toBeInTheDocument();
        expect(await screen.findByRole('option', { name: 'XII TKJ 1' })).toBeInTheDocument();
        expect(api.getKelas).toHaveBeenCalledWith({ tahun_ajaran_id: 't1' });
        expect(screen.getByRole('button', { name: 'Tampilkan Data' })).toBeDisabled();

        fireEvent.change(screen.getByLabelText('Kelas'), { target: { value: 'r1' } });
        fireEvent.click(screen.getByRole('button', { name: 'Tampilkan Data' }));
        expect(screen.getByText('Memuat data PKL...')).toBeInTheDocument();
        expect(await screen.findByText('Rekap Status PKL — XII TKJ 1')).toBeInTheDocument();
        expect(api.getLokasi).toHaveBeenCalledWith({ tahun_ajaran_id: 't1' });
        expect(api.getProgres).toHaveBeenCalledWith({ kelas_id: 'r1', tahun_ajaran_id: 't1' });
        expect(api.getNilai).toHaveBeenCalledWith('r1');
        expect(screen.getByTestId('stat-Total Siswa')).toHaveTextContent('2');
        expect(screen.getByTestId('stat-Input Lokasi PKL')).toHaveTextContent('2');
        expect(screen.getByTestId('stat-Buat Laporan')).toHaveTextContent('1');
        expect(screen.getByTestId('stat-Sudah Dinilai')).toHaveTextContent('1');

        const baris = within(screen.getByRole('row', { name: /Andreas/ }));
        expect(baris.getByText('✓ 2 Minggu')).toBeInTheDocument();
        expect(baris.getByText('✓ 83.0')).toBeInTheDocument();
        expect(baris.getByText('✓ Lengkap')).toBeInTheDocument();
        expect(within(screen.getByRole('row', { name: /Bunga/ })).getByText('Belum Lengkap')).toBeInTheDocument();

        ekspor();
        expect(barisExcel()).toEqual([
            { No: 1, 'Nama Siswa': 'Andreas', NISN: '001', 'Lokasi PKL': 'Sudah', 'Progres PKL': '2 minggu', 'Nilai PKL': '83.0', Status: 'Lengkap' },
            { No: 2, 'Nama Siswa': 'Bunga', NISN: '-', 'Lokasi PKL': 'Sudah', 'Progres PKL': 'Belum', 'Nilai PKL': 'Belum', Status: 'Belum lengkap' },
        ]);
        expect(namaFile()).toBe('rekap-pkl-XII-TKJ-1.xlsx');

        fireEvent.click(screen.getByRole('button', { name: /Lokasi PKL/ }));
        expect(screen.queryByText('Lain')).not.toBeInTheDocument();
        expect(screen.getByText('Pak Budi')).toBeInTheDocument();
        expect(screen.getAllByText('14 Jul 2026')).toHaveLength(2);
        fireEvent.click(screen.getByRole('button', { name: 'Foto lokasi Andreas' }));
        expect(screen.getByRole('dialog', { name: 'Foto Lokasi PKL' })).toBeInTheDocument();
        expect(screen.getByAltText('Foto')).toHaveAttribute('src', '/pimpinan/api/vokasi/pkl/lokasi/l1/foto');
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Cari nama siswa, NISN, atau perusahaan'), { target: { value: 'zzz' } });
        expect(screen.getByText('Belum ada siswa yang menginput lokasi PKL')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: /Laporan Progres/ }));
        expect(screen.getByText('Belum ada laporan progres dari kelas ini')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Cari nama siswa, NISN, atau perusahaan'), { target: { value: 'andreas' } });
        expect(screen.getByText('Minggu 2')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: /Nilai PKL/ }));
        expect(screen.getByText(/Bobot: Praktik 50% · Sikap 30% · Laporan 20%/)).toBeInTheDocument();
        expect(screen.getByText('83.0')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Cari nama siswa, NISN, atau perusahaan'), { target: { value: '' } });
        expect(screen.getByText('Belum Dinilai')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Cari nama siswa, NISN, atau perusahaan'), { target: { value: 'zzz' } });
        expect(screen.getByText('Belum ada data nilai PKL')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: /Rekap Siswa/ }));
        expect(screen.getByText('Belum ada data rekap siswa')).toBeInTheDocument();

        api.getSiswa.mockImplementationOnce(() => Promise.reject(galat('Kelas tidak ditemukan')));
        await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Tampilkan Data' })));
        expect(toast.error).toHaveBeenCalledWith('Kelas tidak ditemukan');

        api.getKelas.mockImplementationOnce(() => Promise.reject(new Error('x')));
        fireEvent.change(screen.getByLabelText('Tahun Ajaran'), { target: { value: 't0' } });
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat daftar kelas'));
        expect(screen.getByText('Pilih Kelas dan klik Tampilkan Data')).toBeInTheDocument();
    });

    it('status nilai dan kelas tanpa tahun ajaran', async () => {
        expect(statusNilai(nilaiPkl({ nilai_akhir: 60 }))).toEqual({ label: 'Belum Tuntas', kelas: 'bg-red-100 text-red-700' });
        expect(statusNilai(nilaiPkl()).label).toBe('Tuntas');

        taApi.mockImplementation(() => Promise.reject(new Error('x')));
        api.getNilai.mockImplementation(() => ok({ bobot: BOBOT, siswa: [nilaiPkl({ nilai_akhir: 60 })] }));
        api.getLokasi.mockImplementation(() => ok([]));
        renderWithInertia(<KepsekPkl />);
        await waitFor(() => expect(api.getKelas).toHaveBeenCalledWith({}));
        fireEvent.change(await screen.findByLabelText('Kelas'), { target: { value: 'r1' } });
        await screen.findByRole('option', { name: 'XII TKJ 1' });
        fireEvent.change(screen.getByLabelText('Kelas'), { target: { value: 'r1' } });
        await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Tampilkan Data' })));
        fireEvent.click(screen.getByRole('button', { name: /Nilai PKL/ }));
        expect(screen.getByText('60.0')).toHaveClass('text-red-500');
        expect(screen.getByText('Belum Tuntas')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: /Rekap Siswa/ }));
        expect(within(screen.getByRole('row', { name: /Andreas/ })).getByText('✗ Belum', { selector: 'span' })).toBeInTheDocument();
        ekspor();
        expect(barisExcel()[0]).toMatchObject({ 'Lokasi PKL': 'Belum', 'Nilai PKL': '60.0' });
    });
});

describe('Kepala Sekolah — Monitoring UKK', () => {
    const soal = (isi: Partial<SoalUkk> = {}): SoalUkk => ({
        id: 'q1',
        kelas_id: 'r1',
        nama_kelas: 'XII TKJ 1',
        tahun_ajaran: '2026/2027',
        judul_tugas: 'Instalasi Server',
        instruksi: 'Pasang DNS',
        lampiran: 'https://contoh.id/soal',
        file_nama: 'soal.pdf',
        ada_file: true,
        ...isi,
    });
    const dasar = { siswa_id: 's1', nama_siswa: 'Andreas', nisn: '001', kelas_id: 'r1', nama_kelas: 'XII TKJ 1', soal_id: 'q1', judul_tugas: 'Instalasi Server' };
    const progresUkk = (isi: Partial<ProgresUkk> = {}): ProgresUkk => ({ ...dasar, id: 'pu1', tahap: 'Persiapan', deskripsi: null, link_bukti: null, tanggal: '2026-12-01', ...isi });
    const nilaiUkk: NilaiUkk = { ...dasar, id: 'nu1', nilai_praktik: 90, nilai_sikap: 80, bobot_praktik: 70, bobot_sikap: 30, nilai_akhir: 87, catatan_penguji: null };
    const sertifikat = (isi: Partial<SertifikatUkk> = {}): SertifikatUkk => ({
        id: 'c1',
        siswa_id: 's1',
        nama_siswa: 'Andreas',
        nisn: '001',
        kelas_id: 'r1',
        nama_kelas: 'XII TKJ 1',
        nomor_sertifikat: 'UKK-001',
        tanggal_terbit: '2026-12-10',
        predikat: 'Kompeten',
        catatan: null,
        file_nama: 'sertifikat.pdf',
        ada_file: true,
        ...isi,
    });

    beforeEach(() => {
        api.getSoalUkk.mockImplementation(() =>
            ok([
                soal(),
                soal({ id: 'q2', judul_tugas: 'Kasir', lampiran: null, ada_file: false, file_nama: null }),
                soal({ id: 'q3', judul_tugas: 'Desain Web', lampiran: null, file_nama: null }),
            ]),
        );
        api.getProgresUkk.mockImplementation(() => ok([progresUkk(), progresUkk({ id: 'pu2', tahap: 'Pelaksanaan' })]));
        api.getNilaiUkk.mockImplementation(() => ok([nilaiUkk]));
        api.getSertifikat.mockImplementation(() => ok([sertifikat()]));
    });

    it('rekap status UKK per siswa, berkas sertifikat, cari, dan ekspor', async () => {
        renderWithInertia(<KepsekUkk />);
        expect(screen.getByRole('heading', { name: 'MONITORING UKK' })).toBeInTheDocument();
        expect(screen.getByText('Pilih kelas lalu klik Tampilkan Data')).toBeInTheDocument();
        await screen.findByRole('option', { name: 'XII TKJ 1' });
        fireEvent.change(screen.getByLabelText('Kelas'), { target: { value: 'r1' } });

        let selesai: (v: unknown) => void = () => undefined;
        api.getSiswa.mockImplementationOnce(() => new Promise((r) => (selesai = r)) as never);
        fireEvent.click(screen.getByRole('button', { name: 'Tampilkan Data' }));
        expect(screen.getByRole('button', { name: 'Memuat...' })).toBeDisabled();
        await act(async () => selesai(ok(SISWA)));
        expect(api.getNilaiUkk).toHaveBeenCalledWith({ kelas_id: 'r1', tahun_ajaran_id: 't1' });
        expect(screen.getByText('Rekap Status UKK — XII TKJ 1')).toBeInTheDocument();
        expect(screen.getByTestId('stat-Sudah Ada Progres')).toHaveTextContent('1');
        expect(screen.getByTestId('stat-Belum Bersertifikat')).toHaveTextContent('1');

        const andreas = within(screen.getByRole('row', { name: /Andreas/ }));
        expect(andreas.getByText('✓ 2 Tahap')).toBeInTheDocument();
        expect(andreas.getByText('✓ 87.0')).toBeInTheDocument();
        expect(andreas.getByText('UKK-001')).toBeInTheDocument();
        expect(andreas.getByRole('link', { name: 'Lihat sertifikat.pdf' })).toHaveAttribute('href', '/pimpinan/api/vokasi/ukk/sertifikat/c1/berkas');
        expect(andreas.getByRole('link', { name: 'Unduh sertifikat.pdf' })).toHaveAttribute('href', '/pimpinan/api/vokasi/ukk/sertifikat/c1/berkas?unduh=1');
        expect(andreas.getByText('✓ Lengkap')).toBeInTheDocument();
        expect(within(screen.getByRole('row', { name: /Bunga/ })).getAllByText('✗ Belum')).toHaveLength(3);

        ekspor();
        expect(barisExcel()).toEqual([
            { No: 1, 'Nama Siswa': 'Andreas', NISN: '001', 'Progres UKK': '2 tahap', 'Nilai UKK': '87.0', Sertifikat: 'Sudah', 'Nomor Sertifikat': 'UKK-001', Status: 'Lengkap' },
            { No: 2, 'Nama Siswa': 'Bunga', NISN: '-', 'Progres UKK': 'Belum', 'Nilai UKK': 'Belum', Sertifikat: 'Belum', 'Nomor Sertifikat': '-', Status: 'Belum lengkap' },
        ]);
        expect(namaFile()).toBe('rekap-ukk-XII-TKJ-1.xlsx');

        fireEvent.change(screen.getByLabelText('Cari nama siswa atau NISN'), { target: { value: 'zzz' } });
        expect(screen.getByText('Belum ada data siswa pada kelas ini')).toBeInTheDocument();

        api.getSertifikat.mockImplementationOnce(() => ok([sertifikat({ ada_file: false })]));
        fireEvent.change(screen.getByLabelText('Cari nama siswa atau NISN'), { target: { value: '' } });
        await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Tampilkan Data' })));
        expect(screen.queryByRole('link', { name: /sertifikat/ })).not.toBeInTheDocument();

        api.getSertifikat.mockImplementationOnce(() => ok([sertifikat({ file_nama: null })]));
        await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Tampilkan Data' })));
        expect(screen.getByRole('link', { name: 'Lihat UKK-001' })).toBeInTheDocument();

        api.getNilaiUkk.mockImplementationOnce(() => Promise.reject(new Error('x')));
        await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Tampilkan Data' })));
        expect(toast.error).toHaveBeenCalledWith('Gagal memuat data UKK');
    });

    it('bank soal UKK dengan dokumen dan link', async () => {
        renderWithInertia(<KepsekUkk />);
        fireEvent.click(screen.getByRole('button', { name: 'Bank Soal UKK' }));
        expect(screen.queryByRole('combobox', { name: 'Kelas' })).not.toBeInTheDocument();
        expect(await screen.findByText('Instalasi Server')).toBeInTheDocument();
        expect(screen.getByText('3 SOAL')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Lihat Desain Web' })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Lihat soal.pdf' })).toHaveAttribute('href', '/pimpinan/api/vokasi/ukk/soal/q1/berkas');
        expect(screen.getByRole('link', { name: 'Buka Link' })).toHaveAttribute('href', 'https://contoh.id/soal');
        expect(within(screen.getByRole('row', { name: /Kasir/ })).getByText('—')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Cari judul tugas, instruksi, atau kelas'), { target: { value: 'server' } });
        expect(screen.queryByText('Kasir')).not.toBeInTheDocument();
        expect(screen.queryByText('Desain Web')).not.toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Cari judul tugas, instruksi, atau kelas'), { target: { value: 'zzz' } });
        expect(screen.getByText('Belum ada soal UKK yang disusun')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Menu aksi' })).toBeInTheDocument();
    });

    it('gagal memuat kelas dan soal', async () => {
        api.getKelas.mockImplementation(() => Promise.reject(new Error('x')));
        api.getSoalUkk.mockImplementation(() => Promise.reject(new Error('x')));
        renderWithInertia(<KepsekUkk />);
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat bank soal UKK'));
        expect(toast.error).toHaveBeenCalledWith('Gagal memuat daftar kelas');
        fireEvent.click(screen.getByRole('button', { name: 'Bank Soal UKK' }));
        expect(screen.getByText('Belum ada soal UKK yang disusun')).toBeInTheDocument();
    });
});

describe('API monitoring vokasi pimpinan', () => {
    it('memanggil endpoint /pimpinan/api/vokasi', async () => {
        const { monitoringVokasiApi: asli } = await vi.importActual<typeof import('@/features/pimpinan/api')>('@/features/pimpinan/api');
        const get = vi.spyOn(axios, 'get').mockResolvedValue({ data: { success: true, message: 'OK', data: [] } });
        await asli.getKelas({});
        await asli.getSiswa('r1');
        await asli.getLokasi({});
        await asli.getProgres({});
        await asli.getNilai('r1');
        await asli.getSoalUkk({});
        await asli.getProgresUkk({});
        await asli.getNilaiUkk({});
        await asli.getSertifikat({});
        expect(get.mock.calls.map((c) => c[0])).toEqual(
            ['/kelas', '/siswa', '/pkl/lokasi', '/pkl/progres', '/pkl/nilai', '/ukk/soal', '/ukk/progres', '/ukk/nilai', '/ukk/sertifikat'].map((u) => `/pimpinan/api/vokasi${u}`),
        );
        expect(urlBerkasPimpinan('lokasi', 'l1', true)).toBe('/pimpinan/api/vokasi/pkl/lokasi/l1/foto?unduh=1');
    });
});
