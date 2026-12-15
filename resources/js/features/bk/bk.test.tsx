import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { Phone } from 'lucide-react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { aktivitas, dataSurat, galat, lampiran, ok, okDaftar, ORTU, pemanggilan, pengembalian, profil, SISWA } from '@/test/bk-data';

import { ambilSemuaSiswa, bkApi } from './api';
import { cetakElemen } from './cetak';
import {
    BagianLampiran,
    Baris,
    DaftarFileBaru,
    DaftarLampiranTersimpan,
    JudulBagian,
    KepalaHalaman,
    KotakUnggah,
    ModalBk,
    SelSiswaOrtu,
    ukuranFile,
} from './Komponen';
import * as k from './konstanta';
import { DaftarPengembalian, DetailPengembalian, RiwayatAktivitas, uraikanAktivitas } from './Pengembalian';
import PilihSiswa, { dariOrangTua, IsianOrangTua, ORTU_KOSONG, simpanIsianOrtu } from './PilihSiswa';
import { ModalSurat, TemplateSurat, type IsiSurat } from './Surat';

vi.mock('./cetak', () => ({ cetakElemen: vi.fn() }));

const api = bkApi as unknown as Record<keyof typeof bkApi, ReturnType<typeof vi.fn>>;

beforeEach(() => {
    for (const nama of Object.keys(bkApi) as (keyof typeof bkApi)[]) {
        vi.spyOn(bkApi, nama).mockImplementation(() => Promise.reject(new Error(`${nama} belum diatur`)));
    }
    vi.spyOn(toast, 'error');
    vi.spyOn(toast, 'success');
});
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

describe('konstanta BK', () => {
    it('label, tanggal, dan periode', () => {
        expect(k.labelDari(k.STATUS_PANGGILAN, 'hadir')).toBe('Hadir');
        expect(k.labelDari(k.STATUS_PANGGILAN, 'aneh')).toBe('aneh');
        expect(k.labelDari(k.STATUS_PANGGILAN, null)).toBe('–');
        expect(k.labelKategori('kehadiran')).toBe('Kehadiran');
        expect(k.labelPendek(k.HUBUNGAN, 'ayah')).toBe('ayah');
        expect(k.labelPendek(k.HUBUNGAN, null)).toBe('–');
        expect(k.labelHubungan('wali')).toBe('Wali');
        expect(k.tanggalPendek('2026-11-20')).toBe('20 Nov 2026');
        expect(k.tanggalPendek(null)).toBe('–');
        expect(k.tanggalPanjang('2026-11-20')).toBe('20 November 2026');
        expect(k.tanggalPanjang('salah')).toBe('–');
        expect(k.hariTanggal('2026-11-20')).toBe('Jumat, 20 November 2026');
        expect(k.hariTanggal(undefined)).toBe('–');
        expect(k.hariIni()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(k.periodeBulanIni()).toEqual({ dari: `${k.hariIni().slice(0, 8)}01`, sampai: '' });
        expect(k.lamaHari('2026-12-01', '2026-12-14')).toBe(14);
        expect(k.lamaHari('2026-12-01', null)).toBeNull();
        expect(k.inisial('andreas  sitorus pane')).toBe('AS');
        expect(k.inisial(null)).toBe('');
        expect(k.teksAtauNull('  ')).toBeNull();
        expect(k.teksAtauNull(undefined)).toBeNull();
        expect(k.teksAtauNull(' a ')).toBe('a');
        expect(k.tujuanSurat(ORTU[0]!)).toBe('Rosmaida (Ibu)');
        expect(k.tujuanSurat(null)).toBe('–');
        expect(k.periodePendek({})).toBe('—');
        expect(k.periodePendek({ tanggal_mulai: '2026-12-01', tanggal_sampai: 5 })).toBe('Mulai 01 Des 2026');
        expect(k.periodePendek({ tanggal_mulai: '2026-11-24', tanggal_sampai: '2026-12-08' })).toBe('24 Nov – 08 Des 2026');
        expect(k.periodePendek({ tanggal_mulai: '2026-12-24', tanggal_sampai: '2027-01-08' })).toBe('24 Des 2026 – 08 Jan 2027');
        expect(k.waktuLokal(null)).toBe('–');
        expect(k.waktuLokal('2026-13-45 99:99')).toBe('2026-13-45 99:99');
        expect(k.waktuLokal('2026-11-30 04:54')).toMatch(/^\d{2} \w{3} 2026, \d{2}:\d{2}$/);
        expect(k.waktuIso('x')).toBe('–');
        expect(k.waktuIso('2026-11-30T04:54:00Z')).toMatch(/^\d{1,2} \w{3} 2026, \d{2}\.\d{2}$/);
        expect(k.idDariUrl('/bk/pemanggilan?id=abc')).toBe('abc');
        expect(k.idDariUrl('/bk/pemanggilan')).toBeNull();
    });

    it('hitungan kartu status', () => {
        const baris = [{ status: 'hadir' }, { status: 'hadir' }, { status: 'selesai' }];
        expect(k.hitungKartuStatus(k.STATUS_PANGGILAN, baris, null)).toMatchObject({ '': 3, hadir: 2, selesai: 1, dijadwalkan: 0 });
        expect(k.hitungKartuStatus(k.STATUS_PANGGILAN, baris, { hadir: 9 })).toMatchObject({ '': 9, hadir: 9, selesai: 0 });
        expect(k.hitungKartuStatus(k.STATUS_PANGGILAN, baris, { hadir: 9 }, (s) => s !== 'hadir')).toMatchObject({ hadir: 2 });
    });
});

describe('API BK', () => {
    it('memanggil endpoint /bk/api dan mengambil semua siswa per halaman', async () => {
        vi.restoreAllMocks();
        const get = vi.spyOn(axios, 'get').mockResolvedValue({ data: { data: [] } });
        const post = vi.spyOn(axios, 'post').mockResolvedValue({ data: { data: { id: 'x' } } });
        const put = vi.spyOn(axios, 'put').mockResolvedValue({ data: { data: { id: 'x' } } });

        await bkApi.cariSiswa({ cari: 'a' });
        await bkApi.profilSiswa('s1');
        await bkApi.daftarPemanggilan({});
        await bkApi.detailPemanggilan('p1');
        await bkApi.daftarPendampingan({});
        await bkApi.detailPendampingan('d1');
        await bkApi.daftarPengembalian({});
        await bkApi.detailPengembalian('k1');
        await bkApi.riwayatPengembalian('k1');
        await bkApi.daftarLampiran({ pemanggilan_id: 'p1' });
        await bkApi.pratinjauSurat({ pengembalian_id: 'k1' });
        await bkApi.daftarSurat({ pendampingan_id: 'd1' });
        expect(get.mock.calls.map((c) => c[0])).toEqual([
            '/bk/api/siswa',
            '/bk/api/siswa/s1',
            '/bk/api/pemanggilan',
            '/bk/api/pemanggilan/p1',
            '/bk/api/pendampingan',
            '/bk/api/pendampingan/d1',
            '/bk/api/pengembalian',
            '/bk/api/pengembalian/k1',
            '/bk/api/pengembalian/k1/riwayat',
            '/bk/api/lampiran',
            '/bk/api/surat/pratinjau',
            '/bk/api/surat',
        ]);

        await bkApi.simpanOrangTua('s1', { nama: 'A' });
        await bkApi.buatPemanggilan({});
        await bkApi.buatPendampingan({});
        await bkApi.ajukanPengembalian({});
        await bkApi.putuskanPengembalian('k1', { keputusan: 'disetujui', catatan_keputusan: null });
        await bkApi.selesaikanPengembalian('k1');
        await bkApi.terbitkanSurat({ pemanggilan_id: 'p1', tanggal_surat: '2026-11-20', nomor_surat: 'N' });
        await bkApi.unggahLampiran({ pengembalian_id: 'k1' }, new File(['%PDF'], 'a.pdf'));
        const form = post.mock.calls.at(-1)![1] as FormData;
        expect(form.get('pengembalian_id')).toBe('k1');
        expect((form.get('file') as File).name).toBe('a.pdf');
        expect(post.mock.calls.map((c) => c[0])).toEqual([
            '/bk/api/siswa/s1/orang-tua',
            '/bk/api/pemanggilan',
            '/bk/api/pendampingan',
            '/bk/api/pengembalian',
            '/bk/api/pengembalian/k1/keputusan',
            '/bk/api/pengembalian/k1/selesai',
            '/bk/api/surat',
            '/bk/api/lampiran',
        ]);
        await bkApi.ubahPemanggilan('p1', {});
        await bkApi.ubahPendampingan('d1', {});
        await bkApi.ubahPengembalian('k1', {});
        expect(put.mock.calls.map((c) => c[0])).toEqual(['/bk/api/pemanggilan/p1', '/bk/api/pendampingan/d1', '/bk/api/pengembalian/k1']);

        get.mockReset();
        const penuh = Array.from({ length: 200 }, (_, i) => ({ ...SISWA[0]!, siswa_id: `x${i}` }));
        get.mockResolvedValueOnce({ data: { data: penuh } }).mockResolvedValueOnce({ data: { data: SISWA } });
        expect(await ambilSemuaSiswa()).toHaveLength(204);
        expect(get.mock.calls[1]![1]).toEqual({ params: { batas: 200, halaman: 2 } });
    });
});

describe('Cetak', () => {
    it('mencetak lewat iframe, menunggu logo bila belum termuat', async () => {
        const { cetakElemen: asli } = await vi.importActual<typeof import('./cetak')>('./cetak');
        vi.useFakeTimers();
        const print = vi.fn();
        const buat = document.createElement.bind(document);
        vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
            const el = buat(tag);
            if (tag === 'iframe') {
                Object.defineProperty(el, 'contentWindow', { value: { focus: vi.fn(), print } });
            }
            return el;
        });
        const div = document.createElement('div');
        div.innerHTML = '<p>Surat</p>';
        asli(div, 'Judul');
        vi.advanceTimersByTime(60);
        expect(print).toHaveBeenCalledTimes(1);
        vi.advanceTimersByTime(1000);
        expect(document.querySelector('iframe')).toBeNull();

        const denganGambar = document.createElement('div');
        denganGambar.innerHTML = '<img src="/images/logo.jpeg">';
        asli(denganGambar, 'Judul');
        const img = document.querySelector('iframe')!.contentDocument!.querySelector('img')!;
        expect(print).toHaveBeenCalledTimes(1);
        img.onload!(new Event('load'));
        expect(print).toHaveBeenCalledTimes(2);
        vi.useRealTimers();
    });
});

