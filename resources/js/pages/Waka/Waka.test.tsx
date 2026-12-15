import { router } from '@inertiajs/react';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getDaftarTahunAjaran } from '@/features/bersama/api';
import { unduhExcel } from '@/features/bersama/excel';
import { type AbsensiGuruWaka, type ParentingWaka, type PerangkatWaka, wakaApi } from '@/features/waka/api';
import WakaAbsensiGuru from '@/pages/Waka/AbsensiGuru';
import WakaJadwal from '@/pages/Waka/Jadwal';
import WakaKurikulum from '@/pages/Waka/Kurikulum';
import WakaParenting from '@/pages/Waka/Parenting';
import WakaPerangkat from '@/pages/Waka/Perangkat';
import { renderWithInertia } from '@/test/render-with-inertia';

vi.mock('@/features/waka/api', async (asli) => ({
    ...(await asli<typeof import('@/features/waka/api')>()),
    wakaApi: {
        getAbsensiGuru: vi.fn(),
        getPerangkat: vi.fn(),
        review: vi.fn(),
        getKelas: vi.fn(),
        getParenting: vi.fn(),
    },
}));
vi.mock('@/features/bersama/api', () => ({ getDaftarTahunAjaran: vi.fn() }));
vi.mock('@/features/bersama/excel', () => ({ unduhExcel: vi.fn() }));

const api = vi.mocked(wakaApi);
const taApi = vi.mocked(getDaftarTahunAjaran);
const ekspor = vi.mocked(unduhExcel);
const ok = <T,>(data: T, message = 'OK') => Promise.resolve({ success: true, message, data });
const galat = (message: string) =>
    Object.assign(new axios.AxiosError('x'), {
        response: {
            data: { message },
            status: 400,
            statusText: '',
            headers: {},
            config: {},
        },
    });

const TA = [
    { id: 't1', label: '2026/2027', is_active: true },
    { id: 't0', label: '2025/2026', is_active: false },
];

const angka = (label: string): string => screen.getByTestId(`angka-${label}`).textContent ?? '';

async function exportExcel() {
    fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Export Excel/ }));
}

beforeEach(() => {
    taApi.mockResolvedValue({ success: true, message: 'OK', data: TA });
    vi.spyOn(toast, 'success').mockReturnValue('');
    vi.spyOn(toast, 'error').mockReturnValue('');
    for (const aksi of ['post', 'put'] as const) {
        vi.spyOn(router, aksi).mockImplementation((_url, _data, options) => {
            (options as { onSuccess?: () => void } | undefined)?.onSuccess?.();
        });
    }
    vi.spyOn(router, 'delete').mockImplementation((_url, options) => {
        (options as { onSuccess?: () => void } | undefined)?.onSuccess?.();
    });
    vi.spyOn(router, 'reload').mockImplementation((options) => {
        (options as { onFinish?: () => void } | undefined)?.onFinish?.();
    });
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.clearAllMocks();
});

