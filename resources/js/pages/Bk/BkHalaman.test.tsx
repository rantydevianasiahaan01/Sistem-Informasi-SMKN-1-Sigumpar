import { router } from '@inertiajs/react';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import toast from 'react-hot-toast';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ambilSemuaSiswa, bkApi } from '@/features/bk/api';
import BkPemanggilanIndex from '@/pages/Bk/Pemanggilan/Index';
import BkPemanggilanRiwayat from '@/pages/Bk/Pemanggilan/Riwayat';
import BkPendampinganIndex from '@/pages/Bk/Pendampingan/Index';
import BkPendampinganRiwayat from '@/pages/Bk/Pendampingan/Riwayat';
import BkPengembalianIndex, { ringkasRiwayat } from '@/pages/Bk/Pengembalian/Index';
import BkPengembalianRiwayat from '@/pages/Bk/Pengembalian/Riwayat';
import { dataSurat, galat, lampiran, ok, okDaftar, ORTU, pemanggilan, pendampingan, pengembalian, profil, SISWA } from '@/test/bk-data';
import { renderWithInertia } from '@/test/render-with-inertia';

vi.mock('@/features/bk/api', () => ({
    bkApi: Object.fromEntries(
        [
            'cariSiswa', 'profilSiswa', 'simpanOrangTua',
            'daftarPemanggilan', 'detailPemanggilan', 'buatPemanggilan', 'ubahPemanggilan',
            'daftarPendampingan', 'detailPendampingan', 'buatPendampingan', 'ubahPendampingan',
            'daftarPengembalian', 'detailPengembalian', 'ajukanPengembalian', 'ubahPengembalian',
            'putuskanPengembalian', 'selesaikanPengembalian', 'riwayatPengembalian',
            'daftarLampiran', 'unggahLampiran', 'pratinjauSurat', 'terbitkanSurat', 'daftarSurat',
        ].map((n) => [n, vi.fn()]),
    ),
    ambilSemuaSiswa: vi.fn(),
}));
vi.mock('@/features/bk/cetak', () => ({ cetakElemen: vi.fn() }));

const api = vi.mocked(bkApi);
const semuaSiswa = vi.mocked(ambilSemuaSiswa);
let kunjungi: ReturnType<typeof vi.spyOn>;

const pdf = (nama = 'a.pdf') => new File(['%PDF'], nama, { type: 'application/pdf' });
const tunggu = () => act(async () => undefined);

beforeEach(() => {
    Object.values(api).forEach((f) => f.mockReset());
    semuaSiswa.mockReset().mockResolvedValue(SISWA);
    api.profilSiswa.mockImplementation(() => ok(profil()));
    api.daftarPemanggilan.mockImplementation(() => okDaftar([], {}, 5));
    api.daftarPendampingan.mockImplementation(() => okDaftar([], {}, 3));
    api.daftarPengembalian.mockImplementation(() => okDaftar([], {}, 2));
    api.daftarLampiran.mockImplementation(() => ok([]));
    api.daftarSurat.mockImplementation(() => ok([]));
    api.simpanOrangTua.mockImplementation(() => ok(ORTU[0]!));
    api.unggahLampiran.mockImplementation(() => ok(lampiran()));
    api.pratinjauSurat.mockImplementation(() => ok(dataSurat()));
    kunjungi = vi.spyOn(router, 'visit').mockImplementation(() => undefined);
    vi.spyOn(toast, 'error');
    vi.spyOn(toast, 'success');
});
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

async function pilihSiswa(id = 's1') {
    await screen.findByRole('option', { name: 'XII TKJ 1' });
    fireEvent.change(screen.getByLabelText(/^Kelas/), { target: { value: 'XII TKJ 1' } });
    fireEvent.change(screen.getByLabelText(/^Siswa/), { target: { value: id } });
    await tunggu();
}