describe('Komponen BK', () => {
    it('kepala, judul bagian, baris, sel siswa, ukuran', () => {
        render(
            <>
                <KepalaHalaman ikon={Phone} judul="Judul A" subjudul="Sub" kanan={<button type="button">Kanan</button>} />
                <KepalaHalaman ikon={Phone} judul="Judul B" subjudul="Sub" catatanRahasia={false} />
                <JudulBagian nomor={1} judul="Data" keterangan="Ket" />
                <JudulBagian nomor={2} judul="Tanpa" />
                <Baris label="Kosong" />
                <SelSiswaOrtu nama="Andreas Sitorus" kelas={null} namaOrtu="Rosmaida" hubungan="ibu" />
                <SelSiswaOrtu nama="Bunga" kelas="X" namaOrtu={null} hubungan={null} />
            </>,
        );
        expect(screen.getAllByText(/Data BK bersifat rahasia/)).toHaveLength(1);
        expect(screen.getByText('Ket')).toBeInTheDocument();
        expect(screen.getByText('Rosmaida (Ibu)', { exact: false })).toBeInTheDocument();
        expect(ukuranFile(2 * 1024 * 1024)).toBe('2.0 MB');
        expect(ukuranFile(10)).toBe('1 KB');
    });

    it('modal tengah/samping: tutup lewat Escape, latar, dan tombol', () => {
        const tutup = vi.fn();
        const { rerender } = render(
            <ModalBk onTutup={tutup} judul="Modal" subjudul="Sub" footer={<span>Kaki</span>} kananJudul={<span>Kanan</span>}>
                Isi
            </ModalBk>,
        );
        fireEvent.keyDown(document, { key: 'Enter' });
        fireEvent.keyDown(document, { key: 'Escape' });
        fireEvent.click(screen.getByText('Isi'));
        expect(tutup).toHaveBeenCalledTimes(1);
        fireEvent.click(screen.getByRole('dialog').parentElement!);
        fireEvent.click(screen.getByRole('button', { name: 'Tutup' }));
        expect(tutup).toHaveBeenCalledTimes(3);
        rerender(
            <ModalBk onTutup={tutup} judul="Samping" samping footer={<span>Kaki</span>}>
                Isi
            </ModalBk>,
        );
        expect(screen.getByRole('dialog')).toHaveClass('h-full');
        rerender(
            <ModalBk onTutup={tutup} judul="Polos">
                Isi
            </ModalBk>,
        );
        expect(screen.queryByText('Kaki')).not.toBeInTheDocument();
    });

    it('kotak unggah memeriksa jenis dan ukuran, termasuk seret-lepas', () => {
        const pilih = vi.fn();
        const { rerender } = render(<KotakUnggah onPilih={pilih} />);
        const besar = new File(['x'], 'besar.pdf', { type: 'application/pdf' });
        Object.defineProperty(besar, 'size', { value: 6 * 1024 * 1024 });
        const baik = new File(['%PDF'], 'baik.pdf', { type: 'application/pdf' });
        const klik = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => undefined);
        fireEvent.click(screen.getByRole('button', { name: 'Klik untuk unggah' }));
        expect(klik).toHaveBeenCalled();
        fireEvent.change(screen.getByLabelText('Pilih lampiran'), { target: { files: [new File(['a'], 'a.txt', { type: 'text/plain' }), besar, baik] } });
        expect(toast.error).toHaveBeenCalledWith('a.txt: hanya PDF, JPG, atau PNG');
        expect(toast.error).toHaveBeenCalledWith('besar.pdf: ukuran maksimal 5 MB');
        expect(pilih).toHaveBeenCalledWith([baik]);
        fireEvent.change(screen.getByLabelText('Pilih lampiran'), { target: { files: null } });
        expect(pilih).toHaveBeenCalledTimes(1);

        const kotak = screen.getByTestId('kotak-unggah');
        fireEvent.dragOver(kotak);
        expect(kotak).toHaveClass('bg-blue-50/50');
        fireEvent.dragLeave(kotak);
        fireEvent.drop(kotak, { dataTransfer: { files: [baik] } });
        expect(pilih).toHaveBeenCalledTimes(2);

        rerender(<KotakUnggah onPilih={pilih} nonaktif />);
        fireEvent.dragOver(kotak);
        expect(kotak).not.toHaveClass('bg-blue-50/50');
        fireEvent.drop(kotak, { dataTransfer: { files: [baik] } });
        expect(pilih).toHaveBeenCalledTimes(2);
    });

    it('daftar file baru dan lampiran tersimpan', () => {
        const hapus = vi.fn();
        const { container, rerender } = render(<DaftarFileBaru files={[]} onHapus={hapus} />);
        expect(container).toBeEmptyDOMElement();
        rerender(<DaftarFileBaru files={[new File(['abc'], 'a.pdf')]} onHapus={hapus} />);
        fireEvent.click(screen.getByRole('button', { name: 'Batalkan a.pdf' }));
        expect(hapus).toHaveBeenCalledWith(0);

        rerender(<DaftarLampiranTersimpan lampiran={[]} />);
        expect(container).toBeEmptyDOMElement();
        rerender(<DaftarLampiranTersimpan lampiran={[lampiran(), lampiran({ id: 'l2', nama_file: 'b.png', nama_pengunggah: null })]} />);
        expect(screen.getByRole('link', { name: 'Unduh bk-1.pdf' })).toHaveAttribute('href', '/bk/api/lampiran/l1?unduh=1');
        expect(screen.getByText(/^Rina BK ·/)).toBeInTheDocument();
    });

    it('bagian lampiran: tambah dan batalkan file, terkunci tanpa kotak unggah', () => {
        let files: File[] = [];
        const setFiles = vi.fn((fn: (l: File[]) => File[]) => {
            files = fn(files);
        });
        const { rerender } = render(<BagianLampiran lampiran={[]} fileBaru={files} setFileBaru={setFiles} terkunci={false} menyimpan={false} />);
        fireEvent.change(screen.getByLabelText('Pilih lampiran'), { target: { files: [new File(['%PDF'], 'a.pdf', { type: 'application/pdf' })] } });
        expect(files).toHaveLength(1);
        rerender(<BagianLampiran lampiran={[]} fileBaru={files} setFileBaru={setFiles} terkunci={false} menyimpan={false} />);
        fireEvent.click(screen.getByRole('button', { name: 'Batalkan a.pdf' }));
        expect(files).toHaveLength(0);
        rerender(<BagianLampiran lampiran={[]} fileBaru={[]} setFileBaru={setFiles} terkunci menyimpan={false} />);
        expect(screen.queryByTestId('kotak-unggah')).not.toBeInTheDocument();
    });
});