describe('Waka — Kurikulum', () => {
    const rekap = {
        total_mapel: 24,
        total_jadwal: 3,
        kelas: [
            {
                id: 'k1',
                tingkat: 'X',
                nama_kelas: 'X ATPH',
                mapel: ['Bahasa Inggris', 'PJOK'],
            },
            { id: 'k2', tingkat: 'XI', nama_kelas: 'XI TKJ', mapel: [] },
        ],
    };

    it('menampilkan rekap kelas & mata pelajaran seperti halaman lama', async () => {
        renderWithInertia(<WakaKurikulum program={[]} supervisi={[]} pengampu={[]} rekap={rekap} />, { flash: { sukses: null, error: 'Err' } });
        expect(screen.getByRole('heading', { name: 'KURIKULUM' })).toBeInTheDocument();
        expect(screen.getByText('Total Kelas').previousSibling).toHaveTextContent('2');
        expect(screen.getByText('24')).toBeInTheDocument();
        expect(screen.getByText('Err')).toBeInTheDocument();
        expect(screen.getByText('Bahasa Inggris')).toBeInTheDocument();
        expect(screen.getByText('Belum ada mata pelajaran')).toBeInTheDocument();
        expect(screen.getByText('Kelas XI')).toBeInTheDocument();

        await exportExcel();
        expect(ekspor).toHaveBeenCalledWith(
            [
                {
                    No: 1,
                    Tingkat: 'Kelas X',
                    'Nama Kelas': 'X ATPH',
                    'Mata Pelajaran Terdaftar': 'Bahasa Inggris, PJOK',
                },
                {
                    No: 2,
                    Tingkat: 'Kelas XI',
                    'Nama Kelas': 'XI TKJ',
                    'Mata Pelajaran Terdaftar': 'Belum ada mata pelajaran',
                },
            ],
            'Kurikulum',
            'kelas-dan-mata-pelajaran',
        );

        fireEvent.change(screen.getByLabelText('Cari kelas atau mata pelajaran'), { target: { value: 'pjok' } });
        expect(screen.queryByText('XI TKJ')).not.toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Cari kelas atau mata pelajaran'), { target: { value: 'kelas xi' } });
        expect(screen.getByText('XI TKJ')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Cari kelas atau mata pelajaran'), { target: { value: 'zzz' } });
        expect(screen.getByText('Tidak ada data yang cocok dengan pencarian')).toBeInTheDocument();

        cleanup();
        renderWithInertia(<WakaKurikulum program={[]} supervisi={[]} pengampu={[]} rekap={{ total_mapel: 0, total_jadwal: 0, kelas: [] }} />);
        expect(screen.getByText('Belum ada data kelas dan mata pelajaran')).toBeInTheDocument();
        expect(screen.getByText('Belum ada program kerja.')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: /Supervisi Guru \(0\)/ }));
        expect(screen.getByText('Belum ada data supervisi.')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Catat Supervisi Guru' }));
    });

    it('mengelola program kerja dan supervisi guru', () => {
        renderWithInertia(
            <WakaKurikulum
                program={[
                    {
                        id: 'p-1',
                        nama_program: 'Workshop',
                        bidang: 'Kurikulum',
                        status: 'berjalan',
                    },
                    {
                        id: 'p-2',
                        nama_program: 'IHT',
                        bidang: null,
                        status: 'selesai',
                    },
                    {
                        id: 'p-3',
                        nama_program: 'Rapat',
                        bidang: null,
                        status: 'tunda',
                    },
                ]}
                supervisi={[
                    {
                        id: 's-1',
                        pengampu_id: 'pg-1',
                        tanggal: '2026-12-14',
                        guru_nama: 'Hotman',
                        nama_mapel: 'PBO',
                        aspek_penilaian: 'Kelas',
                        nilai: 88,
                    },
                    {
                        id: 's-2',
                        tanggal: '2026-12-13',
                        guru_nama: 'Sari',
                        nama_mapel: 'MTK',
                        aspek_penilaian: null,
                        nilai: null,
                    },
                ]}
                pengampu={[{ id: 'pg-1', guru_nama: 'Hotman', nama_mapel: 'PBO' }]}
                rekap={rekap}
            />,
            { flash: { sukses: 'OK', error: null } },
        );
        expect(screen.getByText('Berjalan')).toBeInTheDocument();
        expect(screen.getByText('tunda')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Tambah Program Kerja' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tutup modal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tambah Program Kerja' }));
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tambah Program Kerja' }));
        fireEvent.change(screen.getByLabelText('Nama Program'), {
            target: { value: 'IHT' },
        });
        fireEvent.change(screen.getByLabelText('Bidang'), {
            target: { value: 'Akademik' },
        });
        fireEvent.change(screen.getByLabelText('Status Program'), {
            target: { value: 'selesai' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Program' }));
        expect(router.post).toHaveBeenCalledWith(
            '/waka/kurikulum/program',
            { nama_program: 'IHT', bidang: 'Akademik', status: 'selesai' },
            expect.any(Object),
        );

        fireEvent.click(screen.getByRole('button', { name: 'Tambah Program Kerja' }));
        fireEvent.change(screen.getByLabelText('Nama Program'), {
            target: { value: 'IHT 2' },
        });
        fireEvent.change(screen.getByLabelText('Bidang'), {
            target: { value: '' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Program' }));

        fireEvent.click(screen.getByRole('button', { name: 'Ubah Workshop' }));
        fireEvent.change(screen.getByLabelText('Nama Program'), {
            target: { value: 'Workshop Edit' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));
        expect(router.put).toHaveBeenCalledWith(
            '/waka/kurikulum/program/p-1',
            expect.objectContaining({ nama_program: 'Workshop Edit' }),
            expect.any(Object),
        );
        fireEvent.click(screen.getByRole('button', { name: 'Ubah IHT' }));
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Hapus Workshop' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tutup modal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Hapus Workshop' }));
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Hapus Workshop' }));
        fireEvent.click(screen.getByRole('button', { name: 'Hapus' }));
        expect(router.delete).toHaveBeenCalledWith('/waka/kurikulum/program/p-1', expect.any(Object));

        fireEvent.click(screen.getByRole('button', { name: /Supervisi Guru \(2\)/ }));
        fireEvent.click(screen.getByRole('button', { name: 'Catat Supervisi Guru' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tutup modal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Catat Supervisi Guru' }));
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Catat Supervisi Guru' }));
        fireEvent.change(screen.getByLabelText('Pilih Pengampu'), {
            target: { value: 'pg-1' },
        });
        fireEvent.change(screen.getByLabelText('Tanggal Supervisi'), {
            target: { value: '2026-12-15' },
        });
        fireEvent.change(screen.getByLabelText('Aspek Penilaian'), {
            target: { value: 'RPP' },
        });
        fireEvent.change(screen.getByLabelText('Nilai Supervisi'), {
            target: { value: '90' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Supervisi' }));
        expect(router.post).toHaveBeenCalledWith(
            '/waka/kurikulum/supervisi',
            {
                pengampu_id: 'pg-1',
                tanggal: '2026-12-15',
                aspek_penilaian: 'RPP',
                nilai: 90,
            },
            expect.any(Object),
        );

        fireEvent.click(screen.getByRole('button', { name: 'Catat Supervisi Guru' }));
        fireEvent.change(screen.getByLabelText('Tanggal Supervisi'), {
            target: { value: '2026-12-16' },
        });
        fireEvent.change(screen.getByLabelText('Aspek Penilaian'), {
            target: { value: '' },
        });
        fireEvent.change(screen.getByLabelText('Nilai Supervisi'), {
            target: { value: '' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Supervisi' }));

        fireEvent.click(screen.getByRole('button', { name: 'Ubah Hotman' }));
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));
        expect(router.put).toHaveBeenCalledWith(
            '/waka/kurikulum/supervisi/s-1',
            expect.objectContaining({ pengampu_id: 'pg-1' }),
            expect.any(Object),
        );
        fireEvent.click(screen.getByRole('button', { name: 'Ubah Sari' }));
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Hapus Hotman' }));
        fireEvent.click(screen.getByRole('button', { name: 'Hapus' }));
        expect(router.delete).toHaveBeenCalledWith('/waka/kurikulum/supervisi/s-1', expect.any(Object));

        fireEvent.click(screen.getByRole('button', { name: /Program Kerja \(3\)/ }));
        expect(screen.getByText('Workshop')).toBeInTheDocument();
    });
});

describe('Waka — Monitoring Jadwal', () => {
    const jadwal = (id: string, hari: string, mulai: string | null, mapel: string, kelas: string, guru: string) => ({
        id,
        hari,
        waktu_mulai: mulai,
        waktu_berakhir: mulai === null ? null : '10:00:00',
        nama_mapel: mapel,
        nama_kelas: kelas,
        guru_nama: guru,
    });

    it('menampilkan, memfilter, mengekspor, dan memuat ulang jadwal', async () => {
        const data = [
            jadwal('j1', 'Selasa', '08:00:00', 'Matematika', 'X TKJ', 'Andi'),
            jadwal('j2', 'Senin', '10:00:00', 'Fisika', 'XI TKJ', 'Budi'),
            jadwal('j3', 'Senin', '07:00:00', 'Kimia', 'X TKJ', 'Andi'),
            jadwal('j4', 'Libur', null, 'Seni', 'XII TKJ', 'Cici'),
            jadwal('j5', 'Senin', null, 'Agama', 'XII TKJ', 'Cici'),
        ];
        renderWithInertia(<WakaJadwal jadwal={data} />);
        expect(angka('Total Jadwal')).toBe('5');
        expect(angka('Total Guru')).toBe('3');
        expect(angka('Total Kelas')).toBe('3');
        expect(angka('Total Mapel')).toBe('5');
        const baris = within(screen.getByRole('table')).getAllByRole('row').slice(1);
        expect(baris.map((b) => within(b).getAllByRole('cell')[3]!.textContent)).toEqual(['Agama', 'Kimia', 'Fisika', 'Matematika', 'Seni']);
        expect(within(baris[1]!).getByText('07:00 - 10:00')).toBeInTheDocument();
        expect(within(baris[0]!).getByText('- - -')).toBeInTheDocument();
        expect(screen.getByText('Ringkasan Jadwal per Hari')).toBeInTheDocument();

        await exportExcel();
        expect(ekspor).toHaveBeenLastCalledWith(
            expect.arrayContaining([expect.objectContaining({ Hari: 'Senin', 'Jam Mulai': '-' })]),
            'Jadwal Mengajar',
            'monitoring-jadwal-mengajar-semua-hari',
        );

        fireEvent.change(screen.getByLabelText('Hari'), {
            target: { value: 'Selasa' },
        });
        expect(screen.getByText('Matematika')).toBeInTheDocument();
        expect(screen.queryByText('Fisika')).not.toBeInTheDocument();
        await exportExcel();
        expect(ekspor).toHaveBeenLastCalledWith([expect.objectContaining({ Guru: 'Andi' })], 'Jadwal Mengajar', 'monitoring-jadwal-mengajar-selasa');

        fireEvent.change(screen.getByLabelText('Cari guru, kelas, mapel, atau hari'), { target: { value: 'zzz' } });
        expect(screen.getByText('Tidak ada jadwal yang cocok dengan filter')).toBeInTheDocument();
        expect(screen.queryByText('Ringkasan Jadwal per Hari')).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
        expect(screen.getByText('Fisika')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: '↻ Muat' }));
        expect(router.reload).toHaveBeenCalledWith(expect.objectContaining({ only: ['jadwal'] }));

        cleanup();
        renderWithInertia(<WakaJadwal jadwal={[]} />);
        expect(screen.getByText('Belum ada jadwal mengajar')).toBeInTheDocument();
    });

    it('berpindah halaman tabel', () => {
        const banyak = Array.from({ length: 12 }, (_, i) => jadwal(`j${i}`, 'Rabu', `0${i % 10}:00:00`, `Mapel ${i}`, 'X', 'Guru'));
        renderWithInertia(<WakaJadwal jadwal={banyak} />);
        expect(screen.getByText('Hal 1 / 2')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Selanjutnya →' }));
        expect(screen.getByText('Hal 2 / 2')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: '← Sebelumnya' }));
        expect(screen.getByText('Hal 1 / 2')).toBeInTheDocument();
    });
});

describe('Waka — Monitoring Absensi Guru', () => {
    const absen = (ubah: Partial<AbsensiGuruWaka>): AbsensiGuruWaka => ({
        id: 'a1',
        guru_nama: 'Andi',
        mata_pelajaran: 'Matematika',
        tanggal: '2026-12-15',
        jam_masuk: '2026-12-15T00:30:00Z',
        jam_keluar: null,
        status: 'hadir',
        keterangan: null,
        foto_url: '/waka/api/absensi-guru/a1/foto',
        ...ubah,
    });

    it('memuat absensi per tahun ajaran & tanggal, memfilter, dan menampilkan foto', async () => {
        api.getAbsensiGuru.mockImplementation(() =>
            ok([
                absen({}),
                absen({
                    id: 'a2',
                    guru_nama: 'Budi',
                    mata_pelajaran: null,
                    status: 'Izin',
                    keterangan: 'Rapat',
                    foto_url: null,
                    jam_masuk: null,
                }),
                absen({
                    id: 'a3',
                    guru_nama: 'Cici',
                    mata_pelajaran: 'Fisika',
                    status: 'dinas',
                }),
            ]),
        );
        renderWithInertia(<WakaAbsensiGuru />);
        expect(await screen.findByText('Andi')).toBeInTheDocument();
        const tanggal = (screen.getByLabelText('Tanggal') as HTMLInputElement).value;
        expect(api.getAbsensiGuru).toHaveBeenCalledWith({
            tahun_ajaran_id: 't1',
            tanggal,
        });
        expect(angka('Total')).toBe('3');
        expect(angka('Hadir')).toBe('1');
        expect(angka('Izin')).toBe('1');
        expect(screen.getAllByText('07.30 WIB')).toHaveLength(2);
        expect(screen.getByText('Rapat')).toBeInTheDocument();
        expect(screen.getByText('dinas')).toHaveClass('bg-gray-100');
        expect(screen.getByText('Tidak ada foto')).toBeInTheDocument();

        fireEvent.click(screen.getAllByRole('button', { name: '📷 Foto Bukti' })[0]!);
        expect(screen.getByRole('dialog', { name: 'Foto Bukti — Andi' })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: '✕ Tutup' }));
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

        fireEvent.change(screen.getByLabelText('Status'), {
            target: { value: 'izin' },
        });
        expect(screen.queryByText('Andi')).not.toBeInTheDocument();
        expect(screen.getByText('Budi')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Status'), {
            target: { value: '' },
        });
        fireEvent.change(screen.getByLabelText('Mata Pelajaran'), {
            target: { value: 'fis' },
        });
        expect(screen.getByText('Cici')).toBeInTheDocument();
        expect(screen.queryByText('Budi')).not.toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Mata Pelajaran'), {
            target: { value: '' },
        });
        fireEvent.change(screen.getByLabelText('Cari nama guru atau mata pelajaran'), { target: { value: 'matem' } });
        expect(screen.getByText('Andi')).toBeInTheDocument();
        expect(screen.queryByText('Cici')).not.toBeInTheDocument();

        await exportExcel();
        expect(ekspor).toHaveBeenCalledWith(
            [
                {
                    No: 1,
                    'Nama Guru': 'Andi',
                    'Mata Pelajaran': 'Matematika',
                    Tanggal: '2026-12-15',
                    'Jam Masuk': '07.30 WIB',
                    Status: 'hadir',
                    Keterangan: '-',
                },
            ],
            'Kehadiran Guru',
            'kehadiran-guru',
        );
        fireEvent.change(screen.getByLabelText('Cari nama guru atau mata pelajaran'), { target: { value: '' } });
        await exportExcel();
        expect(ekspor).toHaveBeenLastCalledWith(
            expect.arrayContaining([
                expect.objectContaining({
                    'Mata Pelajaran': '-',
                    Keterangan: 'Rapat',
                }),
            ]),
            'Kehadiran Guru',
            'kehadiran-guru',
        );

        fireEvent.change(screen.getByLabelText('Tanggal'), {
            target: { value: '2026-12-01' },
        });
        await waitFor(() =>
            expect(api.getAbsensiGuru).toHaveBeenLastCalledWith({
                tahun_ajaran_id: 't1',
                tanggal: '2026-12-01',
            }),
        );
        fireEvent.change(screen.getByLabelText('Tahun Ajaran'), {
            target: { value: 't0' },
        });
        await waitFor(() =>
            expect(api.getAbsensiGuru).toHaveBeenLastCalledWith({
                tahun_ajaran_id: 't0',
                tanggal: '2026-12-01',
            }),
        );
        await screen.findByText('Andi');
        fireEvent.change(screen.getByLabelText('Status'), {
            target: { value: 'hadir' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
        await waitFor(() =>
            expect(api.getAbsensiGuru).toHaveBeenLastCalledWith({
                tahun_ajaran_id: 't0',
                tanggal,
            }),
        );
        expect((screen.getByLabelText('Status') as HTMLSelectElement).value).toBe('');

        const jumlah = api.getAbsensiGuru.mock.calls.length;
        await screen.findByText('Andi');
        fireEvent.click(screen.getByRole('button', { name: '↻ Muat' }));
        await waitFor(() => expect(api.getAbsensiGuru).toHaveBeenCalledTimes(jumlah + 1));
    });

    it('menampilkan pesan bila gagal atau kosong', async () => {
        api.getAbsensiGuru.mockRejectedValueOnce(galat('Tahun ajaran tidak ditemukan'));
        renderWithInertia(<WakaAbsensiGuru />);
        expect(await screen.findByText('Belum ada data absensi untuk filter ini')).toBeInTheDocument();
        expect(toast.error).toHaveBeenCalledWith('Tahun ajaran tidak ditemukan');
    });
});

describe('Waka — Monitoring Perangkat', () => {
    const dok = (ubah: Partial<PerangkatWaka>): PerangkatWaka => ({
        id: 'd1',
        nama_dokumen: 'RPP Matematika',
        jenis_dokumen: 'RPP',
        file_name: 'rpp.pdf',
        file_mime: 'application/pdf',
        versi: 1,
        guru_nama: 'Andi',
        nama_mapel: 'Matematika',
        tanggal_upload: '2026-10-07 08:02',
        status_review: 'menunggu',
        catatan_review: null,
        peran_reviewer: null,
        ...ubah,
    });
    const DATA = [
        dok({}),
        dok({
            id: 'd2',
            nama_dokumen: 'Silabus TKJ',
            jenis_dokumen: 'Silabus',
            file_name: 'silabus.PDF',
            file_mime: null,
            status_review: 'disetujui',
            guru_nama: 'Budi',
        }),
        dok({
            id: 'd3',
            nama_dokumen: 'Foto Modul',
            jenis_dokumen: 'Modul',
            file_name: 'modul',
            file_mime: 'image/png',
            versi: 2,
            status_review: 'revisi',
            catatan_review: 'kurang lengkap',
        }),
        dok({
            id: 'd4',
            nama_dokumen: 'Gambar Prota',
            jenis_dokumen: 'Prota',
            file_name: 'prota.jpg',
            file_mime: null,
            status_review: 'ditolak',
            catatan_review: 'salah',
        }),
        dok({
            id: 'd5',
            nama_dokumen: 'Catatan Lain',
            jenis_dokumen: 'Lainnya',
            file_name: 'lain.docx',
            file_mime: 'application/msword',
            status_review: 'arsip',
        }),
        dok({
            id: 'd6',
            nama_dokumen: 'Silabus 2',
            jenis_dokumen: 'Silabus',
            file_name: 'b.docx',
            file_mime: null,
            status_review: 'disetujui',
        }),
        dok({
            id: 'd7',
            nama_dokumen: 'Silabus 3',
            jenis_dokumen: 'Silabus',
            file_name: 'c.docx',
            file_mime: null,
            status_review: 'disetujui',
        }),
        dok({
            id: 'd8',
            nama_dokumen: 'Silabus 4',
            jenis_dokumen: 'Silabus',
            file_name: 'd.docx',
            file_mime: null,
        }),
        dok({
            id: 'd9',
            nama_dokumen: 'RPP 2',
            file_name: 'e.docx',
            file_mime: null,
            status_review: 'disetujui',
        }),
        dok({
            id: 'd10',
            nama_dokumen: 'Promes Ganjil',
            jenis_dokumen: 'Promes',
            file_name: 'f.docx',
            file_mime: null,
            status_review: 'disetujui',
        }),
    ];

    it('menampilkan statistik, lampiran, filter, dan status per jenis', async () => {
        api.getPerangkat.mockImplementation(() => ok(DATA));
        renderWithInertia(<WakaPerangkat />);
        expect(await screen.findByText('RPP Matematika')).toBeInTheDocument();
        expect(api.getPerangkat).toHaveBeenCalledWith({
            tahun_ajaran_id: 't1',
        });
        expect(angka('Total Dokumen')).toBe('10');
        expect(angka('Disetujui')).toBe('5');
        expect(angka('Menunggu')).toBe('2');
        expect(angka('Revisi/Ditolak')).toBe('2');
        expect(screen.getByText('Versi 2')).toBeInTheDocument();
        expect(screen.getByText('💬 kurang lengkap')).toBeInTheDocument();
        expect(screen.getByText('arsip')).toBeInTheDocument();

        expect(screen.getAllByRole('link', { name: 'Buka PDF' })[0]).toHaveAttribute('href', '/waka/api/perangkat/d1/berkas');
        expect(screen.getAllByRole('link', { name: 'Buka PDF' })).toHaveLength(2);
        expect(screen.getAllByRole('link', { name: 'Download' })[0]).toHaveAttribute('href', '/waka/api/perangkat/d5/berkas?unduh=1');
        fireEvent.click(screen.getAllByRole('button', { name: 'Lihat Gambar' })[0]!);
        expect(screen.getByRole('dialog', { name: 'modul' })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: '✕ Tutup' }));
        expect(screen.getAllByRole('button', { name: 'Lihat Gambar' })).toHaveLength(2);

        // Status review per jenis: Promes 100%, Silabus 75%, RPP 50%, Modul/Prota/Lainnya 0%.
        expect(screen.getByText('3/4 disetujui — 75%')).toBeInTheDocument();
        expect(screen.getByText('1/2 disetujui — 50%')).toBeInTheDocument();
        expect(screen.getByText('1/1 disetujui — 100%')).toBeInTheDocument();
        expect(screen.getAllByText('0/1 disetujui — 0%')).toHaveLength(3);

        fireEvent.change(screen.getByLabelText('Jenis Dokumen'), {
            target: { value: 'Silabus' },
        });
        expect(screen.queryByText('RPP Matematika')).not.toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Status Review'), {
            target: { value: 'menunggu' },
        });
        expect(screen.getByText('Silabus 4')).toBeInTheDocument();
        expect(screen.queryByText('Silabus TKJ')).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Reset Filter' }));
        fireEvent.change(screen.getByLabelText('Guru'), {
            target: { value: 'budi' },
        });
        expect(screen.getByText('Silabus TKJ')).toBeInTheDocument();
        expect(screen.queryByText('RPP Matematika')).not.toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Guru'), {
            target: { value: '' },
        });
        fireEvent.change(screen.getByLabelText('Cari nama dokumen, guru, atau jenis'), { target: { value: 'prota' } });
        expect(screen.getByText('Gambar Prota')).toBeInTheDocument();
        expect(screen.queryByText('Silabus 2')).not.toBeInTheDocument();

        await exportExcel();
        expect(ekspor).toHaveBeenCalledWith(
            [
                {
                    No: 1,
                    'Nama Dokumen': 'Gambar Prota',
                    'Nama File': 'prota.jpg',
                    Guru: 'Andi',
                    Jenis: 'Prota',
                    'Tanggal Upload': '2026-10-07 08:02',
                    Status: 'ditolak',
                    'Catatan Review': 'salah',
                },
            ],
            'Perangkat',
            'perangkat-pembelajaran',
        );
        fireEvent.change(screen.getByLabelText('Cari nama dokumen, guru, atau jenis'), { target: { value: 'rpp matematika' } });
        await exportExcel();
        expect(ekspor).toHaveBeenLastCalledWith([expect.objectContaining({ 'Catatan Review': '-' })], 'Perangkat', 'perangkat-pembelajaran');

        fireEvent.click(screen.getByRole('button', { name: '↻ Refresh' }));
        await waitFor(() => expect(api.getPerangkat).toHaveBeenCalledTimes(2));
        await screen.findByText('RPP Matematika');
        fireEvent.change(screen.getByLabelText('Tahun Ajaran'), {
            target: { value: 't0' },
        });
        await waitFor(() =>
            expect(api.getPerangkat).toHaveBeenLastCalledWith({
                tahun_ajaran_id: 't0',
            }),
        );
    });

    it('mereview perangkat sebagai Waka', async () => {
        api.getPerangkat.mockImplementation(() =>
            ok([
                dok({}),
                dok({
                    id: 'd2',
                    nama_dokumen: 'Modul X',
                    file_name: '',
                    file_mime: null,
                }),
            ]),
        );
        api.review.mockRejectedValueOnce(galat('Komentar wajib diisi untuk revisi atau penolakan')).mockImplementationOnce(() =>
            ok(
                dok({
                    status_review: 'revisi',
                    catatan_review: 'Lengkapi',
                    peran_reviewer: 'waka-sekolah',
                }),
                'Review tersimpan',
            ),
        );
        renderWithInertia(<WakaPerangkat />);
        await screen.findByText('RPP Matematika');
        expect(screen.getByRole('link', { name: 'Download' })).toHaveAttribute('href', '/waka/api/perangkat/d2/berkas?unduh=1');

        fireEvent.click(screen.getByRole('button', { name: 'Review RPP Matematika' }));
        expect(screen.getByText('Komentar (opsional)')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        expect(screen.queryByText('Review Perangkat Ajar')).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Review RPP Matematika' }));
        fireEvent.change(screen.getByLabelText('Keputusan Review'), {
            target: { value: 'revisi' },
        });
        expect(screen.getByText('Komentar (wajib)')).toBeInTheDocument();
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Simpan Review' }));
        });
        expect(toast.error).toHaveBeenCalledWith('Komentar wajib diisi untuk revisi atau penolakan');
        fireEvent.change(screen.getByLabelText('Komentar'), {
            target: { value: 'Lengkapi' },
        });
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Simpan Review' }));
        });
        expect(api.review).toHaveBeenLastCalledWith('d1', {
            status: 'revisi',
            komentar: 'Lengkapi',
        });
        expect(toast.success).toHaveBeenCalledWith('Review tersimpan');
        expect(screen.getByText('💬 Lengkapi')).toBeInTheDocument();
        expect(screen.queryByText('Review Perangkat Ajar')).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Review Modul X' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tutup modal' }));
        await exportExcel();
        expect(ekspor).toHaveBeenLastCalledWith(
            expect.arrayContaining([
                expect.objectContaining({
                    'Nama Dokumen': 'Modul X',
                    'Nama File': '-',
                }),
            ]),
            'Perangkat',
            'perangkat-pembelajaran',
        );
    });

    it('menampilkan pesan bila gagal memuat', async () => {
        api.getPerangkat.mockRejectedValueOnce(new Error('jaringan'));
        renderWithInertia(<WakaPerangkat />);
        expect(await screen.findByText('Belum ada perangkat pembelajaran')).toBeInTheDocument();
        expect(toast.error).toHaveBeenCalledWith('Gagal memuat data perangkat pembelajaran');
        expect(screen.queryByText('Status Review per Jenis Dokumen')).not.toBeInTheDocument();
    });
});