const klik = (nama: string | RegExp) => fireEvent.click(screen.getByRole('button', { name: nama }));
const isi = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('BK — Pemanggilan Orang Tua', () => {
    it('membuat pemanggilan baru dengan orang tua tersimpan dan lampiran', async () => {
        renderWithInertia(<BkPemanggilanIndex />, {}, { url: '/bk/pemanggilan' });
        expect(await screen.findByText('Riwayat Pemanggilan (5)', { exact: false })).toBeInTheDocument();
        klik(/Riwayat Pemanggilan/);
        expect(kunjungi).toHaveBeenLastCalledWith('/bk/pemanggilan/riwayat');

        klik('Simpan Pemanggilan');
        expect(toast.error).toHaveBeenLastCalledWith('Pilih kelas dan siswa terlebih dahulu');
        await pilihSiswa();
        expect(screen.getByLabelText('Nama Orang Tua/Wali')).toHaveValue('Rosmaida');
        expect(screen.getByLabelText('Orang Tua Tersimpan')).toHaveValue('o1');
        expect(screen.getByText('2 catatan BK sebelumnya')).toBeInTheDocument();

        klik('Simpan Pemanggilan');
        expect(toast.error).toHaveBeenLastCalledWith('Tanggal panggilan wajib diisi');
        isi(/Tanggal Panggilan/, '2026-12-20');
        klik('Simpan Pemanggilan');
        expect(toast.error).toHaveBeenLastCalledWith('Kategori masalah wajib dipilih');
        isi(/Kategori Masalah/, 'kehadiran');
        klik('Simpan Pemanggilan');
        expect(toast.error).toHaveBeenLastCalledWith('Alasan pemanggilan wajib diisi');
        isi(/Alasan Pemanggilan/, ' Bolos tiga hari ');
        isi(/Hubungan dengan Siswa/, '');
        klik('Simpan Pemanggilan');
        expect(toast.error).toHaveBeenLastCalledWith('Pilih hubungan orang tua dengan siswa');
        isi('Orang Tua Tersimpan', 'o1');
        isi('Nomor Surat', ' 421/BK/9 ');
        isi('Tempat', '');
        isi('Jam', '');
        expect(screen.getByLabelText('Status')).toBeDisabled();

        fireEvent.change(screen.getByLabelText('Pilih lampiran'), { target: { files: [pdf('a.pdf'), pdf('b.pdf')] } });
        api.unggahLampiran.mockImplementationOnce(() => ok(lampiran())).mockImplementationOnce(() => Promise.reject(galat('File harus PDF, JPG, atau PNG')));
        api.buatPemanggilan.mockImplementationOnce(() => Promise.reject(galat('Nomor surat sudah dipakai'))).mockImplementationOnce(() => ok(pemanggilan({ id: 'p9' })));
        klik('Simpan Pemanggilan');
        await waitFor(() => expect(toast.error).toHaveBeenLastCalledWith('Nomor surat sudah dipakai'));
        klik('Simpan Pemanggilan');
        expect(screen.getByRole('button', { name: 'Menyimpan...' })).toBeDisabled();
        await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Pemanggilan orang tua disimpan'));
        expect(api.buatPemanggilan).toHaveBeenLastCalledWith({
            siswa_id: 's1',
            orang_tua_id: 'o1',
            nomor_surat: '421/BK/9',
            tanggal_surat: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
            tanggal_panggilan: '2026-12-20',
            jam: null,
            tempat: null,
            kategori: 'kehadiran',
            alasan: 'Bolos tiga hari',
        });
        expect(api.simpanOrangTua).toHaveBeenCalledWith('s1', { nama: 'Rosmaida', hubungan: 'ibu', no_hp: '0812' });
        expect(api.unggahLampiran).toHaveBeenCalledWith({ pemanggilan_id: 'p9' }, expect.any(File));
        expect(toast.error).toHaveBeenCalledWith('File harus PDF, JPG, atau PNG');
        expect(toast.error).toHaveBeenCalledWith('1 lampiran gagal diunggah. Coba unggah lagi lewat Ubah.');
        expect(kunjungi).toHaveBeenLastCalledWith('/bk/pemanggilan?id=p9', { replace: true });

        // Reset form baru
        isi(/Alasan Pemanggilan/, 'X');
        klik('Reset');
        expect(screen.getByLabelText(/Alasan Pemanggilan/)).toHaveValue('');
        expect(screen.getByLabelText('Nama Orang Tua/Wali')).toHaveValue('');
    });

    it('cetak surat pada form baru menyimpan dulu, siswa tanpa orang tua', async () => {
        api.profilSiswa.mockImplementation(() => ok(profil({ orang_tua: [] })));
        renderWithInertia(<BkPemanggilanIndex />, {}, { url: '/bk/pemanggilan' });
        await pilihSiswa('s2');
        expect(screen.queryByLabelText('Orang Tua Tersimpan')).not.toBeInTheDocument();
        klik(/Cetak Surat Panggilan/);
        expect(toast.error).toHaveBeenLastCalledWith('Tanggal panggilan wajib diisi');
        isi(/Tanggal Panggilan/, '2026-12-20');
        isi('Tanggal Surat', '');
        isi(/Kategori Masalah/, 'akademik');
        isi(/Alasan Pemanggilan/, 'Nilai turun');
        api.buatPemanggilan.mockImplementationOnce(() => ok(pemanggilan({ id: 'p7' })));
        klik(/Cetak Surat Panggilan/);
        expect(await screen.findByRole('dialog', { name: 'Pratinjau Surat Panggilan Orang Tua' })).toBeInTheDocument();
        expect(api.simpanOrangTua).not.toHaveBeenCalled();
        expect(api.pratinjauSurat).toHaveBeenCalledWith({ pemanggilan_id: 'p7' });
        expect(api.buatPemanggilan).toHaveBeenLastCalledWith(expect.objectContaining({ tanggal_surat: null }));
        klik('Batal');
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('mengubah pemanggilan: status, hasil, orang tua, dan reset', async () => {
        api.daftarPemanggilan.mockImplementation(() => Promise.reject(new Error('x')));
        api.detailPemanggilan.mockImplementation(() => ok(pemanggilan({ status: 'hadir', orang_tua_id: 'o1' })));
        api.daftarLampiran.mockImplementation(() => ok([lampiran()]));
        renderWithInertia(<BkPemanggilanIndex />, {}, { url: '/bk/pemanggilan?id=p1' });
        expect(screen.getByText('Memuat pemanggilan...')).toBeInTheDocument();
        expect(await screen.findByText('Ubah Pemanggilan Orang Tua')).toBeInTheDocument();
        expect(screen.getByText('Riwayat Pemanggilan')).toBeInTheDocument();
        await tunggu();
        expect(screen.getByDisplayValue('Andreas Sitorus')).toBeDisabled();
        expect(screen.getByText('1 catatan BK sebelumnya')).toBeInTheDocument();
        expect(screen.getByLabelText('No. HP Orang Tua')).toHaveValue('0812');
        expect(screen.getByRole('link', { name: 'Unduh bk-1.pdf' })).toBeInTheDocument();
        expect(within(screen.getByLabelText('Status')).getAllByRole('option').map((o) => o.textContent)).toEqual(['Hadir', 'Selesai']);

        klik('Simpan Perubahan');
        await tunggu();
        expect(api.ubahPemanggilan).not.toHaveBeenCalled();

        isi('Status', 'selesai');
        klik('Simpan Perubahan');
        expect(toast.error).toHaveBeenLastCalledWith('Isi hasil pertemuan sebelum menandai selesai');
        isi(/Hasil Pertemuan/, 'Sepakat');
        isi('Kesepakatan dengan Orang Tua', 'Hadir tiap hari');
        isi('Orang Tua Tersimpan', 'o2');
        api.simpanOrangTua.mockImplementationOnce(() => ok(ORTU[1]!));
        api.ubahPemanggilan.mockImplementationOnce(() => ok(pemanggilan()));
        klik('Simpan Perubahan');
        await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Perubahan pemanggilan disimpan'));
        expect(api.ubahPemanggilan).toHaveBeenCalledWith('p1', {
            status: 'selesai',
            hasil_pertemuan: 'Sepakat',
            kesepakatan: 'Hadir tiap hari',
            orang_tua_id: 'o2',
        });
        await waitFor(() => expect(api.detailPemanggilan).toHaveBeenCalledTimes(2));

        // Hanya lampiran baru
        await screen.findByText('Ubah Pemanggilan Orang Tua');
        fireEvent.change(screen.getByLabelText('Pilih lampiran'), { target: { files: [pdf()] } });
        klik('Simpan Perubahan');
        await waitFor(() => expect(api.unggahLampiran).toHaveBeenCalledWith({ pemanggilan_id: 'p1' }, expect.any(File)));
        await waitFor(() => expect(api.detailPemanggilan).toHaveBeenCalledTimes(3));

        // Cetak tanpa perubahan: langsung membuka pratinjau
        await screen.findByText('Ubah Pemanggilan Orang Tua');
        await tunggu();
        klik(/Cetak Surat Panggilan/);
        expect(await screen.findByRole('dialog', { name: 'Pratinjau Surat Panggilan Orang Tua' })).toBeInTheDocument();
        fireEvent.keyDown(document, { key: 'Escape' });

        klik('Reset');
        await waitFor(() => expect(api.detailPemanggilan).toHaveBeenCalledTimes(4));
        await screen.findByText('Ubah Pemanggilan Orang Tua');
        api.ubahPemanggilan.mockImplementationOnce(() => Promise.reject(galat('Status tidak bisa berubah')));
        isi('Status', 'selesai');
        isi(/Hasil Pertemuan/, 'X');
        klik('Simpan Perubahan');
        await waitFor(() => expect(toast.error).toHaveBeenLastCalledWith('Status tidak bisa berubah'));
    });

    it('jadwal ulang, catatan terkunci, dan galat memuat', async () => {
        api.detailPemanggilan.mockImplementationOnce(() => ok(pemanggilan({ status: 'dijadwal_ulang', orang_tua_id: 'oX' })));
        renderWithInertia(<BkPemanggilanIndex />, {}, { url: '/bk/pemanggilan?id=p1' });
        expect(await screen.findByText(/Untuk menjadwalkan ulang/)).toBeInTheDocument();
        await tunggu();
        expect(screen.getByLabelText('Nama Orang Tua/Wali')).toHaveValue('Rosmaida');
        cleanup();

        api.detailPemanggilan.mockImplementationOnce(() => ok(pemanggilan({ status: 'selesai', hasil_pertemuan: 'Ok' })));
        renderWithInertia(<BkPemanggilanIndex />, {}, { url: '/bk/pemanggilan?id=p1' });
        expect(await screen.findByText(/sudah selesai dan terkunci/)).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Reset' })).not.toBeInTheDocument();
        expect(screen.queryByTestId('kotak-unggah')).not.toBeInTheDocument();
        klik(/Cetak Surat Panggilan/);
        expect(await screen.findByRole('dialog', { name: 'Pratinjau Surat Panggilan Orang Tua' })).toBeInTheDocument();
        cleanup();

        api.detailPemanggilan.mockImplementationOnce(() =>
            ok(pemanggilan({ orang_tua_id: null, nama_orang_tua: null, hubungan_orang_tua: null, jam: null, tempat: null, nomor_surat: null, tanggal_surat: null })),
        );
        renderWithInertia(<BkPemanggilanIndex />, {}, { url: '/bk/pemanggilan?id=p1' });
        await screen.findByText('Ubah Pemanggilan Orang Tua');
        expect(screen.getByLabelText('Nama Orang Tua/Wali')).toHaveValue('');
        cleanup();

        api.detailPemanggilan.mockImplementationOnce(() => Promise.reject(galat('Pemanggilan tidak ditemukan')));
        renderWithInertia(<BkPemanggilanIndex />, {}, { url: '/bk/pemanggilan?id=x' });
        await waitFor(() => expect(kunjungi).toHaveBeenCalledWith('/bk/pemanggilan', { replace: true }));
        expect(toast.error).toHaveBeenCalledWith('Pemanggilan tidak ditemukan');
        cleanup();

        let lepas!: (v: unknown) => void;
        let tolak!: (e: unknown) => void;
        api.detailPemanggilan.mockImplementationOnce(() => new Promise<never>((r) => (lepas = r as (v: unknown) => void))).mockImplementationOnce(() => new Promise((_, r) => (tolak = r)));
        renderWithInertia(<BkPemanggilanIndex />, {}, { url: '/bk/pemanggilan?id=p1' }).unmount();
        renderWithInertia(<BkPemanggilanIndex />, {}, { url: '/bk/pemanggilan?id=p1' }).unmount();
        await act(async () => {
            lepas({ data: pemanggilan() });
            tolak(new Error('x'));
        });
        expect(kunjungi).toHaveBeenCalledTimes(1);
    });

    it('riwayat pemanggilan: kartu, filter, detail, cetak, dan ubah', async () => {
        const data = [
            pemanggilan(),
            pemanggilan({ id: 'p2', status: 'selesai', nama_siswa: 'Bunga', nama_kelas: 'X RPL', tanggal_panggilan: '2026-12-02', jam: null, tempat: null }),
            pemanggilan({ id: 'p3', status: 'hadir', nama_siswa: 'Citra', nama_kelas: null, nisn: null, nomor_surat: null }),
        ];
        api.daftarPemanggilan.mockImplementation(() => okDaftar(data, { dijadwalkan: 1, hadir: 1, selesai: 1 }));
        renderWithInertia(<BkPemanggilanRiwayat />);
        expect(screen.getByText('Memuat riwayat pemanggilan...')).toBeInTheDocument();
        await screen.findByText('Bunga');
        expect(api.daftarPemanggilan).toHaveBeenLastCalledWith({ dari: expect.stringMatching(/-01$/), sampai: undefined, batas: 200 });
        expect(screen.getByText('3 data')).toBeInTheDocument();
        expect(within(screen.getByRole('button', { name: /^Semua/ })).getByText('3')).toBeInTheDocument();
        expect(screen.getAllByText('09:00 · Ruang BK')).toHaveLength(2);

        isi('Sampai tanggal', '2026-12-31');
        await waitFor(() => expect(api.daftarPemanggilan).toHaveBeenLastCalledWith({ dari: expect.any(String), sampai: '2026-12-31', batas: 200 }));
        isi('Dari tanggal', '');
        await screen.findByText('Bunga');
        isi(/^Kelas/, 'X RPL');
        expect(screen.getByText('1 data')).toBeInTheDocument();
        isi(/^Kelas/, '');
        isi(/^Pencarian/, 'citra');
        expect(within(screen.getByRole('button', { name: /^Hadir/ })).getByText('1')).toBeInTheDocument();
        isi(/^Pencarian/, '');
        klik(/^Selesai/);
        expect(screen.getByText('1 data')).toBeInTheDocument();
        klik(/^Semua/);
        expect(screen.getByText('3 data')).toBeInTheDocument();
        isi('Status', 'hadir');
        expect(screen.getByText('1 data')).toBeInTheDocument();
        isi('Status', '');
        klik(/Urutkan/);
        expect(screen.getByText('Terlama')).toBeInTheDocument();

        const barisBunga = screen.getByText('Bunga').closest('tr')!;
        expect(within(barisBunga).queryByRole('button', { name: 'Ubah' })).not.toBeInTheDocument();
        klik('Buat Pemanggilan');
        expect(kunjungi).toHaveBeenLastCalledWith('/bk/pemanggilan');
        const barisAndreas = screen.getByText('Andreas Sitorus').closest('tr')!;
        fireEvent.click(within(barisAndreas).getByRole('button', { name: 'Ubah' }));
        expect(kunjungi).toHaveBeenLastCalledWith('/bk/pemanggilan?id=p1');

        // Detail
        api.detailPemanggilan.mockImplementationOnce(() => ok(pemanggilan({ hasil_pertemuan: 'Baik' })));
        api.daftarLampiran.mockImplementationOnce(() => ok([lampiran()]));
        api.daftarSurat.mockImplementationOnce(() => ok([{ id: 'a1', nomor_surat: '421/BK/1', tanggal_surat: '2026-11-18', diterbitkan_pada: '2026-11-19 02:00' }] as never));
        fireEvent.click(within(barisAndreas).getByRole('button', { name: 'Lihat detail' }));
        const dialog = await screen.findByRole('dialog', { name: 'Detail Pemanggilan Orang Tua' });
        expect(within(dialog).getByText('Dibuat oleh Rina BK')).toBeInTheDocument();
        expect(within(dialog).getByText('Jumat, 20 November 2026 · 09:00 WIB · Ruang BK')).toBeInTheDocument();
        expect(within(dialog).getByText('421/BK/1 · 18 November 2026')).toBeInTheDocument();
        fireEvent.click(within(dialog).getByRole('button', { name: /Ubah/ }));
        expect(kunjungi).toHaveBeenLastCalledWith('/bk/pemanggilan?id=p1');
        fireEvent.click(within(dialog).getByRole('button', { name: /Cetak Surat/ }));
        const surat = await screen.findByRole('dialog', { name: 'Pratinjau Surat Panggilan Orang Tua' });
        api.terbitkanSurat.mockImplementationOnce(() => ok({ id: 'a2', baru: true } as never));
        fireEvent.click(within(surat).getByRole('button', { name: /Cetak Surat/ }));
        await waitFor(() => expect(api.daftarPemanggilan.mock.calls.length).toBeGreaterThanOrEqual(4));
        klik('Batal');

        // Detail tanpa lampiran/surat, status selesai, tanpa data opsional
        api.detailPemanggilan.mockImplementationOnce(() =>
            ok(pemanggilan({ status: 'selesai', nama_pembuat: null, tanggal_surat: null, jam: null, tempat: null, nama_orang_tua: null, nama_kelas: null })),
        );
        api.daftarLampiran.mockImplementationOnce(() => Promise.reject(new Error('x')));
        api.daftarSurat.mockImplementationOnce(() => Promise.reject(new Error('x')));
        await screen.findByText('Bunga');
        fireEvent.click(within(screen.getByText('Bunga').closest('tr')!).getByRole('button', { name: 'Riwayat surat dan lampiran' }));
        const kedua = await screen.findByRole('dialog', { name: 'Detail Pemanggilan Orang Tua' });
        expect(await within(kedua).findByText('Belum ada lampiran')).toBeInTheDocument();
        expect(within(kedua).getByText('Belum ada surat yang dicetak')).toBeInTheDocument();
        expect(within(kedua).queryByRole('button', { name: /Ubah/ })).not.toBeInTheDocument();
        fireEvent.click(within(kedua).getAllByRole('button', { name: 'Tutup' })[1]!);

        api.detailPemanggilan.mockImplementationOnce(() => Promise.reject(galat('Pemanggilan tidak ditemukan')));
        fireEvent.click(within(screen.getByText('Bunga').closest('tr')!).getByRole('button', { name: 'Lihat detail' }));
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Pemanggilan tidak ditemukan'));
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        fireEvent.click(within(screen.getByText('Bunga').closest('tr')!).getByRole('button', { name: 'Cetak surat' }));
        expect(await screen.findByRole('dialog', { name: 'Pratinjau Surat Panggilan Orang Tua' })).toBeInTheDocument();
        klik('Batal');

        let lepas!: (v: unknown) => void;
        let tolak!: (e: unknown) => void;
        api.detailPemanggilan.mockImplementationOnce(() => new Promise<never>((r) => (lepas = r as (v: unknown) => void))).mockImplementationOnce(() => new Promise((_, r) => (tolak = r)));
        fireEvent.click(within(screen.getByText('Bunga').closest('tr')!).getByRole('button', { name: 'Lihat detail' }));
        fireEvent.click(screen.getAllByRole('button', { name: 'Tutup' })[0]!);
        fireEvent.click(within(screen.getByText('Bunga').closest('tr')!).getByRole('button', { name: 'Lihat detail' }));
        fireEvent.click(screen.getAllByRole('button', { name: 'Tutup' })[0]!);
        await act(async () => {
            lepas({ data: pemanggilan() });
            tolak(new Error('x'));
        });
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('riwayat pemanggilan kosong, galat, dan permintaan lama', async () => {
        api.daftarPemanggilan.mockImplementationOnce(() => okDaftar([]));
        renderWithInertia(<BkPemanggilanRiwayat />);
        expect(await screen.findByText('Belum ada pemanggilan pada periode ini')).toBeInTheDocument();
        cleanup();
        api.daftarPemanggilan.mockImplementationOnce(() => okDaftar([pemanggilan({ nomor_surat: null, nisn: null })])).mockImplementationOnce(() => Promise.reject(new Error('x')));
        renderWithInertia(<BkPemanggilanRiwayat />);
        await screen.findByText('Andreas Sitorus');
        isi(/^Pencarian/, 'tidak ada');
        expect(screen.getByText('Tidak ada pemanggilan yang cocok dengan filter')).toBeInTheDocument();
        isi('Dari tanggal', '');
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat riwayat pemanggilan'));
        cleanup();
        let lepas!: (v: unknown) => void;
        let tolak!: (e: unknown) => void;
        api.daftarPemanggilan.mockImplementationOnce(() => new Promise<never>((r) => (lepas = r as (v: unknown) => void))).mockImplementationOnce(() => new Promise((_, r) => (tolak = r)));
        renderWithInertia(<BkPemanggilanRiwayat />);
        isi('Dari tanggal', '');
        cleanup();
        await act(async () => {
            lepas(okDaftar([]));
            tolak(new Error('x'));
        });
        expect(toast.error).toHaveBeenCalledTimes(1);
    });
});

describe('BK — Pendampingan & Pembinaan', () => {
    it('membuat sesi baru (langsung selesai) dan validasi', async () => {
        renderWithInertia(<BkPendampinganIndex />, {}, { url: '/bk/pendampingan' });
        expect(await screen.findByText('Riwayat Pendampingan (3)', { exact: false })).toBeInTheDocument();
        klik(/Riwayat Pendampingan/);
        expect(kunjungi).toHaveBeenLastCalledWith('/bk/pendampingan/riwayat');
        klik('Simpan Sesi');
        expect(toast.error).toHaveBeenLastCalledWith('Pilih kelas dan siswa terlebih dahulu');
        await pilihSiswa();
        expect(screen.getByLabelText('Nama Orang Tua/Wali Hadir')).toHaveValue('Rosmaida');
        expect(screen.queryByLabelText('No. HP Orang Tua')).not.toBeInTheDocument();
        isi(/^Tanggal/, '');
        klik('Simpan Sesi');
        expect(toast.error).toHaveBeenLastCalledWith('Tanggal wajib diisi');
        isi(/^Tanggal/, '2026-12-10');
        klik('Simpan Sesi');
        expect(toast.error).toHaveBeenLastCalledWith('Topik wajib diisi');
        isi(/^Topik/, 'Motivasi');
        isi('Sesi Ke-', '0');
        klik('Simpan Sesi');
        expect(toast.error).toHaveBeenLastCalledWith('Sesi Ke- harus angka 1 atau lebih');
        isi('Sesi Ke-', '2');
        isi(/Hubungan dengan Siswa/, '');
        klik('Simpan Sesi');
        expect(toast.error).toHaveBeenLastCalledWith('Pilih hubungan orang tua dengan siswa');
        isi(/Hubungan dengan Siswa/, 'ibu');
        isi('Status', 'selesai');
        expect(screen.getByText(/akan terkunci/)).toBeInTheDocument();
        klik('Simpan Sesi');
        expect(toast.error).toHaveBeenLastCalledWith('Isi Hasil sebelum menandai sesi selesai');
        isi(/^Hasil/, 'Membaik');
        isi('Jenis Kegiatan *', 'pembinaan');
        fireEvent.change(screen.getByLabelText('Pilih lampiran'), { target: { files: [pdf()] } });
        api.buatPendampingan.mockImplementationOnce(() => ok(pendampingan({ id: 'd9' })));
        api.ubahPendampingan.mockImplementationOnce(() => ok(pendampingan()));
        api.unggahLampiran.mockImplementationOnce(() => Promise.reject(new Error('x')));
        klik('Simpan Sesi');
        await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Sesi pendampingan disimpan'));
        expect(api.simpanOrangTua).toHaveBeenCalledWith('s1', { nama: 'Rosmaida', hubungan: 'ibu' });
        expect(api.buatPendampingan).toHaveBeenCalledWith({
            siswa_id: 's1',
            orang_tua_id: 'o1',
            jenis: 'pembinaan',
            tanggal: '2026-12-10',
            sesi_ke: 2,
            topik: 'Motivasi',
            permasalahan: null,
            uraian_kegiatan: null,
            hasil: 'Membaik',
            rencana_tindak_lanjut: null,
        });
        expect(api.ubahPendampingan).toHaveBeenCalledWith('d9', { status: 'selesai' });
        expect(toast.error).toHaveBeenCalledWith('Gagal mengunggah a.pdf');
        expect(kunjungi).toHaveBeenLastCalledWith('/bk/pendampingan?id=d9', { replace: true });

        klik('Reset');
        expect(screen.getByLabelText(/^Topik/)).toHaveValue('');
        isi(/^Topik/, 'Lagi');
        isi('Nama Orang Tua/Wali Hadir', '');
        api.buatPendampingan.mockImplementationOnce(() => Promise.reject(galat('topik paling panjang 200 karakter')));
        klik('Simpan Sesi');
        await waitFor(() => expect(toast.error).toHaveBeenLastCalledWith('topik paling panjang 200 karakter'));
        api.buatPendampingan.mockImplementationOnce(() => ok(pendampingan({ id: 'd8' })));
        klik('Simpan Sesi');
        await waitFor(() => expect(api.buatPendampingan).toHaveBeenLastCalledWith(expect.objectContaining({ sesi_ke: null, orang_tua_id: null })));
    });

    it('mengubah sesi, terkunci, dan galat memuat', async () => {
        api.daftarPendampingan.mockImplementation(() => Promise.reject(new Error('x')));
        api.detailPendampingan.mockImplementation(() => ok(pendampingan({ orang_tua_id: null, nama_orang_tua: null, hubungan_orang_tua: null, sesi_ke: null })));
        renderWithInertia(<BkPendampinganIndex />, {}, { url: '/bk/pendampingan?id=d1' });
        expect(screen.getByText('Memuat catatan pendampingan...')).toBeInTheDocument();
        await screen.findByText('Ubah Sesi Pendampingan & Pembinaan');
        await tunggu();
        expect(screen.getByLabelText('Nama Orang Tua/Wali Hadir')).toHaveValue('');
        klik('Simpan Perubahan');
        await tunggu();
        expect(api.ubahPendampingan).not.toHaveBeenCalled();

        isi('Jenis Kegiatan *', 'pembinaan');
        isi('Sesi Ke-', '3');
        isi('Permasalahan', '');
        isi('Uraian Kegiatan', 'Diskusi');
        isi('Orang Tua Tersimpan', 'o2');
        api.simpanOrangTua.mockImplementationOnce(() => ok(ORTU[1]!));
        api.ubahPendampingan.mockImplementationOnce(() => ok(pendampingan()));
        klik('Simpan Perubahan');
        await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Perubahan sesi disimpan'));
        expect(api.ubahPendampingan).toHaveBeenCalledWith('d1', { jenis: 'pembinaan', sesi_ke: 3, permasalahan: null, uraian_kegiatan: 'Diskusi', orang_tua_id: 'o2' });
        await waitFor(() => expect(api.detailPendampingan).toHaveBeenCalledTimes(2));

        await screen.findByText('Ubah Sesi Pendampingan & Pembinaan');
        isi('Sesi Ke-', '5');
        api.ubahPendampingan.mockImplementationOnce(() => Promise.reject(galat('Pendampingan yang sudah selesai tidak dapat diubah')));
        klik('Simpan Perubahan');
        await waitFor(() => expect(toast.error).toHaveBeenLastCalledWith('Pendampingan yang sudah selesai tidak dapat diubah'));
        expect(api.ubahPendampingan).toHaveBeenLastCalledWith('d1', { sesi_ke: 5 });
        fireEvent.change(screen.getByLabelText('Pilih lampiran'), { target: { files: [pdf()] } });
        isi('Sesi Ke-', '');
        klik('Reset');
        await waitFor(() => expect(api.detailPendampingan).toHaveBeenCalledTimes(3));
        await screen.findByText('Ubah Sesi Pendampingan & Pembinaan');
        fireEvent.change(screen.getByLabelText('Pilih lampiran'), { target: { files: [pdf()] } });
        klik('Simpan Perubahan');
        await waitFor(() => expect(api.unggahLampiran).toHaveBeenCalledWith({ pendampingan_id: 'd1' }, expect.any(File)));
        cleanup();

        api.detailPendampingan.mockImplementationOnce(() => ok(pendampingan({ sesi_ke: 2, permasalahan: null })));
        renderWithInertia(<BkPendampinganIndex />, {}, { url: '/bk/pendampingan?id=d1' });
        await screen.findByText('Ubah Sesi Pendampingan & Pembinaan');
        expect(screen.getByLabelText('Permasalahan')).toHaveValue('');
        isi('Sesi Ke-', '');
        api.ubahPendampingan.mockImplementationOnce(() => ok(pendampingan()));
        klik('Simpan Perubahan');
        await waitFor(() => expect(api.ubahPendampingan).toHaveBeenLastCalledWith('d1', { sesi_ke: null }));
        cleanup();

        api.detailPendampingan.mockImplementationOnce(() => ok(pendampingan({ status: 'selesai', hasil: 'Ok' })));
        renderWithInertia(<BkPendampinganIndex />, {}, { url: '/bk/pendampingan?id=d1' });
        expect(await screen.findByText(/Sesi ini sudah selesai dan terkunci/)).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Simpan Perubahan' })).not.toBeInTheDocument();
        await tunggu();
        expect(screen.getByLabelText('Nama Orang Tua/Wali Hadir')).toHaveValue('Rosmaida');
        cleanup();

        api.detailPendampingan.mockImplementationOnce(() => Promise.reject(galat('Pendampingan tidak ditemukan')));
        renderWithInertia(<BkPendampinganIndex />, {}, { url: '/bk/pendampingan?id=x' });
        await waitFor(() => expect(kunjungi).toHaveBeenCalledWith('/bk/pendampingan', { replace: true }));
        cleanup();
        let lepas!: (v: unknown) => void;
        let tolak!: (e: unknown) => void;
        api.detailPendampingan.mockImplementationOnce(() => new Promise<never>((r) => (lepas = r as (v: unknown) => void))).mockImplementationOnce(() => new Promise((_, r) => (tolak = r)));
        renderWithInertia(<BkPendampinganIndex />, {}, { url: '/bk/pendampingan?id=d1' }).unmount();
        renderWithInertia(<BkPendampinganIndex />, {}, { url: '/bk/pendampingan?id=d1' }).unmount();
        await act(async () => {
            lepas({ data: pendampingan() });
            tolak(new Error('x'));
        });
        expect(kunjungi).toHaveBeenCalledTimes(1);
    });

    it('riwayat pendampingan: kartu, cari, detail, ubah', async () => {
        const data = [
            pendampingan(),
            pendampingan({ id: 'd2', status: 'selesai', nama_siswa: 'Bunga', jenis: 'pembinaan', sesi_ke: null, tanggal: '2026-10-01' }),
            pendampingan({ id: 'd3', jenis: 'aneh', nama_siswa: 'Citra', nama_kelas: null }),
        ];
        api.daftarPendampingan.mockImplementation(() => okDaftar(data, { masih_berjalan: 2, selesai: 1 }));
        renderWithInertia(<BkPendampinganRiwayat />);
        expect(screen.getByText('Memuat riwayat pendampingan...')).toBeInTheDocument();
        await screen.findByText('Bunga');
        expect(screen.getByText('aneh')).toBeInTheDocument();
        expect(within(screen.getByRole('button', { name: /^Semua/ })).getByText('3')).toBeInTheDocument();
        fireEvent.change(screen.getByPlaceholderText('Cari siswa atau topik'), { target: { value: 'bunga' } });
        expect(within(screen.getByRole('button', { name: /^Selesai/ })).getByText('1')).toBeInTheDocument();
        expect(within(screen.getByRole('button', { name: /^Masih Berjalan/ })).getByText('0')).toBeInTheDocument();
        fireEvent.change(screen.getByPlaceholderText('Cari siswa atau topik'), { target: { value: '' } });
        klik(/^Selesai/);
        expect(screen.getByText('1 data')).toBeInTheDocument();
        klik(/^Semua/);
        klik(/Urutkan/);
        klik('Buat Sesi Baru');
        expect(kunjungi).toHaveBeenLastCalledWith('/bk/pendampingan');
        const baris = screen.getByText('Andreas Sitorus').closest('tr')!;
        fireEvent.click(within(baris).getByRole('button', { name: 'Ubah' }));
        expect(kunjungi).toHaveBeenLastCalledWith('/bk/pendampingan?id=d1');
        expect(within(screen.getByText('Bunga').closest('tr')!).queryByRole('button', { name: 'Ubah' })).not.toBeInTheDocument();

        api.detailPendampingan.mockImplementationOnce(() => ok(pendampingan()));
        api.daftarLampiran.mockImplementationOnce(() => ok([lampiran()]));
        fireEvent.click(within(baris).getByRole('button', { name: 'Lihat detail' }));
        const dialog = await screen.findByRole('dialog', { name: 'Detail Sesi Pendampingan & Pembinaan' });
        expect(within(dialog).getByText('Ke-1')).toBeInTheDocument();
        expect(within(dialog).getByText('Rosmaida (Ibu)')).toBeInTheDocument();
        fireEvent.click(within(dialog).getByRole('button', { name: /Ubah/ }));
        fireEvent.click(screen.getAllByRole('button', { name: 'Tutup' })[0]!);

        api.detailPendampingan.mockImplementationOnce(() =>
            ok(pendampingan({ status: 'selesai', nama_pembuat: null, sesi_ke: null, nama_orang_tua: null, nama_kelas: null })),
        );
        api.daftarLampiran.mockImplementationOnce(() => Promise.reject(new Error('x')));
        fireEvent.click(within(baris).getByRole('button', { name: 'Riwayat dan lampiran' }));
        const kedua = await screen.findByRole('dialog', { name: 'Detail Sesi Pendampingan & Pembinaan' });
        expect(await within(kedua).findByText('Belum ada lampiran')).toBeInTheDocument();
        expect(within(kedua).getByText('Dicatat oleh –')).toBeInTheDocument();
        fireEvent.click(screen.getAllByRole('button', { name: 'Tutup' })[0]!);

        api.detailPendampingan.mockImplementationOnce(() => Promise.reject(galat('Pendampingan tidak ditemukan')));
        fireEvent.click(within(baris).getByRole('button', { name: 'Lihat detail' }));
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Pendampingan tidak ditemukan'));
        let lepas!: (v: unknown) => void;
        let tolak!: (e: unknown) => void;
        api.detailPendampingan.mockImplementationOnce(() => new Promise<never>((r) => (lepas = r as (v: unknown) => void))).mockImplementationOnce(() => new Promise((_, r) => (tolak = r)));
        fireEvent.click(within(baris).getByRole('button', { name: 'Lihat detail' }));
        fireEvent.click(screen.getAllByRole('button', { name: 'Tutup' })[0]!);
        fireEvent.click(within(baris).getByRole('button', { name: 'Lihat detail' }));
        fireEvent.click(screen.getAllByRole('button', { name: 'Tutup' })[0]!);
        await act(async () => {
            lepas({ data: pendampingan() });
            tolak(new Error('x'));
        });
        expect(toast.error).toHaveBeenCalledTimes(1);
    });

    it('riwayat pendampingan kosong dan galat', async () => {
        api.daftarPendampingan.mockImplementationOnce(() => okDaftar([]));
        renderWithInertia(<BkPendampinganRiwayat />);
        expect(await screen.findByText('Belum ada sesi pendampingan')).toBeInTheDocument();
        cleanup();
        api.daftarPendampingan.mockImplementationOnce(() => okDaftar([pendampingan()]));
        renderWithInertia(<BkPendampinganRiwayat />);
        await screen.findByText('Andreas Sitorus');
        fireEvent.change(screen.getByPlaceholderText('Cari siswa atau topik'), { target: { value: 'tidak ada' } });
        expect(screen.getByText('Tidak ada sesi yang cocok')).toBeInTheDocument();
        cleanup();
        api.daftarPendampingan.mockImplementationOnce(() => Promise.reject(new Error('x')));
        renderWithInertia(<BkPendampinganRiwayat />);
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat riwayat pendampingan'));
        cleanup();
        let lepas!: (v: unknown) => void;
        let tolak!: (e: unknown) => void;
        api.daftarPendampingan.mockImplementationOnce(() => new Promise<never>((r) => (lepas = r as (v: unknown) => void))).mockImplementationOnce(() => new Promise((_, r) => (tolak = r)));
        renderWithInertia(<BkPendampinganRiwayat />).unmount();
        renderWithInertia(<BkPendampinganRiwayat />).unmount();
        await act(async () => {
            lepas(okDaftar([]));
            tolak(new Error('x'));
        });
        expect(toast.error).toHaveBeenCalledTimes(1);
    });
});

describe('BK — Pengembalian Siswa', () => {
    it('ringkasan riwayat untuk dasar pertimbangan', () => {
        expect(ringkasRiwayat(profil({ pemanggilan: [], pendampingan: [] }))).toBe('');
        expect(ringkasRiwayat(profil())).toBe(
            'Riwayat pembinaan BK:\n- 10/11/2026: pembinaan orang tua: Disiplin [Masih Berjalan]\n- 20/11/2026: pemanggilan orang tua (Perilaku) [Selesai]',
        );
    });

    it('mengajukan pengembalian sementara dan permanen', async () => {
        renderWithInertia(<BkPengembalianIndex />, {}, { url: '/bk/pengembalian' });
        expect(await screen.findByText('Riwayat Pengembalian (2)', { exact: false })).toBeInTheDocument();
        klik(/Riwayat Pengembalian/);
        expect(kunjungi).toHaveBeenLastCalledWith('/bk/pengembalian/riwayat');
        klik('Ajukan ke Kepala Sekolah');
        expect(toast.error).toHaveBeenLastCalledWith('Pilih kelas dan siswa terlebih dahulu');
        await pilihSiswa();
        expect(screen.getByLabelText(/Dasar Pertimbangan/)).toHaveValue(ringkasRiwayat(profil()));
        expect(screen.getByLabelText('Nama Orang Tua/Wali Penerima')).toHaveValue('Rosmaida');
        isi(/Tanggal Pengajuan/, '');
        klik('Ajukan ke Kepala Sekolah');
        expect(toast.error).toHaveBeenLastCalledWith('Tanggal pengajuan wajib diisi');
        isi(/Tanggal Pengajuan/, '2026-12-15');
        klik('Ajukan ke Kepala Sekolah');
        expect(toast.error).toHaveBeenLastCalledWith('Alasan pengembalian wajib diisi');
        isi(/Alasan Pengembalian/, 'Pelanggaran');
        klik('Ajukan ke Kepala Sekolah');
        expect(toast.error).toHaveBeenLastCalledWith('Pengembalian sementara wajib diisi tanggal mulai dan sampai');
        isi(/^Mulai/, '2026-12-20');
        isi(/^Sampai/, '2026-12-10');
        klik('Ajukan ke Kepala Sekolah');
        expect(toast.error).toHaveBeenLastCalledWith('Tanggal sampai tidak boleh sebelum tanggal mulai');
        isi(/^Sampai/, '2026-12-30');
        isi(/Hubungan dengan Siswa/, '');
        klik('Ajukan ke Kepala Sekolah');
        expect(toast.error).toHaveBeenLastCalledWith('Pilih hubungan orang tua dengan siswa');
        isi(/Hubungan dengan Siswa/, 'ibu');
        fireEvent.change(screen.getByLabelText('Pilih lampiran'), { target: { files: [pdf()] } });
        api.ajukanPengembalian.mockImplementationOnce(() => Promise.reject(galat('Siswa ini masih punya pengembalian berstatus diajukan')));
        klik('Ajukan ke Kepala Sekolah');
        await waitFor(() => expect(toast.error).toHaveBeenLastCalledWith('Siswa ini masih punya pengembalian berstatus diajukan'));
        api.ajukanPengembalian.mockImplementationOnce(() => ok(pengembalian({ id: 'k9' })));
        klik('Ajukan ke Kepala Sekolah');
        await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Pengajuan dikirim ke Kepala Sekolah'));
        expect(api.ajukanPengembalian).toHaveBeenLastCalledWith({
            siswa_id: 's1',
            orang_tua_id: 'o1',
            nomor_surat: null,
            tanggal_pengajuan: '2026-12-15',
            jenis: 'sementara',
            tanggal_mulai: '2026-12-20',
            tanggal_sampai: '2026-12-30',
            alasan: 'Pelanggaran',
            dasar_pertimbangan: ringkasRiwayat(profil()),
        });
        expect(api.unggahLampiran).toHaveBeenCalledWith({ pengembalian_id: 'k9' }, expect.any(File));
        expect(kunjungi).toHaveBeenLastCalledWith('/bk/pengembalian/riwayat');

        // Permanen tanpa tanggal sampai; reset
        isi(/Jenis Pengembalian/, 'permanen');
        expect(screen.getByLabelText(/^Sampai/)).toBeDisabled();
        expect(screen.getByLabelText(/^Sampai/)).toHaveValue('');
        isi(/^Mulai/, '');
        isi('Nama Orang Tua/Wali Penerima', '');
        api.unggahLampiran.mockImplementationOnce(() => Promise.reject(new Error('x')));
        fireEvent.change(screen.getByLabelText('Pilih lampiran'), { target: { files: [pdf()] } });
        api.ajukanPengembalian.mockImplementationOnce(() => ok(pengembalian({ id: 'k8' })));
        klik('Ajukan ke Kepala Sekolah');
        await waitFor(() => expect(api.ajukanPengembalian).toHaveBeenLastCalledWith(expect.objectContaining({ jenis: 'permanen', tanggal_mulai: null, tanggal_sampai: null, orang_tua_id: null })));
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('1 lampiran gagal diunggah. Coba unggah lagi lewat Ubah.'));
        klik('Reset');
        expect(screen.getByLabelText(/Alasan Pengembalian/)).toHaveValue('');

        // Ganti siswa: profil dikosongkan dulu
        fireEvent.change(screen.getByLabelText(/^Siswa/), { target: { value: '' } });
        expect(screen.getByLabelText(/Dasar Pertimbangan/)).toHaveValue('');
    });

    it('mengubah pengajuan, terkunci setelah diputuskan, dan galat memuat', async () => {
        api.daftarPengembalian.mockImplementation(() => Promise.reject(new Error('x')));
        api.detailPengembalian.mockImplementation(() => ok(pengembalian({ nomor_surat: null, dasar_pertimbangan: null })));
        renderWithInertia(<BkPengembalianIndex />, {}, { url: '/bk/pengembalian?id=k1' });
        expect(screen.getByText('Memuat pengajuan...')).toBeInTheDocument();
        await screen.findByText('Ubah Pengajuan Pengembalian Siswa');
        await tunggu();
        expect(screen.getByLabelText(/Dasar Pertimbangan/)).toHaveValue('');
        klik('Simpan Perubahan');
        await tunggu();
        expect(api.ubahPengembalian).not.toHaveBeenCalled();

        isi(/Jenis Pengembalian/, 'permanen');
        isi('Nomor Surat', 'N-2');
        isi('Orang Tua Tersimpan', '');
        api.ubahPengembalian.mockImplementationOnce(() => ok(pengembalian()));
        klik('Simpan Perubahan');
        await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Perubahan pengajuan disimpan'));
        expect(api.ubahPengembalian).toHaveBeenCalledWith('k1', { nomor_surat: 'N-2', jenis: 'permanen', tanggal_sampai: null, orang_tua_id: null });
        await waitFor(() => expect(api.detailPengembalian).toHaveBeenCalledTimes(2));

        await screen.findByText('Ubah Pengajuan Pengembalian Siswa');
        isi(/Alasan Pengembalian/, 'Baru');
        api.ubahPengembalian.mockImplementationOnce(() => Promise.reject(galat('Pengajuan yang sudah disetujui tidak dapat diubah')));
        klik('Simpan Perubahan');
        await waitFor(() => expect(toast.error).toHaveBeenLastCalledWith('Pengajuan yang sudah disetujui tidak dapat diubah'));
        klik('Reset');
        await waitFor(() => expect(api.detailPengembalian).toHaveBeenCalledTimes(3));
        await screen.findByText('Ubah Pengajuan Pengembalian Siswa');
        fireEvent.change(screen.getByLabelText('Pilih lampiran'), { target: { files: [pdf()] } });
        klik('Simpan Perubahan');
        await waitFor(() => expect(api.unggahLampiran).toHaveBeenCalledWith({ pengembalian_id: 'k1' }, expect.any(File)));
        cleanup();

        api.detailPengembalian.mockImplementationOnce(() =>
            ok(pengembalian({ status: 'disetujui', orang_tua_id: null, nama_orang_tua: null, hubungan_orang_tua: null })),
        );
        renderWithInertia(<BkPengembalianIndex />, {}, { url: '/bk/pengembalian?id=k1' });
        expect(await screen.findByText(/Pengajuan ini sudah disetujui dan tidak dapat diubah/)).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Reset' })).not.toBeInTheDocument();
        cleanup();

        api.detailPengembalian.mockImplementationOnce(() => Promise.reject(galat('Pengembalian tidak ditemukan')));
        renderWithInertia(<BkPengembalianIndex />, {}, { url: '/bk/pengembalian?id=x' });
        await waitFor(() => expect(kunjungi).toHaveBeenCalledWith('/bk/pengembalian', { replace: true }));
        cleanup();
        let lepas!: (v: unknown) => void;
        let tolak!: (e: unknown) => void;
        api.detailPengembalian.mockImplementationOnce(() => new Promise<never>((r) => (lepas = r as (v: unknown) => void))).mockImplementationOnce(() => new Promise((_, r) => (tolak = r)));
        renderWithInertia(<BkPengembalianIndex />, {}, { url: '/bk/pengembalian?id=k1' }).unmount();
        renderWithInertia(<BkPengembalianIndex />, {}, { url: '/bk/pengembalian?id=k1' }).unmount();
        await act(async () => {
            lepas({ data: pengembalian() });
            tolak(new Error('x'));
        });
        expect(kunjungi).toHaveBeenCalledTimes(1);
    });

    it('riwayat pengembalian: detail, riwayat aktivitas, cetak, dan ajukan', async () => {
        api.daftarPengembalian.mockImplementation(() =>
            okDaftar([pengembalian(), pengembalian({ id: 'k2', status: 'disetujui', nama_siswa: 'Bunga', diputuskan_oleh: 'u' })], { diajukan: 1, disetujui: 1 }),
        );
        api.detailPengembalian.mockImplementation((id: string) =>
            ok(id === 'k2' ? pengembalian({ id: 'k2', status: 'disetujui', diputuskan_oleh: 'u' }) : pengembalian()),
        );
        api.riwayatPengembalian.mockImplementation(() => ok([]));
        renderWithInertia(<BkPengembalianRiwayat />);
        await screen.findByText('Andreas Sitorus');
        isi('Dari tanggal', '');
        klik('Ajukan Pengembalian');
        expect(kunjungi).toHaveBeenLastCalledWith('/bk/pengembalian');
        const andreas = screen.getByText('Andreas Sitorus').closest('tr')!;
        fireEvent.click(within(andreas).getByRole('button', { name: 'Ubah' }));
        expect(kunjungi).toHaveBeenLastCalledWith('/bk/pengembalian?id=k1');

        fireEvent.click(within(andreas).getByRole('button', { name: 'Riwayat aktivitas' }));
        expect(await screen.findByText('Belum ada aktivitas tercatat.')).toBeInTheDocument();
        fireEvent.click(within(screen.getByRole('dialog', { name: 'Riwayat Aktivitas' })).getAllByRole('button', { name: 'Tutup' })[1]!);

        fireEvent.click(within(andreas).getByRole('button', { name: 'Lihat detail' }));
        const detail = await screen.findByRole('dialog', { name: 'Detail Pengembalian Siswa' });
        await within(detail).findByText('Menunggu persetujuan Kepala Sekolah.');
        fireEvent.click(within(detail).getByRole('button', { name: /Ubah/ }));
        expect(kunjungi).toHaveBeenLastCalledWith('/bk/pengembalian?id=k1');
        fireEvent.click(within(detail).getAllByRole('button', { name: 'Tutup' })[1]!);

        // Disetujui: tandai selesai memuat ulang daftar, lalu cetak dari detail
        const bunga = screen.getByText('Bunga').closest('tr')!;
        fireEvent.click(within(bunga).getByRole('button', { name: 'Lihat detail' }));
        const detail2 = await screen.findByRole('dialog', { name: 'Detail Pengembalian Siswa' });
        await within(detail2).findByText('Disetujui Kepala Sekolah');
        vi.spyOn(window, 'confirm').mockReturnValue(true);
        api.selesaikanPengembalian.mockImplementationOnce(() => ok(pengembalian()));
        fireEvent.click(within(detail2).getByRole('button', { name: 'Tandai Selesai' }));
        await waitFor(() => expect(api.daftarPengembalian).toHaveBeenCalledTimes(2));
        api.pratinjauSurat.mockImplementation(() => ok(dataSurat({ jenis_surat: 'pengembalian_siswa', catatan: pengembalian({ status: 'disetujui' }) })));
        fireEvent.click(within(screen.getByRole('dialog', { name: 'Detail Pengembalian Siswa' })).getByRole('button', { name: /Cetak Surat/ }));
        const surat = await screen.findByRole('dialog', { name: 'Pratinjau Surat Pengembalian Siswa' });
        api.terbitkanSurat.mockImplementationOnce(() => ok({ id: 'a1', baru: true } as never));
        fireEvent.click(within(surat).getByRole('button', { name: /Cetak Surat/ }));
        await waitFor(() => expect(api.daftarPengembalian).toHaveBeenCalledTimes(3));
        klik('Batal');

        fireEvent.click(within(screen.getByText('Bunga').closest('tr')!).getByRole('button', { name: 'Cetak surat' }));
        expect(await screen.findByRole('dialog', { name: 'Pratinjau Surat Pengembalian Siswa' })).toBeInTheDocument();
        klik('Batal');
    });
});