describe('Pilih siswa dan orang tua', () => {
    it('memilih kelas dan siswa, memuat profil', async () => {
        api.cariSiswa.mockImplementation(() => okDaftar(SISWA));
        api.profilSiswa.mockImplementationOnce(() => ok(profil())).mockImplementationOnce(() => Promise.reject(galat('Siswa tidak ditemukan')));
        const ubah = vi.fn();
        const terimaProfil = vi.fn();
        render(<PilihSiswa onUbah={ubah} onProfil={terimaProfil} />);
        expect(screen.getByRole('option', { name: 'Memuat...' })).toBeInTheDocument();
        await screen.findByRole('option', { name: 'X RPL' });
        expect(screen.getAllByRole('combobox')[1]).toBeDisabled();
        fireEvent.change(screen.getAllByRole('combobox')[0]!, { target: { value: 'XII TKJ 1' } });
        expect(ubah).toHaveBeenLastCalledWith(null);
        fireEvent.change(screen.getAllByRole('combobox')[1]!, { target: { value: 's1' } });
        expect(await screen.findByText('2 catatan BK sebelumnya')).toBeInTheDocument();
        expect(terimaProfil).toHaveBeenLastCalledWith(profil());
        expect(screen.getByText('XII TKJ 1 · NISN 001')).toBeInTheDocument();
        fireEvent.change(screen.getAllByRole('combobox')[1]!, { target: { value: 's2' } });
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Siswa tidak ditemukan'));
        expect(screen.getByText('XII TKJ 1 · NISN –')).toBeInTheDocument();
    });

    it('galat memuat daftar dan siswa tetap (mode ubah)', async () => {
        api.cariSiswa.mockImplementation(() => Promise.reject(new Error('x')));
        const { unmount } = render(<PilihSiswa onUbah={vi.fn()} onProfil={vi.fn()} />);
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat daftar siswa'));
        unmount();

        api.profilSiswa.mockImplementationOnce(() => ok(profil({ pengembalian: [{ id: 'k1', nomor_surat: null, jenis: 'permanen', tanggal_pengajuan: '2026-11-01', status: 'diajukan' }] })));
        const terima = vi.fn();
        render(<PilihSiswa onUbah={vi.fn()} onProfil={terima} siswaTetap={SISWA[3]!} abaikanSatu />);
        expect(screen.getByDisplayValue('–')).toBeDisabled();
        expect(screen.getByDisplayValue('Tanpa Kelas')).toBeDisabled();
        expect(await screen.findByText('2 catatan BK sebelumnya')).toBeInTheDocument();
        cleanup();
        api.profilSiswa.mockImplementationOnce(() => Promise.reject(new Error('x')));
        render(<PilihSiswa onUbah={vi.fn()} onProfil={terima} siswaTetap={SISWA[0]!} />);
        await act(async () => undefined);
        expect(screen.queryByText(/catatan BK sebelumnya/)).not.toBeInTheDocument();
    });

    it('permintaan yang selesai setelah dilepas diabaikan', async () => {
        let lepas!: (v: unknown) => void;
        api.cariSiswa.mockImplementation(() => new Promise<never>((r) => (lepas = r as (v: unknown) => void)));
        const { unmount } = render(<PilihSiswa onUbah={vi.fn()} onProfil={vi.fn()} />);
        unmount();
        await act(async () => lepas({ success: true, message: 'OK', data: [], paging: { halaman: 1, batas: 200, total: 0 }, ringkasan: {} }));
        let tolak!: (e: unknown) => void;
        api.cariSiswa.mockImplementation(() => new Promise((_, r) => (tolak = r)));
        const kedua = render(<PilihSiswa onUbah={vi.fn()} onProfil={vi.fn()} />);
        kedua.unmount();
        await act(async () => tolak(new Error('x')));
        let profilLepas!: (v: unknown) => void;
        api.profilSiswa.mockImplementation(() => new Promise<never>((r) => (profilLepas = r as (v: unknown) => void)));
        const terima = vi.fn();
        const ketiga = render(<PilihSiswa onUbah={vi.fn()} onProfil={terima} siswaTetap={SISWA[0]!} />);
        ketiga.unmount();
        await act(async () => profilLepas({ success: true, message: 'OK', data: profil() }));
        expect(terima).not.toHaveBeenCalled();
        expect(toast.error).not.toHaveBeenCalled();
    });

    it('isian orang tua: pilih tersimpan, ketik baru, dan simpan', async () => {
        const ubah = vi.fn();
        const { rerender } = render(<IsianOrangTua daftar={ORTU} nilai={ORTU_KOSONG} onUbah={ubah} nonaktif={false} labelNama="Nama Ortu" />);
        fireEvent.change(screen.getByLabelText('Orang Tua Tersimpan'), { target: { value: 'o2' } });
        expect(ubah).toHaveBeenLastCalledWith({ id: 'o2', nama: 'Hotman', hubungan: 'ayah', no_hp: '' });
        fireEvent.change(screen.getByLabelText('Orang Tua Tersimpan'), { target: { value: '' } });
        expect(ubah).toHaveBeenLastCalledWith(ORTU_KOSONG);
        rerender(<IsianOrangTua daftar={ORTU} nilai={dariOrangTua(ORTU[0])} onUbah={ubah} nonaktif={false} labelNama="Nama Ortu" />);
        fireEvent.change(screen.getByLabelText('No. HP Orang Tua'), { target: { value: '0813' } });
        expect(ubah).toHaveBeenLastCalledWith({ id: 'o1', nama: 'Rosmaida', hubungan: 'ibu', no_hp: '0813' });
        fireEvent.change(screen.getByLabelText('Nama Ortu'), { target: { value: 'Rosma' } });
        expect(ubah).toHaveBeenLastCalledWith({ id: '', nama: 'Rosma', hubungan: 'ibu', no_hp: '0812' });
        fireEvent.change(screen.getByLabelText(/Hubungan dengan Siswa/), { target: { value: 'wali' } });
        expect(ubah).toHaveBeenLastCalledWith({ id: '', nama: 'Rosmaida', hubungan: 'wali', no_hp: '0812' });
        rerender(<IsianOrangTua daftar={[]} nilai={ORTU_KOSONG} onUbah={ubah} nonaktif labelNama="Nama Ortu" tampilHp={false} />);
        expect(screen.queryByLabelText('Orang Tua Tersimpan')).not.toBeInTheDocument();
        expect(screen.queryByLabelText('No. HP Orang Tua')).not.toBeInTheDocument();

        expect(await simpanIsianOrtu('s1', ORTU_KOSONG, true)).toBeNull();
        api.simpanOrangTua.mockImplementation(() => ok(ORTU[0]!));
        expect(await simpanIsianOrtu('s1', { id: '', nama: ' Rosmaida ', hubungan: 'ibu', no_hp: ' ' }, true)).toBe('o1');
        expect(api.simpanOrangTua).toHaveBeenLastCalledWith('s1', { nama: 'Rosmaida', hubungan: 'ibu', no_hp: null });
        await simpanIsianOrtu('s1', { id: '', nama: 'Rosmaida', hubungan: 'ibu', no_hp: '08' }, false);
        expect(api.simpanOrangTua).toHaveBeenLastCalledWith('s1', { nama: 'Rosmaida', hubungan: 'ibu' });
    });
});

