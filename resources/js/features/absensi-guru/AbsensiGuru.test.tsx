import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import axios from 'axios';
import toast from 'react-hot-toast';
import * as XLSX from 'xlsx';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { inputNilaiApi } from '@/features/input-nilai/api';
import AbsensiGuruIndex from '@/pages/Guru/AbsensiGuru/Index';
import { renderWithInertia } from '@/test/render-with-inertia';

import { absensiGuruApi, type BarisAbsensiGuru } from './api';

vi.mock('./api', async (asli) => ({
    ...(await asli<typeof import('./api')>()),
    absensiGuruApi: { getRiwayat: vi.fn(), simpan: vi.fn() },
}));

vi.mock('@/features/input-nilai/api', async (asli) => ({
    ...(await asli<typeof import('@/features/input-nilai/api')>()),
    inputNilaiApi: { getTahunAjaran: vi.fn() },
}));

vi.mock('xlsx', () => ({
    utils: { book_new: vi.fn(() => ({})), json_to_sheet: vi.fn(() => ({})), book_append_sheet: vi.fn() },
    writeFile: vi.fn(),
}));

const api = vi.mocked(absensiGuruApi);
const nilaiApi = vi.mocked(inputNilaiApi);
const ok = <T,>(data: T, message = 'OK') => Promise.resolve({ success: true, message, data });

const HARI_INI = '2026-12-17';

const baris = (isi: Partial<BarisAbsensiGuru> = {}): BarisAbsensiGuru => ({
    id: 'ag1',
    tanggal: HARI_INI,
    jam_masuk: '2026-12-17T00:15:00+00:00',
    jam_keluar: null,
    status: 'hadir',
    keterangan: null,
    foto_url: '/guru/absensi-guru/foto/ag1/masuk',
    foto_pulang_url: null,
    ...isi,
});

const riwayat = (...daftar: BarisAbsensiGuru[]) => ok({ hari_ini: HARI_INI, riwayat: daftar });

const galatServer = (data: object) =>
    Object.assign(new axios.AxiosError('x'), { response: { data, status: 400, statusText: '', headers: {}, config: {} } });

const berkasFoto = () => new File(['foto'], 'selfie.jpg', { type: 'image/jpeg' });

async function pilihFotoDariBerkas() {
    fireEvent.click(screen.getByRole('button', { name: /Tambah Foto Absensi/ }));
    const klik = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => undefined);
    fireEvent.click(screen.getByRole('button', { name: 'Pilih Gambar/File' }));
    expect(klik).toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Berkas foto absensi'), { target: { files: [berkasFoto()] } });
    expect(await screen.findByAltText('Preview absensi')).toHaveAttribute('src', expect.stringMatching(/^data:image\/jpeg;base64,/));
}