describe('Waka — Monitoring Parenting', () => {
    const catatan = (ubah: Partial<ParentingWaka>): ParentingWaka => ({
        id: 'c1',
        kelas_id: 'k1',
        nama_kelas: 'X ATPH',
        tanggal: '2026-10-07',
        agenda: 'Pengambilan rapot',
        kehadiran_ortu: 30,
        ringkasan: 'Nilai siswa sudah memuaskan',
        foto_url: '/waka/api/parenting/c1/dokumentasi',
        ...ubah,
    });

    it('memuat laporan seluruh kelas, filter kelas, foto, dan ekspor', async () => {
        api.getKelas.mockImplementation(() => ok([{ id: 'k1', nama_kelas: 'X ATPH', tingkat: 'X' }]));
        api.getParenting.mockImplementation(() =>
            ok([
                catatan({}),
                catatan({
                    id: 'c2',
                    nama_kelas: 'XI ATPH',
                    agenda: 'Pembinaan siswa',
                    kehadiran_ortu: 67,
                    ringkasan: null,
                    foto_url: null,
                }),
            ]),
        );
        renderWithInertia(<WakaParenting />);
        expect(await screen.findByText('📌 Pengambilan rapot')).toBeInTheDocument();
        expect(api.getParenting).toHaveBeenCalledWith({
            tahun_ajaran_id: 't1',
            kelas_id: '',
        });
        expect(angka('Total Pertemuan')).toBe('2');
        expect(angka('Ada Dokumentasi')).toBe('1');
        expect(angka('Total Orang Tua')).toBe('97');
        expect(screen.getByText('👥 67 orang tua')).toBeInTheDocument();
        expect(screen.getByTitle('Tidak ada foto')).toBeInTheDocument();

        fireEvent.click(
            screen.getByRole('button', {
                name: 'Lihat foto Pengambilan rapot',
            }),
        );
        expect(
            screen.getByRole('dialog', {
                name: 'Dokumentasi — Pengambilan rapot',
            }),
        ).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: '✕ Tutup' }));

        fireEvent.change(screen.getByLabelText('Cari agenda, ringkasan, atau kelas'), { target: { value: 'pembinaan' } });
        expect(screen.queryByText('📌 Pengambilan rapot')).not.toBeInTheDocument();
        await exportExcel();
        expect(ekspor).toHaveBeenCalledWith(
            [
                {
                    No: 1,
                    Kelas: 'XI ATPH',
                    Tanggal: '2026-10-07',
                    Agenda: 'Pembinaan siswa',
                    'Kehadiran Orangtua': 67,
                    Ringkasan: '-',
                },
            ],
            'Parenting',
            'histori-parenting',
        );
        fireEvent.change(screen.getByLabelText('Cari agenda, ringkasan, atau kelas'), { target: { value: 'memuaskan' } });
        await exportExcel();
        expect(ekspor).toHaveBeenLastCalledWith(
            [
                expect.objectContaining({
                    Ringkasan: 'Nilai siswa sudah memuaskan',
                }),
            ],
            'Parenting',
            'histori-parenting',
        );

        await waitFor(() => expect(screen.getByRole('option', { name: 'X ATPH' })).toBeInTheDocument());
        fireEvent.change(screen.getByLabelText('Kelas'), {
            target: { value: 'k1' },
        });
        await waitFor(() =>
            expect(api.getParenting).toHaveBeenLastCalledWith({
                tahun_ajaran_id: 't1',
                kelas_id: 'k1',
            }),
        );
        await screen.findByText('Menampilkan 1 laporan');

        fireEvent.click(screen.getByRole('button', { name: '↻ Refresh' }));
        await waitFor(() => expect(api.getParenting).toHaveBeenCalledTimes(3));

        await screen.findByText('Menampilkan 1 laporan');
        fireEvent.change(screen.getByLabelText('Tahun Ajaran'), {
            target: { value: 't0' },
        });
        await waitFor(() =>
            expect(api.getKelas).toHaveBeenLastCalledWith({
                tahun_ajaran_id: 't0',
            }),
        );
        await waitFor(() =>
            expect(api.getParenting).toHaveBeenLastCalledWith({
                tahun_ajaran_id: 't0',
                kelas_id: '',
            }),
        );
    });

    it('tetap tampil saat kelas atau laporan gagal dimuat', async () => {
        api.getKelas.mockRejectedValueOnce(new Error('x'));
        api.getParenting.mockRejectedValueOnce(galat('Belum ada tahun ajaran aktif'));
        renderWithInertia(<WakaParenting />);
        expect(await screen.findByText('Belum ada laporan parenting')).toBeInTheDocument();
        expect(toast.error).toHaveBeenCalledWith('Belum ada tahun ajaran aktif');
        expect(screen.getAllByRole('option').map((o) => o.textContent)).toContain('Semua Kelas');
    });
});