describe('Surat BK', () => {
    const isi = (data: Partial<IsiSurat> = {}): IsiSurat => ({ ...dataSurat(), nomor_surat: 'N/1', tanggal_surat: '2026-11-18', ...data });

    it('template surat panggilan dengan alasan tercetak', () => {
        const { rerender } = render(<TemplateSurat data={isi()} />);
        const kertas = screen.getByTestId('kertas-surat');
        expect(kertas).toHaveTextContent('Ibu Rosmaida');
        expect(kertas).toHaveTextContent('Alasan: Sering bolos');
        expect(kertas).toHaveTextContent('09.00 WIB s.d. selesai');
        expect(kertas).toHaveTextContent('Ruang BK SMK Negeri 1 Sigumpar');
        rerender(
            <TemplateSurat
                data={isi({
                    nomor_surat: null,
                    orang_tua: { ...ORTU[1]! },
                    siswa: SISWA[3]!,
                    catatan: pemanggilan({ jam: null, tempat: null, alasan: '' }),
                    kepala_sekolah: null,
                    penandatangan: { nama: null, nip: null, jabatan: 'Guru BK' },
                })}
            />,
        );
        expect(kertas).toHaveTextContent('Bapak Hotman');
        expect(kertas).toHaveTextContent('Pukul: –');
        expect(kertas).toHaveTextContent('[Nama Kepala Sekolah]');
        expect(kertas).toHaveTextContent('[Nama Guru BK]');
        expect(kertas).toHaveTextContent('Alasan: –');
        expect(kertas).toHaveTextContent('NIP. ......');
        rerender(<TemplateSurat data={isi({ siswa: SISWA[1]! })} />);
        expect(kertas).toHaveTextContent('NISN –');
        rerender(<TemplateSurat data={isi({ orang_tua: { ...ORTU[0]!, hubungan: 'wali' } })} />);
        expect(kertas).toHaveTextContent('Bapak/Ibu Rosmaida');
        rerender(<TemplateSurat data={isi({ orang_tua: null })} />);
        expect(kertas).toHaveTextContent('Kepada Yth.Bapak/Ibu');
        rerender(<TemplateSurat data={isi({ jenis_surat: 'pendampingan_ortu' })} />);
        expect(kertas).toHaveTextContent('Template untuk jenis surat ini belum tersedia.');
    });

    it('template surat pengembalian sementara dan permanen', () => {
        const c = pengembalian({ status: 'disetujui', nama_pemutus: 'Pemutus' });
        const { rerender } = render(<TemplateSurat data={isi({ jenis_surat: 'pengembalian_siswa', catatan: c })} />);
        const kertas = screen.getByTestId('kertas-surat');
        expect(kertas).toHaveTextContent('secara sementara terhitung mulai tanggal 1 Desember 2026 sampai dengan 14 Desember 2026.');
        expect(kertas).toHaveTextContent('Dasar pertimbangan:Riwayat');
        expect(kertas).toHaveTextContent('Rosmaida (Ibu)');
        rerender(
            <TemplateSurat
                data={isi({
                    jenis_surat: 'pengembalian_siswa',
                    orang_tua: null,
                    siswa: SISWA[1]!,
                    kepala_sekolah: null,
                    catatan: { ...c, jenis: 'permanen', tanggal_mulai: null, tanggal_sampai: null, alasan: '', dasar_pertimbangan: null },
                })}
            />,
        );
        expect(kertas).toHaveTextContent('secara permanen.');
        expect(kertas).toHaveTextContent('Orang Tua/Wali dari Bunga');
        expect(kertas).toHaveTextContent('Pemutus');
        expect(kertas).not.toHaveTextContent('Dasar pertimbangan');
        expect(kertas).toHaveTextContent('Alasan pengembalian:–');
    });

    it('modal surat: pratinjau, terbitkan, cetak, dan unduh', async () => {
        const terbit = vi.fn();
        api.pratinjauSurat.mockImplementation(() => ok(dataSurat({ peringatan_penandatangan: ['NIP Guru BK belum ada.'] })));
        api.terbitkanSurat
            .mockImplementationOnce(() => ok({ id: 'a1', baru: true }))
            .mockImplementationOnce(() => ok({ id: 'a1', baru: false }))
            .mockImplementationOnce(() => Promise.reject(galat('Nomor surat sudah dipakai')));
        const toastBiasa = vi.spyOn(toast, 'custom');
        render(<ModalSurat induk={{ pemanggilan_id: 'p1' }} onTutup={vi.fn()} onTerbit={terbit} />);
        expect(screen.getByText('Menyiapkan pratinjau surat...')).toBeInTheDocument();
        expect(await screen.findByRole('dialog', { name: 'Pratinjau Surat Panggilan Orang Tua' })).toBeInTheDocument();
        expect(screen.getByText(/Andreas Sitorus · XII TKJ 1 · Panggilan Jumat, 20 November 2026/)).toBeInTheDocument();
        expect(screen.getByText('NIP Guru BK belum ada.')).toBeInTheDocument();
        expect(screen.getByText('Jumat, 20 November 2026 · 09.00 WIB')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: /Cetak Surat/ }));
        await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Surat diterbitkan dan tersimpan di arsip'));
        expect(terbit).toHaveBeenCalledTimes(1);
        expect(api.terbitkanSurat).toHaveBeenLastCalledWith({ pemanggilan_id: 'p1', tanggal_surat: '2026-11-18', nomor_surat: '421/BK/1' });
        expect(cetakElemen).toHaveBeenLastCalledWith(screen.getByTestId('kertas-surat'), 'Pratinjau Surat Panggilan Orang Tua');

        fireEvent.click(screen.getByRole('button', { name: /Unduh PDF/ }));
        await waitFor(() => expect(cetakElemen).toHaveBeenCalledTimes(2));
        expect(terbit).toHaveBeenCalledTimes(1);
        expect(toastBiasa).toBeDefined();
        fireEvent.click(screen.getByRole('button', { name: /Cetak Surat/ }));
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Nomor surat sudah dipakai'));
    });

    it('modal surat tanpa nomor, tanpa kepala sekolah, dan surat pengembalian', async () => {
        const tutup = vi.fn();
        api.pratinjauSurat.mockImplementationOnce(() =>
            ok(
                dataSurat({
                    jenis_surat: 'pengembalian_siswa',
                    siswa: SISWA[3]!,
                    catatan: { ...pengembalian({ nomor_surat: null, nama_pemutus: 'Pemutus' }), tanggal_surat: undefined } as never,
                    kepala_sekolah: null,
                    orang_tua: null,
                    penandatangan: { nama: 'Rina', nip: null, jabatan: 'Guru BK' },
                }),
            ),
        );
        render(<ModalSurat induk={{ pengembalian_id: 'k1' }} onTutup={tutup} />);
        expect(await screen.findByRole('dialog', { name: 'Pratinjau Surat Pengembalian Siswa' })).toHaveTextContent('Diajukan 25 November 2026');
        expect(screen.getByText('– (belum diisi)')).toBeInTheDocument();
        expect(screen.getByText(/Isi Nomor Surat di form/)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Cetak Surat/ })).toBeDisabled();
        expect(screen.getByText('Sementara')).toBeInTheDocument();
        expect(screen.getByText('1 Desember 2026 – 14 Desember 2026')).toBeInTheDocument();
        expect(screen.getByText('Pemutus', { selector: 'div.font-semibold' })).toBeInTheDocument();
        expect(screen.getByText('NIP. –')).toBeInTheDocument();
        cleanup();

        api.pratinjauSurat.mockImplementationOnce(() =>
            ok(
                dataSurat({
                    jenis_surat: 'pendampingan_ortu',
                    catatan: { status: 'selesai', tanggal_surat: undefined, tanggal_pengajuan: undefined } as never,
                    kepala_sekolah: { nama: null, nip: null, jabatan: 'Kepala Sekolah' },
                }),
            ),
        );
        render(<ModalSurat induk={{ pendampingan_id: 'd1' }} onTutup={tutup} />);
        expect(await screen.findByRole('dialog', { name: 'Pratinjau Surat' })).toBeInTheDocument();
        expect(screen.getByText('Belum ditentukan')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: /Cetak Surat/ }));
        api.terbitkanSurat.mockImplementationOnce(() => ok({ id: 'a', baru: true }));
        cleanup();

        api.pratinjauSurat.mockImplementationOnce(() =>
            ok(dataSurat({ jenis_surat: 'pendampingan_ortu', catatan: { status: 'x', nomor_surat: 'D-1' } as never })),
        );
        api.terbitkanSurat.mockImplementationOnce(() => ok({ id: 'a', baru: true }));
        render(<ModalSurat induk={{ pendampingan_id: 'd1' }} onTutup={tutup} />);
        fireEvent.click(await screen.findByRole('button', { name: /Cetak Surat/ }));
        await waitFor(() => expect(cetakElemen).toHaveBeenLastCalledWith(expect.anything(), 'Surat BK'));
        cleanup();

        api.pratinjauSurat.mockImplementationOnce(() => ok(dataSurat({ catatan: pemanggilan({ jam: null }) })));
        render(<ModalSurat induk={{ pemanggilan_id: 'p1' }} onTutup={tutup} />);
        expect(await screen.findByText('Jumat, 20 November 2026')).toBeInTheDocument();
        cleanup();
        api.pratinjauSurat.mockImplementationOnce(() =>
            ok(dataSurat({ jenis_surat: 'pengembalian_siswa', catatan: pengembalian({ jenis: 'permanen', tanggal_sampai: null }) })),
        );
        render(<ModalSurat induk={{ pengembalian_id: 'k1' }} onTutup={tutup} />);
        expect(await screen.findByText('1 Desember 2026')).toBeInTheDocument();
        expect(screen.getByText('Permanen')).toBeInTheDocument();
        cleanup();

        api.pratinjauSurat.mockImplementationOnce(() => Promise.reject(galat('Surat BK hanya dapat dibuat oleh Guru BK')));
        render(<ModalSurat induk={{ pemanggilan_id: 'p1' }} onTutup={tutup} />);
        await waitFor(() => expect(tutup).toHaveBeenCalled());
        expect(toast.error).toHaveBeenCalledWith('Surat BK hanya dapat dibuat oleh Guru BK');

        let lepas!: (v: unknown) => void;
        let tolak!: (e: unknown) => void;
        api.pratinjauSurat.mockImplementationOnce(() => new Promise<never>((r) => (lepas = r as (v: unknown) => void))).mockImplementationOnce(() => new Promise((_, r) => (tolak = r)));
        render(<ModalSurat induk={{ pemanggilan_id: 'p1' }} onTutup={tutup} />).unmount();
        render(<ModalSurat induk={{ pemanggilan_id: 'p1' }} onTutup={tutup} />).unmount();
        await act(async () => {
            lepas({ success: true, message: 'OK', data: dataSurat() });
            tolak(new Error('x'));
        });
        expect(tutup).toHaveBeenCalledTimes(1);
    });
});