describe('Halaman Absensi Guru', () => {
    beforeEach(() => {
        nilaiApi.getTahunAjaran.mockImplementation(() =>
            ok([
                { id: 't0', label: '2025/2026', is_active: false },
                { id: 't1', label: '2026/2027', is_active: true },
            ]),
        );
        api.getRiwayat.mockImplementation(() => riwayat());
        vi.spyOn(toast, 'error');
    });

    afterEach(() => {
        vi.restoreAllMocks();
        Reflect.deleteProperty(navigator, 'mediaDevices');
    });

    it('absen masuk dengan foto berkas, lalu jenis berganti ke Pulang', async () => {
        renderWithInertia(<AbsensiGuruIndex />);
        expect(screen.getByText('Memuat riwayat absensi...')).toBeInTheDocument();
        expect(await screen.findByText('Belum ada riwayat absensi.')).toBeInTheDocument();
        expect(api.getRiwayat).toHaveBeenCalledWith({ tahun_ajaran_id: 't1' });
        expect(screen.getByLabelText('Jenis Absensi')).toHaveValue('Masuk');

        // Tanpa foto
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Absensi Masuk' }));
        const peringatan = screen.getByRole('alertdialog', { name: 'Peringatan' });
        expect(within(peringatan).getByText('Foto absensi wajib diunggah.')).toBeInTheDocument();
        fireEvent.click(within(peringatan).getByRole('button', { name: 'Tutup' }));

        // Opsi foto: tutup lewat latar dan tombol Batal; isi dialog tidak menutup.
        fireEvent.click(screen.getByRole('button', { name: /Tambah Foto Absensi/ }));
        fireEvent.click(screen.getByRole('dialog', { name: 'Tambah Foto Absensi' }));
        fireEvent.click(screen.getByRole('dialog', { name: 'Tambah Foto Absensi' }).parentElement!);
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: /Tambah Foto Absensi/ }));
        fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Batal' }));
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

        await pilihFotoDariBerkas();
        fireEvent.change(screen.getByLabelText('Berkas foto absensi'), { target: { files: [] } });
        expect(screen.getByRole('button', { name: /Ganti Foto Absensi/ })).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Keterangan'), { target: { value: 'Tepat waktu' } });

        api.simpan.mockImplementationOnce(() => ok(baris()));
        api.getRiwayat.mockImplementation(() => riwayat(baris({ keterangan: 'Tepat waktu' })));
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Absensi Masuk' }));
        expect(screen.getByRole('button', { name: 'Menyimpan...' })).toBeDisabled();
        expect(await screen.findByRole('alertdialog', { name: 'Berhasil' })).toHaveTextContent('Absensi masuk berhasil disimpan.');
        expect(api.simpan).toHaveBeenCalledWith({
            jenis: 'Masuk',
            foto: expect.any(File),
            keterangan: 'Tepat waktu',
            forceTerlambat: false,
        });
        fireEvent.click(screen.getByRole('button', { name: 'Tutup' }));

        // Setelah masuk: jenis otomatis Pulang, foto dan keterangan dikosongkan.
        await waitFor(() => expect(screen.getByLabelText('Jenis Absensi')).toHaveValue('Pulang'));
        expect(screen.getByRole('option', { name: 'Clock In — Absen Masuk (sudah tercatat)' })).toBeDisabled();
        expect(screen.getByText(/Absensi masuk sudah tercatat pukul 07\.15 WIB/)).toBeInTheDocument();
        expect(screen.queryByAltText('Preview absensi')).not.toBeInTheDocument();
        expect(screen.getByLabelText('Keterangan')).toHaveValue('');
        fireEvent.change(screen.getByLabelText('Jenis Absensi'), { target: { value: 'Masuk' } });
        expect(screen.getByLabelText('Jenis Absensi')).toHaveValue('Masuk');
    });

    it('lewat 07.30: peringatan waktu, lalu Kirim Terlambat; galat lain ditampilkan', async () => {
        renderWithInertia(<AbsensiGuruIndex />);
        await screen.findByText('Belum ada riwayat absensi.');
        await pilihFotoDariBerkas();

        api.simpan.mockImplementationOnce(() =>
            Promise.reject(galatServer({ success: false, canForceLate: true, message: 'Absensi masuk sudah ditutup. Batas absensi pukul 07.30 WIB' })),
        );
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Absensi Masuk' }));
        const peringatan = await screen.findByRole('alertdialog', { name: 'Peringatan Waktu' });
        expect(peringatan).toHaveTextContent('Batas absensi pukul 07.30 WIB');

        // Batal menutup tanpa mengirim
        fireEvent.click(within(peringatan).getByRole('button', { name: 'Batal' }));
        expect(api.simpan).toHaveBeenCalledTimes(1);

        api.simpan.mockImplementationOnce(() => Promise.reject(galatServer({ success: false, canForceLate: true, message: 'Batas 07.30' })));
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Absensi Masuk' }));
        await screen.findByRole('alertdialog', { name: 'Peringatan Waktu' });
        api.simpan.mockImplementationOnce(() => ok(baris({ status: 'terlambat' })));
        fireEvent.click(screen.getByRole('button', { name: '⏰ Kirim Terlambat' }));
        expect(await screen.findByRole('alertdialog', { name: 'Berhasil' })).toHaveTextContent('Absensi masuk (Terlambat) berhasil disimpan.');
        expect(api.simpan).toHaveBeenLastCalledWith(expect.objectContaining({ forceTerlambat: true }));
        fireEvent.click(screen.getByRole('button', { name: 'Tutup' }));

        // Galat biasa dan galat tanpa respons server
        await pilihFotoDariBerkas();
        api.simpan.mockImplementationOnce(() => Promise.reject(galatServer({ success: false, message: 'Absensi hanya dibuka Senin sampai Jumat' })));
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Absensi Masuk' }));
        expect(await screen.findByRole('alertdialog', { name: 'Gagal Menyimpan Absensi' })).toHaveTextContent(
            'Absensi hanya dibuka Senin sampai Jumat',
        );
        fireEvent.click(screen.getByRole('button', { name: 'Tutup' }));
        api.simpan.mockImplementationOnce(() => Promise.reject(new Error('jaringan')));
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Absensi Masuk' }));
        expect(await screen.findByRole('alertdialog', { name: 'Gagal Menyimpan Absensi' })).toHaveTextContent('Gagal menyimpan absensi guru');
        fireEvent.click(screen.getByRole('button', { name: 'Tutup' }));
        api.simpan.mockImplementationOnce(() => Promise.reject(galatServer('teks' as unknown as object)));
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Absensi Masuk' }));
        expect(await screen.findByRole('alertdialog', { name: 'Gagal Menyimpan Absensi' })).toBeInTheDocument();
    });

    it('ambil foto lewat kamera, batal, dan izin kamera ditolak', async () => {
        const stop = vi.fn();
        const stream = { getTracks: () => [{ stop }] } as unknown as MediaStream;
        const getUserMedia = vi.fn();
        Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia }, configurable: true });
        const gambar = vi.fn();
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: gambar } as unknown as CanvasRenderingContext2D);
        const toBlob = vi
            .spyOn(HTMLCanvasElement.prototype, 'toBlob')
            .mockImplementation((cb) => cb(new Blob(['kamera'], { type: 'image/jpeg' })));

        const { unmount } = renderWithInertia(<AbsensiGuruIndex />);
        await screen.findByText('Belum ada riwayat absensi.');

        // Izin ditolak
        getUserMedia.mockRejectedValueOnce(new Error('NotAllowedError'));
        fireEvent.click(screen.getByRole('button', { name: /Tambah Foto Absensi/ }));
        fireEvent.click(screen.getByRole('button', { name: 'Buka Kamera' }));
        expect(await screen.findByRole('alertdialog', { name: 'Akses Kamera Ditolak' })).toBeInTheDocument();
        expect(screen.queryByText('Ambil Foto Kamera')).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Tutup' }));

        // Kamera terbuka lalu foto diambil
        getUserMedia.mockResolvedValueOnce(stream);
        fireEvent.click(screen.getByRole('button', { name: /Tambah Foto Absensi/ }));
        fireEvent.click(screen.getByRole('button', { name: 'Buka Kamera' }));
        expect(await screen.findByText('Ambil Foto Kamera')).toBeInTheDocument();
        await waitFor(() => expect(document.querySelector('video')!.srcObject).toBe(stream));
        fireEvent.click(screen.getByRole('button', { name: 'Ambil Foto' }));
        expect(gambar).toHaveBeenCalledWith(expect.anything(), 0, 0, 640, 480);
        expect(stop).toHaveBeenCalledTimes(1);
        expect(await screen.findByAltText('Preview absensi')).toHaveAttribute('src', expect.stringMatching(/^data:image\/jpeg/));

        // Kanvas tanpa konteks dan toBlob tanpa hasil: foto lama tetap.
        vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValueOnce(null);
        toBlob.mockImplementationOnce((cb) => cb(null));
        getUserMedia.mockResolvedValueOnce(stream);
        fireEvent.click(screen.getByRole('button', { name: /Ganti Foto Absensi/ }));
        fireEvent.click(screen.getByRole('button', { name: 'Buka Kamera' }));
        await screen.findByText('Ambil Foto Kamera');
        await act(async () => {});
        fireEvent.click(screen.getByRole('button', { name: 'Ambil Foto' }));
        expect(screen.getByAltText('Preview absensi')).toBeInTheDocument();

        // Batal sebelum kamera siap: aliran dihentikan saat halaman ditutup.
        let siap!: (s: MediaStream) => void;
        getUserMedia.mockReturnValueOnce(new Promise<MediaStream>((r) => (siap = r)));
        fireEvent.click(screen.getByRole('button', { name: /Ganti Foto Absensi/ }));
        fireEvent.click(screen.getByRole('button', { name: 'Buka Kamera' }));
        fireEvent.click(await screen.findByRole('button', { name: 'Batal' }));
        await act(async () => siap(stream));
        expect(screen.queryByText('Ambil Foto Kamera')).not.toBeInTheDocument();
        unmount();
        expect(stop).toHaveBeenCalledTimes(3);
    });

    it('riwayat: foto, pencarian, ekspor, tahun ajaran, dan absensi lengkap', async () => {
        api.getRiwayat.mockImplementation(() =>
            riwayat(
                baris({ jam_keluar: '2026-12-17T08:00:00+00:00', foto_pulang_url: '/guru/absensi-guru/foto/ag1/pulang', keterangan: 'Rapat' }),
                baris({ id: 'ag0', tanggal: '2026-12-16', status: 'izin', jam_masuk: null, foto_url: null }),
            ),
        );
        renderWithInertia(<AbsensiGuruIndex />);
        expect(await screen.findByText('Rapat')).toBeInTheDocument();

        // Absensi hari ini lengkap: form dikunci.
        expect(screen.getByRole('button', { name: 'Absensi hari ini sudah lengkap' })).toBeDisabled();
        expect(screen.getByLabelText('Jenis Absensi')).toBeDisabled();
        expect(screen.getByRole('button', { name: /Tambah Foto Absensi/ })).toBeDisabled();
        expect(screen.getByText('Foto Absensi', { selector: 'span' })).toBeInTheDocument();
        expect(screen.getByText('15.00 WIB')).toBeInTheDocument();
        expect(screen.getAllByText('-').length).toBeGreaterThan(0);

        // Pratinjau foto
        fireEvent.click(screen.getByRole('button', { name: 'Lihat Foto Absensi Pulang' }));
        const pratinjau = screen.getByRole('dialog', { name: 'Foto Absensi' });
        expect(within(pratinjau).getByAltText('Preview Foto Absensi')).toHaveAttribute('src', '/guru/absensi-guru/foto/ag1/pulang');
        fireEvent.click(pratinjau);
        fireEvent.click(within(pratinjau).getByRole('button', { name: 'Tutup' }));
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        fireEvent.click(screen.getAllByRole('button', { name: 'Lihat Foto Absensi Masuk' })[0]!);
        fireEvent.click(screen.getByRole('dialog', { name: 'Foto Absensi' }).parentElement!);
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

        // Pencarian dan ekspor
        fireEvent.change(screen.getByLabelText('Cari tanggal, status, atau keterangan'), { target: { value: 'izin' } });
        expect(screen.queryByText('Rapat')).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Export Excel/ }));
        expect(XLSX.utils.json_to_sheet).toHaveBeenCalledWith([
            { No: 1, Tanggal: '2026-12-16', 'Jam Masuk': '-', 'Jam Keluar': '-', Status: 'izin', Keterangan: '-' },
        ]);
        expect(XLSX.writeFile).toHaveBeenCalledWith(expect.anything(), 'riwayat-absensi-guru.xlsx');
        fireEvent.change(screen.getByLabelText('Cari tanggal, status, atau keterangan'), { target: { value: 'zzz' } });
        expect(screen.getByText('Tidak ada riwayat yang cocok')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        expect(screen.getByRole('menuitem', { name: /Export Excel/ })).toBeDisabled();

        // Menu: impor tidak tersedia, Tambah Absensi menggulir ke form
        fireEvent.click(screen.getByRole('menuitem', { name: /Import Excel/ }));
        expect(toast.error).toHaveBeenCalledWith('Import Excel tidak tersedia. Absensi guru dilakukan secara interaktif dengan foto.');
        const gulir = vi.fn();
        Element.prototype.scrollIntoView = gulir;
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Tambah Absensi/ }));
        expect(gulir).toHaveBeenCalled();

        // Ganti tahun ajaran: semua dan gagal memuat
        api.getRiwayat.mockImplementationOnce(() => Promise.reject(galatServer({ message: 'Tahun ajaran tidak ditemukan' })));
        fireEvent.change(screen.getByLabelText('Tahun Ajaran'), { target: { value: 't0' } });
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Tahun ajaran tidak ditemukan'));
        fireEvent.change(screen.getByLabelText('Tahun Ajaran'), { target: { value: '' } });
        await waitFor(() => expect(api.getRiwayat).toHaveBeenLastCalledWith({}));
    });

    it('tahun ajaran gagal dimuat: riwayat semua tahun', async () => {
        nilaiApi.getTahunAjaran.mockImplementationOnce(() => Promise.reject(new Error('x')));
        renderWithInertia(<AbsensiGuruIndex />);
        await waitFor(() => expect(api.getRiwayat).toHaveBeenCalledWith({}));
        expect(screen.getByLabelText('Tahun Ajaran')).toHaveValue('');
    });

    it('tanpa tahun ajaran aktif: riwayat semua tahun', async () => {
        nilaiApi.getTahunAjaran.mockImplementationOnce(() => ok([{ id: 't0', label: '2025/2026', is_active: false }]));
        renderWithInertia(<AbsensiGuruIndex />);
        await waitFor(() => expect(api.getRiwayat).toHaveBeenCalledWith({}));
        expect(screen.getByRole('option', { name: '2025/2026' })).toBeInTheDocument();
    });
});
