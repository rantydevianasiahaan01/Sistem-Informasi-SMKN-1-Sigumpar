import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import axios from 'axios';
import toast from 'react-hot-toast';
import * as XLSX from 'xlsx';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { inputNilaiApi } from '@/features/input-nilai/api';
import AbsensiSiswaIndex from '@/pages/Guru/AbsensiSiswa/Index';
import { renderWithInertia } from '@/test/render-with-inertia';

import { absensiSiswaApi, type BarisRekapAbsen, type JadwalAbsen, type PengampuAbsen, type SiswaAbsen } from './api';

vi.mock('./api', async (asli) => ({
    ...(await asli<typeof import('./api')>()),
    absensiSiswaApi: {
        getJadwal: vi.fn(),
        getPengampu: vi.fn(),
        getSiswa: vi.fn(),
        getAbsensi: vi.fn(),
        simpan: vi.fn(),
        getRekap: vi.fn(),
    },
}));

vi.mock('@/features/input-nilai/api', async (asli) => ({
    ...(await asli<typeof import('@/features/input-nilai/api')>()),
    inputNilaiApi: { getTahunAjaran: vi.fn() },
}));

vi.mock('xlsx', () => ({
    utils: {
        book_new: vi.fn(() => ({})),
        json_to_sheet: vi.fn(() => ({})),
        aoa_to_sheet: vi.fn(() => ({})),
        sheet_add_json: vi.fn(),
        book_append_sheet: vi.fn(),
    },
    writeFile: vi.fn(),
}));

const api = vi.mocked(absensiSiswaApi);
const nilaiApi = vi.mocked(inputNilaiApi);
const ok = <T,>(data: T, message = 'OK') => Promise.resolve({ success: true, message, data });

const jadwal = (id: string, isi: Partial<JadwalAbsen> = {}): JadwalAbsen => ({
    id,
    pengampu_id: 'p1',
    kelas_tahun_ajaran_id: 'r1',
    mapel_id: 'm1',
    nama_mapel: 'Jaringan',
    kelas_id: 'k1',
    nama_kelas: 'XII TKJ 1',
    hari: 'Kamis',
    jam_ke: 1,
    ruang: 'Lab',
    waktu_mulai: '07:30',
    waktu_berakhir: '09:00',
    ...isi,
});

const PENGAMPU: PengampuAbsen = {
    id: 'p1',
    kelas_tahun_ajaran_id: 'r1',
    mapel_id: 'm1',
    nama_mapel: 'Jaringan',
    kelas_id: 'k1',
    nama_kelas: 'XII TKJ 1',
};

const SISWA: SiswaAbsen[] = [
    { id: 's1', nisn: '001', nama_lengkap: 'Andreas' },
    { id: 's2', nisn: null, nama_lengkap: 'Bunga' },
];

const rekap = (s: SiswaAbsen, hadir: number, total: number): BarisRekapAbsen => ({
    ...s,
    hadir,
    izin: 0,
    sakit: 0,
    alpa: total - hadir,
    terlambat: 0,
    total,
    persen_hadir: total ? Math.round((hadir / total) * 100) : 0,
});

const TA = [
    { id: 't0', label: '2025/2026', is_active: false },
    { id: 't1', label: '2026/2027', is_active: true },
];

/** Janji yang bisa diselesaikan dari luar, untuk menguji permintaan yang tumpang tindih. */
function tunda<T>() {
    let selesai!: (v: T) => void;
    let tolak!: (e: unknown) => void;
    const janji = new Promise<T>((a, b) => {
        selesai = a;
        tolak = b;
    });
    return { janji, selesai, tolak };
}

const galat = (message: string) =>
    Object.assign(new axios.AxiosError('x'), { response: { data: { message }, status: 400, statusText: '', headers: {}, config: {} } });