describe('Pengembalian (dipakai Guru BK dan Kepala Sekolah)', () => {
    const daftar = [
        pengembalian(),
        pengembalian({ id: 'k2', status: 'disetujui', tanggal_pengajuan: '2020-01-01', nama_siswa: 'Bunga', nama_kelas: 'X RPL', alasan: 'Lama' }),
        pengembalian({ id: 'k3', status: 'selesai', nama_siswa: 'Citra', nama_kelas: null, nomor_surat: null, nama_orang_tua: null }),
        pengembalian({ id: 'k4', status: 'ditolak', nama_siswa: 'Dedi' }),
        ...Array.from({ length: 4 }, (_, i) => pengembalian({ id: `z${i}`, status: 'ditolak', nama_siswa: `Zul ${i}`, tanggal_pengajuan: '2026-01-01' })),
    ];

    it('daftar mode Guru BK: kartu, filter, aksi', async () => {
        api.daftarPengembalian.mockImplementation(() => okDaftar(daftar, { diajukan: 1, disetujui: 1, ditolak: 5, selesai: 1 }));
        const fn = { onLihat: vi.fn(), onCetak: vi.fn(), onUbah: vi.fn(), onRiwayat: vi.fn() };
        render(<DaftarPengembalian mode="bk" {...fn} />);
        expect(screen.getByText('Memuat data pengembalian...')).toBeInTheDocument();
        await screen.findByText('Andreas Sitorus');
        fireEvent.change(screen.getByLabelText('Dari tanggal'), { target: { value: '' } });
        expect(within(screen.getByRole('button', { name: /Semua/ })).getByText('8')).toBeInTheDocument();

        const baris = screen.getByText('Andreas Sitorus').closest('tr')!;
        fireEvent.click(within(baris).getByRole('button', { name: 'Lihat detail' }));
        fireEvent.click(within(baris).getByRole('button', { name: 'Riwayat aktivitas' }));
        fireEvent.click(within(baris).getByRole('button', { name: 'Ubah' }));
        expect(fn.onLihat).toHaveBeenCalledWith('k1');
        expect(fn.onRiwayat).toHaveBeenCalledWith('k1');
        expect(fn.onUbah).toHaveBeenCalledWith('k1');
        fireEvent.click(within(screen.getByText('Citra').closest('tr')!).getByRole('button', { name: 'Cetak surat' }));
        expect(fn.onCetak).toHaveBeenCalledWith('k3');

        fireEvent.click(screen.getByRole('button', { name: /Urutkan/ }));
        expect(screen.getByText('Terlama')).toBeInTheDocument();
        expect(screen.getByText('8 data')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Sampai tanggal'), { target: { value: '2025-01-01' } });
        expect(screen.getByText('2 data')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Sampai tanggal'), { target: { value: '' } });
        fireEvent.click(screen.getByRole('button', { name: /Disetujui/ }));
        expect(screen.getByText('1 data')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Status'), { target: { value: '' } });
        fireEvent.change(screen.getByRole('combobox', { name: 'Kelas' }), { target: { value: 'X RPL' } });
        expect(screen.getByText('1 data')).toBeInTheDocument();
        fireEvent.change(screen.getByRole('combobox', { name: 'Kelas' }), { target: { value: '' } });
        fireEvent.change(screen.getByPlaceholderText(/Cari nama siswa/), { target: { value: 'tidak ada' } });
        expect(screen.getByText('Tidak ada pengajuan yang cocok dengan filter')).toBeInTheDocument();
    });

    it('daftar mode Kepala Sekolah, kosong, dan galat', async () => {
        api.daftarPengembalian.mockImplementationOnce(() => okDaftar(daftar, {}));
        const tinjau = vi.fn();
        render(<DaftarPengembalian mode="kepsek" onLihat={vi.fn()} onRiwayat={vi.fn()} onTinjau={tinjau} />);
        await screen.findByText('Pengajuan dari Guru BK');
        expect(screen.getAllByText('Menunggu Persetujuan').length).toBeGreaterThan(0);
        fireEvent.click(await screen.findByRole('button', { name: 'Tinjau' }));
        expect(tinjau).toHaveBeenCalledWith('k1');
        fireEvent.click(screen.getByRole('button', { name: /Semua/ }));
        expect(screen.queryByRole('button', { name: 'Cetak surat' })).not.toBeInTheDocument();
        cleanup();

        api.daftarPengembalian.mockImplementationOnce(() => okDaftar([]));
        render(<DaftarPengembalian mode="bk" onLihat={vi.fn()} onRiwayat={vi.fn()} />);
        expect(await screen.findByText('Belum ada pengajuan pengembalian')).toBeInTheDocument();
        cleanup();
        api.daftarPengembalian.mockImplementationOnce(() => Promise.reject(new Error('x')));
        render(<DaftarPengembalian mode="bk" onLihat={vi.fn()} onRiwayat={vi.fn()} />);
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat data pengembalian'));
        cleanup();
        let lepas!: (v: unknown) => void;
        let tolak!: (e: unknown) => void;
        api.daftarPengembalian.mockImplementationOnce(() => new Promise<never>((r) => (lepas = r as (v: unknown) => void))).mockImplementationOnce(() => new Promise((_, r) => (tolak = r)));
        const { rerender, unmount } = render(<DaftarPengembalian mode="bk" versi={1} onLihat={vi.fn()} onRiwayat={vi.fn()} />);
        rerender(<DaftarPengembalian mode="bk" versi={2} onLihat={vi.fn()} onRiwayat={vi.fn()} />);
        unmount();
        await act(async () => {
            lepas({ data: [], ringkasan: {} });
            tolak(new Error('x'));
        });
        expect(toast.error).toHaveBeenCalledTimes(1);
    });

    it('detail: diajukan, disetujui (tandai selesai), ditolak, dan mode Kepala Sekolah', async () => {
        const fn = { onTutup: vi.fn(), onCetak: vi.fn(), onUbah: vi.fn(), onBerubah: vi.fn() };
        api.detailPengembalian.mockImplementationOnce(() => ok(pengembalian()));
        api.daftarLampiran.mockImplementation(() => ok([lampiran({ pengembalian_id: 'k1', pemanggilan_id: null })]));
        api.profilSiswa.mockImplementation(() => ok(profil()));
        api.daftarSurat.mockImplementation(() => ok([]));
        const { unmount } = render(<DetailPengembalian id="k1" {...fn} />);
        expect(await screen.findByText('Menunggu persetujuan Kepala Sekolah.')).toBeInTheDocument();
        expect(screen.getByText('0812')).toBeInTheDocument();
        expect(screen.getByText('Dapat dicetak setelah disetujui')).toBeInTheDocument();
        expect(screen.getByText('Lampiran (1)')).toBeInTheDocument();
        expect(screen.getByText('01 Des – 14 Des 2026 (14 hari)')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: /Ubah/ }));
        expect(fn.onUbah).toHaveBeenCalledWith('k1');
        unmount();

        const disetujui = pengembalian({ status: 'disetujui', diputuskan_oleh: 'u', nama_pemutus: 'Arie', tanggal_keputusan: '2026-11-26 03:00', catatan_keputusan: 'Lanjutkan', orang_tua_id: 'oX', jenis: 'permanen', tanggal_sampai: null });
        api.detailPengembalian.mockImplementation(() => ok(disetujui));
        api.daftarSurat.mockImplementation(() => ok([{ id: 'a1', nomor_surat: 'N-1', diterbitkan_pada: '2026-11-27 01:00' }]));
        const kedua = render(<DetailPengembalian id="k1" {...fn} />);
        expect(await screen.findByText('Disetujui Kepala Sekolah')).toBeInTheDocument();
        expect(screen.getByText('Catatan: “Lanjutkan”')).toBeInTheDocument();
        expect(screen.getByText('N-1')).toBeInTheDocument();
        expect(screen.getByText('No. HP Orang Tua').nextSibling).toHaveTextContent('–');
        fireEvent.click(screen.getByRole('button', { name: /Cetak Surat/ }));
        expect(fn.onCetak).toHaveBeenCalledWith('k1');

        const konfirmasi = vi.spyOn(window, 'confirm').mockReturnValueOnce(false);
        fireEvent.click(screen.getByRole('button', { name: 'Tandai Selesai' }));
        expect(api.selesaikanPengembalian).not.toHaveBeenCalled();
        konfirmasi.mockReturnValue(true);
        api.selesaikanPengembalian.mockImplementationOnce(() => Promise.reject(galat('Hanya pengembalian yang disetujui')));
        fireEvent.click(screen.getByRole('button', { name: 'Tandai Selesai' }));
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Hanya pengembalian yang disetujui'));
        api.selesaikanPengembalian.mockImplementationOnce(() => ok(disetujui));
        fireEvent.click(screen.getByRole('button', { name: 'Tandai Selesai' }));
        await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Pengembalian ditandai selesai'));
        expect(fn.onBerubah).toHaveBeenCalled();
        kedua.unmount();

        api.detailPengembalian.mockImplementation(() =>
            ok(pengembalian({ status: 'ditolak', diputuskan_oleh: 'u', nama_pemutus: null, nama_orang_tua: null, nama_kelas: null, nisn: null, nama_pengaju: null })),
        );
        api.daftarLampiran.mockImplementation(() => Promise.reject(new Error('x')));
        api.profilSiswa.mockImplementation(() => Promise.reject(new Error('x')));
        api.daftarSurat.mockImplementation(() => Promise.reject(new Error('x')));
        const ketiga = render(<DetailPengembalian id="k1" onTutup={vi.fn()} />);
        expect(await screen.findByText('Ditolak Kepala Sekolah')).toBeInTheDocument();
        expect(screen.getByText('Belum ada lampiran')).toBeInTheDocument();
        ketiga.unmount();

        api.detailPengembalian.mockImplementation(() => ok(pengembalian({ status: 'selesai' })));
        render(<DetailPengembalian id="k1" mode="kepsek" onTutup={vi.fn()} />);
        await screen.findByText('Data Siswa');
        expect(screen.queryByText('Surat Pengembalian')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /Cetak Surat/ })).not.toBeInTheDocument();
        expect(api.daftarSurat).toHaveBeenCalledTimes(4);
    });

    it('detail: surat belum dicetak, galat memuat, dan dilepas sebelum selesai', async () => {
        api.detailPengembalian.mockImplementationOnce(() => ok(pengembalian({ status: 'selesai' })));
        api.daftarLampiran.mockImplementation(() => ok([]));
        api.profilSiswa.mockImplementation(() => ok(profil()));
        api.daftarSurat.mockImplementation(() => ok([]));
        render(<DetailPengembalian id="k1" onTutup={vi.fn()} />);
        expect(await screen.findByText('Belum dicetak')).toBeInTheDocument();
        cleanup();

        const tutup = vi.fn();
        api.detailPengembalian.mockImplementationOnce(() => Promise.reject(galat('Pengembalian tidak ditemukan')));
        render(<DetailPengembalian id="k1" onTutup={tutup} />);
        await waitFor(() => expect(tutup).toHaveBeenCalled());
        expect(toast.error).toHaveBeenCalledWith('Pengembalian tidak ditemukan');

        let lepas!: (v: unknown) => void;
        let tolak!: (e: unknown) => void;
        api.detailPengembalian.mockImplementationOnce(() => new Promise<never>((r) => (lepas = r as (v: unknown) => void))).mockImplementationOnce(() => new Promise((_, r) => (tolak = r)));
        render(<DetailPengembalian id="k1" onTutup={tutup} />).unmount();
        render(<DetailPengembalian id="k1" onTutup={tutup} />).unmount();
        await act(async () => {
            lepas({ data: pengembalian() });
            tolak(new Error('x'));
        });
        expect(tutup).toHaveBeenCalledTimes(1);
    });

    it('riwayat aktivitas dari audit log', async () => {
        api.detailPengembalian.mockImplementation(() => ok(pengembalian()));
        api.riwayatPengembalian.mockImplementationOnce(() =>
            ok([
                aktivitas('ajukan_pengembalian', { jenis: 'sementara', tanggal_mulai: '2026-12-01', tanggal_sampai: '2026-12-14' }),
                aktivitas('ubah_pengembalian', { alasan: 'X', tanggal_mulai: '2026-12-02', nomor_surat: 'B', lain: null }, { tanggal_mulai: '2026-12-01', nomor_surat: null }),
                aktivitas('unggah_lampiran_bk', { file_path: 'bk/bk-1.pdf', ukuran: 2048 }),
                aktivitas('pengembalian_disetujui', { catatan_keputusan: 'Ok' }),
                aktivitas('pengembalian_ditolak', {}),
                aktivitas('terbitkan_surat_bk', { nomor_surat: 'N-1' }),
                aktivitas('pengembalian_selesai'),
                { ...aktivitas('aksi_lain'), nama_pelaku: null },
            ]),
        );
        const tutup = vi.fn();
        render(<RiwayatAktivitas id="k1" onTutup={tutup} />);
        expect(await screen.findByText('Pengajuan dibuat')).toBeInTheDocument();
        expect(screen.getByText('Pengembalian sementara 01 Des – 14 Des 2026.')).toBeInTheDocument();
        expect(screen.getByText('Alasan diperbarui; Tanggal mulai: 01 Des 2026 → 02 Des 2026; Nomor surat: – → B; lain: – → –')).toBeInTheDocument();
        expect(screen.getByText('bk-1.pdf (2 KB)')).toBeInTheDocument();
        expect(screen.getByText('Catatan: “Ok”')).toBeInTheDocument();
        expect(screen.getByText('Catatan: “–”')).toBeInTheDocument();
        expect(screen.getByText('Nomor N-1, disimpan ke arsip (tidak dapat diubah).')).toBeInTheDocument();
        expect(screen.getByText('aksi_lain')).toBeInTheDocument();
        fireEvent.click(screen.getAllByRole('button', { name: 'Tutup' })[1]!);
        expect(tutup).toHaveBeenCalled();
        cleanup();

        expect(uraikanAktivitas(aktivitas('pengembalian_disetujui')).isi).toBe('Tanpa catatan.');
        expect(uraikanAktivitas(aktivitas('unggah_lampiran_bk', {})).isi).toBe('');
        expect(uraikanAktivitas(aktivitas('ajukan_pengembalian')).isi).toBe('Pengembalian —.');
        expect(uraikanAktivitas(aktivitas('terbitkan_surat_bk', {})).isi).toContain('Nomor –');

        api.riwayatPengembalian.mockImplementationOnce(() => ok([]));
        render(<RiwayatAktivitas id="k1" onTutup={tutup} />);
        expect(await screen.findByText('Belum ada aktivitas tercatat.')).toBeInTheDocument();
        cleanup();
        api.riwayatPengembalian.mockImplementationOnce(() => Promise.reject(new Error('x')));
        render(<RiwayatAktivitas id="k1" onTutup={tutup} />);
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Gagal memuat riwayat aktivitas'));
        let lepas!: (v: unknown) => void;
        let tolak!: (e: unknown) => void;
        api.riwayatPengembalian.mockImplementationOnce(() => new Promise<never>((r) => (lepas = r as (v: unknown) => void))).mockImplementationOnce(() => new Promise((_, r) => (tolak = r)));
        render(<RiwayatAktivitas id="k1" onTutup={tutup} />).unmount();
        render(<RiwayatAktivitas id="k1" onTutup={tutup} />).unmount();
        await act(async () => {
            lepas({ data: [] });
            tolak(new Error('x'));
        });
        expect(tutup).toHaveBeenCalledTimes(2);
    });
});