describe('Halaman Absensi Siswa (guru mapel)', () => {
    beforeEach(() => {
        nilaiApi.getTahunAjaran.mockImplementation(() => ok(TA));
        api.getJadwal.mockImplementation(() => ok([jadwal('j1')]));
        api.getPengampu.mockImplementation(() => ok([PENGAMPU]));
        api.getSiswa.mockImplementation(() => ok({ jadwal: jadwal('j1'), siswa: SISWA }));
        api.getAbsensi.mockImplementation(() =>
            ok([
                {
                    id: 'a1',
                    siswa_id: 's1',
                    tanggal: '2026-12-17',
                    status: 'izin',
                    keterangan: 'Surat',
                    nisn: '001',
                    nama_lengkap: 'Andreas',
                    nama_kelas: 'XII TKJ 1',
                    nama_mapel: 'Jaringan',
                },
                {
                    id: 'a9',
                    siswa_id: 'keluar',
                    tanggal: '2026-12-17',
                    status: 'hadir',
                    keterangan: null,
                    nisn: null,
                    nama_lengkap: 'Sudah Keluar',
                    nama_kelas: 'XII TKJ 1',
                    nama_mapel: 'Jaringan',
                },
            ]),
        );
        vi.spyOn(toast, 'error');
        vi.spyOn(toast, 'success');
    });

    afterEach(() => vi.restoreAllMocks());

    it('memuat jadwal, mengisi status, dan menyimpan absensi', async () => {
        renderWithInertia(<AbsensiSiswaIndex />);

        // Satu jadwal langsung terpilih; absensi tercatat dimuat (siswa keluar diabaikan).
        expect(await screen.findByText('Andreas')).toBeInTheDocument();
        expect(screen.getByLabelText('Tahun Ajaran')).toHaveValue('t1');
        expect(screen.getByRole('option', { name: '2026/2027 (aktif)' })).toBeInTheDocument();
        expect(screen.getByText(/Jadwal dipilih:/).parentElement).toHaveTextContent('Kamis • 07:30 - 09:00 • XII TKJ 1 • Jaringan');
        expect(screen.getByLabelText('Keterangan Andreas')).toHaveValue('Surat');
        expect(within(screen.getByRole('group', { name: 'Status Andreas' })).getByRole('button', { name: 'izin' })).toHaveAttribute(
            'aria-pressed',
            'true',
        );
        expect(screen.getByTestId('jumlah-izin')).toHaveTextContent('1');
        expect(screen.getByText('-', { selector: 'td' })).toBeInTheDocument(); // NISN kosong

        // Ekspor sebelum semua diisi: status/keterangan kosong ditulis "-".
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Export Excel/ }));
        expect(XLSX.utils.json_to_sheet).toHaveBeenLastCalledWith([
            expect.objectContaining({ Status: 'izin', Keterangan: 'Surat' }),
            expect.objectContaining({ Status: '-', Keterangan: '-' }),
        ]);

        // Belum semua diisi
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Absensi' }));
        expect(toast.error).toHaveBeenCalledWith('Masih ada 1 siswa yang belum diisi status absensinya');

        fireEvent.click(within(screen.getByRole('group', { name: 'Status Bunga' })).getByRole('button', { name: 'sakit' }));
        fireEvent.change(screen.getByLabelText('Keterangan Bunga'), { target: { value: 'Demam' } });
        expect(screen.getByTestId('jumlah-sakit')).toHaveTextContent('1');

        api.simpan.mockImplementationOnce(() => Promise.reject(galat('Tanggal 2026-12-15 adalah hari Selasa, bukan jadwal Kamis')));
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Absensi' }));
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Tanggal 2026-12-15 adalah hari Selasa, bukan jadwal Kamis'));

        api.simpan.mockImplementationOnce(() => ok({ jumlah: 2 }));
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Absensi' }));
        expect(screen.getByRole('button', { name: 'Menyimpan...' })).toBeDisabled();
        await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Absensi berhasil disimpan'));
        expect(api.simpan).toHaveBeenLastCalledWith({
            jadwal_id: 'j1',
            tanggal: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
            data_absensi: [
                { siswa_id: 's1', status: 'izin', keterangan: 'Surat' },
                { siswa_id: 's2', status: 'sakit', keterangan: 'Demam' },
            ],
        });

        // Semua hadir mempertahankan keterangan
        fireEvent.click(screen.getByRole('button', { name: 'Semua hadir' }));
        expect(screen.getByTestId('jumlah-hadir')).toHaveTextContent('2');
        expect(screen.getByLabelText('Keterangan Bunga')).toHaveValue('Demam');

        // Pencarian
        fireEvent.change(screen.getByLabelText('Cari nama siswa atau NISN'), { target: { value: 'zzz' } });
        expect(screen.getByText('Tidak ada siswa yang cocok')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Cari nama siswa atau NISN'), { target: { value: '001' } });
        expect(screen.queryByText('Bunga')).not.toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Cari nama siswa atau NISN'), { target: { value: '' } });

        // Ekspor tab Absensi
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Export Excel/ }));
        expect(XLSX.utils.json_to_sheet).toHaveBeenCalledWith([
            { No: 1, 'Nama Siswa': 'Andreas', NISN: '001', Status: 'hadir', Keterangan: 'Surat', Tanggal: expect.any(String) },
            { No: 2, 'Nama Siswa': 'Bunga', NISN: '-', Status: 'hadir', Keterangan: 'Demam', Tanggal: expect.any(String) },
        ]);
        expect(XLSX.writeFile).toHaveBeenCalledWith(expect.anything(), expect.stringMatching(/^absensi-siswa-\d+\.xlsx$/));
        expect(toast.success).toHaveBeenCalledWith('Absensi berhasil diexport ke Excel');

        // Impor tidak tersedia; Input Absensi kembali ke form
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Import Excel/ }));
        expect(toast.error).toHaveBeenCalledWith('Import Excel tidak tersedia. Absensi siswa diisi secara interaktif per jadwal.');

        const gulir = vi.fn();
        Element.prototype.scrollIntoView = gulir;
        fireEvent.click(screen.getByRole('button', { name: 'Riwayat' }));
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Input Absensi/ }));
        expect(screen.getByLabelText('Jadwal Mapel')).toBeInTheDocument();
        await waitFor(() => expect(gulir).toHaveBeenCalled());

        // Tanggal dikosongkan dan jadwal dilepas
        fireEvent.change(screen.getByLabelText('Tanggal'), { target: { value: '' } });
        expect(screen.queryByText('Andreas')).not.toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Jadwal Mapel'), { target: { value: '' } });
        expect(screen.getByText('Pilih jadwal mapel terlebih dahulu.')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        expect(screen.getByRole('menuitem', { name: /Export Excel/ })).toBeDisabled();
    });

    it('beberapa jadwal: tidak dipilih otomatis, dan permintaan lama diabaikan', async () => {
        api.getJadwal.mockImplementation(() => ok([jadwal('j1'), jadwal('j2', { hari: 'Jumat', waktu_mulai: '', waktu_berakhir: '' })]));
        api.getPengampu.mockImplementation(() => ok([PENGAMPU, { ...PENGAMPU, id: 'p2', nama_kelas: 'XII TKJ 2' }]));
        renderWithInertia(<AbsensiSiswaIndex />);

        expect(await screen.findByRole('option', { name: 'Jumat • - - - • XII TKJ 1 • Jaringan' })).toBeInTheDocument();
        expect(screen.getByLabelText('Jadwal Mapel')).toHaveValue('');
        expect(screen.getByText('Pilih jadwal mapel terlebih dahulu.')).toBeInTheDocument();

        // Jawaban j1 datang terlambat setelah pindah ke j2: diabaikan.
        const lambat = tunda<Awaited<ReturnType<typeof api.getSiswa>>>();
        api.getSiswa.mockImplementationOnce(() => lambat.janji);
        fireEvent.change(screen.getByLabelText('Jadwal Mapel'), { target: { value: 'j1' } });
        expect(screen.getByText('Memuat siswa...')).toBeInTheDocument();
        api.getSiswa.mockImplementationOnce(() => ok({ jadwal: jadwal('j2'), siswa: [SISWA[1]!] }));
        api.getAbsensi.mockImplementationOnce(() =>
            ok([
                {
                    id: 'a2',
                    siswa_id: 's2',
                    tanggal: '2026-12-18',
                    status: 'alpa',
                    keterangan: null,
                    nisn: null,
                    nama_lengkap: 'Bunga',
                    nama_kelas: 'XII TKJ 1',
                    nama_mapel: 'Jaringan',
                },
            ]),
        );
        fireEvent.change(screen.getByLabelText('Jadwal Mapel'), { target: { value: 'j2' } });
        expect(await screen.findByText('Bunga')).toBeInTheDocument();
        expect(screen.getByLabelText('Keterangan Bunga')).toHaveValue('');
        expect(screen.getByTestId('jumlah-alpa')).toHaveTextContent('1');
        await act(async () => lambat.selesai({ success: true, message: 'OK', data: { jadwal: jadwal('j1'), siswa: SISWA } }));
        expect(screen.queryByText('Andreas')).not.toBeInTheDocument();

        // Galat yang terlambat juga diabaikan.
        const gagalLambat = tunda<Awaited<ReturnType<typeof api.getSiswa>>>();
        api.getSiswa.mockImplementationOnce(() => gagalLambat.janji);
        fireEvent.change(screen.getByLabelText('Jadwal Mapel'), { target: { value: 'j1' } });
        api.getSiswa.mockImplementationOnce(() => ok({ jadwal: jadwal('j2'), siswa: [SISWA[1]!] }));
        fireEvent.change(screen.getByLabelText('Jadwal Mapel'), { target: { value: 'j2' } });
        await screen.findByText('Bunga');
        await act(async () => gagalLambat.tolak(new Error('lama')));
        expect(toast.error).not.toHaveBeenCalled();

        // Gagal memuat siswa
        api.getSiswa.mockImplementationOnce(() => Promise.reject(new Error('putus')));
        fireEvent.change(screen.getByLabelText('Jadwal Mapel'), { target: { value: 'j1' } });
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat data siswa'));
        expect(screen.getByText('Tidak ada siswa pada kelas jadwal ini.')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        expect(screen.getByRole('menuitem', { name: /Export Excel/ })).toBeDisabled();
        fireEvent.keyDown(document, { key: 'Escape' });

        // Ganti tahun ajaran memuat ulang daftar
        api.getJadwal.mockImplementationOnce(() => ok([]));
        api.getPengampu.mockImplementationOnce(() => ok([]));
        fireEvent.change(screen.getByLabelText('Tahun Ajaran'), { target: { value: 't0' } });
        await waitFor(() => expect(api.getJadwal).toHaveBeenLastCalledWith({ tahun_ajaran_id: 't0' }));
        await waitFor(() => expect(screen.queryByRole('option', { name: /Jumat/ })).not.toBeInTheDocument());
    });

    it('Riwayat: filter, cari, dan ekspor', async () => {
        api.getJadwal.mockImplementation(() => ok([jadwal('j1'), jadwal('j2')]));
        renderWithInertia(<AbsensiSiswaIndex />);
        await screen.findAllByRole('option', { name: /Kamis/ });
        fireEvent.click(screen.getByRole('button', { name: 'Riwayat' }));
        expect(screen.getByText('Pilih filter dan klik Tampilkan.')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Tampilkan' }));
        expect(toast.error).toHaveBeenCalledWith('Pilih jadwal mapel terlebih dahulu');
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        expect(screen.getByRole('menuitem', { name: /Export Excel/ })).toBeDisabled();
        fireEvent.keyDown(document, { key: 'Escape' });

        fireEvent.change(screen.getByLabelText('Jadwal riwayat'), { target: { value: 'j1' } });
        api.getAbsensi.mockImplementationOnce(() => Promise.reject(new Error('x')));
        fireEvent.click(screen.getByRole('button', { name: 'Tampilkan' }));
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat riwayat absensi'));

        fireEvent.change(screen.getByLabelText('Tanggal riwayat'), { target: { value: '2026-12-17' } });
        api.getAbsensi.mockImplementationOnce(() =>
            ok([
                {
                    id: 'a1',
                    siswa_id: 's1',
                    tanggal: '2026-12-17',
                    status: 'izin',
                    keterangan: 'Surat',
                    nisn: '001',
                    nama_lengkap: 'Andreas',
                    nama_kelas: 'XII TKJ 1',
                    nama_mapel: 'Jaringan',
                },
                {
                    id: 'a2',
                    siswa_id: 's2',
                    tanggal: '2026-12-17',
                    status: 'libur',
                    keterangan: null,
                    nisn: null,
                    nama_lengkap: 'Bunga',
                    nama_kelas: 'XII TKJ 1',
                    nama_mapel: 'Jaringan',
                },
            ]),
        );
        fireEvent.click(screen.getByRole('button', { name: 'Tampilkan' }));
        expect(screen.getByRole('button', { name: 'Memuat...' })).toBeDisabled();
        expect(await screen.findByText('Surat')).toBeInTheDocument();
        expect(api.getAbsensi).toHaveBeenLastCalledWith({ jadwal_id: 'j1', tanggal: '2026-12-17' });
        expect(screen.getByText('libur')).toHaveClass('bg-gray-100');

        fireEvent.change(screen.getByLabelText('Cari nama, tanggal, status, kelas, atau mapel'), { target: { value: 'surat' } });
        expect(screen.queryByText('Bunga')).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Export Excel/ }));
        expect(XLSX.utils.json_to_sheet).toHaveBeenCalledWith([
            {
                No: 1,
                Tanggal: '2026-12-17',
                'Nama Siswa': 'Andreas',
                Kelas: 'XII TKJ 1',
                Mapel: 'Jaringan',
                Status: 'izin',
                Keterangan: 'Surat',
            },
        ]);
        expect(toast.success).toHaveBeenCalledWith('Riwayat berhasil diexport ke Excel');
        fireEvent.change(screen.getByLabelText('Cari nama, tanggal, status, kelas, atau mapel'), { target: { value: 'libur' } });
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Export Excel/ }));
        expect(XLSX.utils.json_to_sheet).toHaveBeenLastCalledWith([expect.objectContaining({ Keterangan: '-' })]);
        fireEvent.change(screen.getByLabelText('Cari nama, tanggal, status, kelas, atau mapel'), { target: { value: 'zzz' } });
        expect(screen.getByText('Tidak ada riwayat yang cocok')).toBeInTheDocument();
    });

    it('Rekap: pilih kelas/mapel, rentang tanggal, dan ekspor', async () => {
        renderWithInertia(<AbsensiSiswaIndex />);
        await screen.findByText('Andreas');
        fireEvent.click(screen.getByRole('button', { name: 'Rekap' }));
        expect(screen.getByLabelText('Kelas / Mapel')).toHaveValue('p1');
        expect(screen.getByText('Pilih kelas/mapel dan klik Tampilkan.')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        expect(screen.getByRole('menuitem', { name: /Export Excel/ })).toBeDisabled();
        fireEvent.keyDown(document, { key: 'Escape' });

        api.getRekap.mockImplementationOnce(() => Promise.reject(new Error('x')));
        fireEvent.click(screen.getByRole('button', { name: 'Tampilkan' }));
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat rekap absensi'));

        fireEvent.change(screen.getByLabelText('Tanggal Mulai'), { target: { value: '2026-12-01' } });
        fireEvent.change(screen.getByLabelText('Tanggal Akhir'), { target: { value: '2026-12-31' } });
        api.getRekap.mockImplementationOnce(() => ok({ pengampu: PENGAMPU, siswa: [rekap(SISWA[0]!, 4, 5), rekap(SISWA[1]!, 1, 2)] }));
        fireEvent.click(screen.getByRole('button', { name: 'Tampilkan' }));
        expect(await screen.findByText('80%')).toHaveClass('bg-green-100');
        expect(screen.getByText('50%')).toHaveClass('bg-red-100');
        expect(api.getRekap).toHaveBeenLastCalledWith({ pengampu_id: 'p1', tanggal_mulai: '2026-12-01', tanggal_akhir: '2026-12-31' });

        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Export Excel/ }));
        expect(XLSX.utils.aoa_to_sheet).toHaveBeenCalledWith([
            ['Rekap Absensi Siswa Guru Mapel'],
            ['Kelas/Mapel: XII TKJ 1 • Jaringan'],
            ['Periode: 2026-12-01 s/d 2026-12-31'],
            [],
        ]);
        expect(XLSX.utils.sheet_add_json).toHaveBeenCalledWith(
            expect.anything(),
            [
                expect.objectContaining({ 'Nama Siswa': 'Andreas', NISN: '001', Hadir: 4, Total: 5, 'Persentase Hadir': '80%' }),
                expect.objectContaining({ 'Nama Siswa': 'Bunga', NISN: '-', Alpa: 1 }),
            ],
            { origin: 'A5' },
        );
        expect(toast.success).toHaveBeenCalledWith('Rekap berhasil diexport ke Excel');

        // Tanpa pilihan kelas/mapel dan periode kosong
        fireEvent.change(screen.getByLabelText('Kelas / Mapel'), { target: { value: '' } });
        fireEvent.change(screen.getByLabelText('Tanggal Mulai'), { target: { value: '' } });
        fireEvent.change(screen.getByLabelText('Tanggal Akhir'), { target: { value: '' } });
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Export Excel/ }));
        expect(XLSX.utils.aoa_to_sheet).toHaveBeenLastCalledWith([
            ['Rekap Absensi Siswa Guru Mapel'],
            ['Kelas/Mapel: -'],
            ['Periode: - s/d -'],
            [],
        ]);
        fireEvent.click(screen.getByRole('button', { name: 'Tampilkan' }));
        expect(toast.error).toHaveBeenCalledWith('Pilih kelas/mapel terlebih dahulu');

        // Pencarian dan rekap tanpa rentang tanggal
        fireEvent.change(screen.getByLabelText('Cari nama siswa atau NISN'), { target: { value: 'zzz' } });
        expect(screen.getByText('Tidak ada data yang cocok')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Cari nama siswa atau NISN'), { target: { value: '' } });
        fireEvent.change(screen.getByLabelText('Kelas / Mapel'), { target: { value: 'p1' } });
        api.getRekap.mockImplementationOnce(() => ok({ pengampu: PENGAMPU, siswa: [rekap(SISWA[0]!, 0, 0)] }));
        fireEvent.click(screen.getByRole('button', { name: 'Tampilkan' }));
        expect(screen.getByRole('button', { name: 'Memuat...' })).toBeDisabled();
        expect(await screen.findByText('0%')).toBeInTheDocument();
        expect(api.getRekap).toHaveBeenLastCalledWith({ pengampu_id: 'p1', tanggal_mulai: undefined, tanggal_akhir: undefined });
    });

    it('menangani galat awal dan tahun ajaran tanpa tahun aktif', async () => {
        nilaiApi.getTahunAjaran.mockImplementationOnce(() => Promise.reject(new Error('x')));
        renderWithInertia(<AbsensiSiswaIndex />);
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat tahun ajaran'));
        expect(screen.getByLabelText('Tahun Ajaran')).toBeDisabled();
        expect(api.getJadwal).not.toHaveBeenCalled();
    });

    it('memilih tahun ajaran pertama bila tidak ada yang aktif, atau kosong bila tidak ada sama sekali', async () => {
        nilaiApi.getTahunAjaran.mockImplementationOnce(() => ok([{ ...TA[0]! }]));
        api.getJadwal.mockImplementationOnce(() => Promise.reject(galat('Belum ada tahun ajaran aktif')));
        const { unmount } = renderWithInertia(<AbsensiSiswaIndex />);
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Belum ada tahun ajaran aktif'));
        expect(screen.getByLabelText('Tahun Ajaran')).toHaveValue('t0');
        unmount();

        nilaiApi.getTahunAjaran.mockImplementationOnce(() => ok([]));
        renderWithInertia(<AbsensiSiswaIndex />);
        await waitFor(() => expect(nilaiApi.getTahunAjaran).toHaveBeenCalledTimes(2));
        expect(screen.getByLabelText('Tahun Ajaran')).toBeDisabled();
        expect(api.getJadwal).toHaveBeenCalledTimes(1);
    });
});
