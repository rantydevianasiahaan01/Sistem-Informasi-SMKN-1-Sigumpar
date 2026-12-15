import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { readExcelFile } from '@/features/bersama/importExcel';
import usePagination from '@/hooks/usePagination';
import { galat } from '@/test/tu-data';

import { tuApi } from './api';
import { GagalBaris, imporExcel } from './impor';
import { cocok, formatTanggal, MenuBaris, PaginasiTu } from './Komponen';

vi.mock('@/features/bersama/importExcel', async (asli) => ({
    ...(await asli<typeof import('@/features/bersama/importExcel')>()),
    readExcelFile: vi.fn(),
}));

const bacaExcel = vi.mocked(readExcelFile);

beforeEach(() => {
    vi.spyOn(toast, 'error').mockImplementation(() => '');
    vi.spyOn(toast, 'success').mockImplementation(() => '');
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    bacaExcel.mockReset();
});

describe('API data master TU', () => {
    it('memanggil endpoint /academic/api yang benar', async () => {
        const get = vi.spyOn(axios, 'get').mockResolvedValue({ data: { data: [] } });
        const post = vi.spyOn(axios, 'post').mockResolvedValue({ data: { data: {} } });
        const put = vi.spyOn(axios, 'put').mockResolvedValue({ data: { data: {} } });
        const del = vi.spyOn(axios, 'delete').mockResolvedValue({ data: { data: null } });
        const ta = { label: 'a', tanggal_mulai: null, tanggal_selesai: null, is_active: false };
        const kelas = { nama_kelas: 'a', tingkat: 'X', wali_kelas_id: null };
        const siswa = { nisn: '1', nama_lengkap: 'a', kelas_id: null };
        const mapel = { nama_mapel: 'a', kelas_id: null, guru_id: null };
        const guru = { nip: null, nama_lengkap: 'a', email: null, no_telepon: null };

        await tuApi.daftarTahunAjaran();
        await tuApi.buatTahunAjaran(ta);
        await tuApi.ubahTahunAjaran('t1', ta);
        await tuApi.aktifkanTahunAjaran('t1');
        await tuApi.hapusTahunAjaran('t1');
        await tuApi.daftarKelas();
        await tuApi.daftarKelas('t0');
        await tuApi.opsiGuru('wali-kelas');
        await tuApi.buatKelas(kelas);
        await tuApi.ubahKelas('k1', kelas);
        await tuApi.hapusKelas('k1');
        await tuApi.daftarSiswa('t0');
        await tuApi.buatSiswa(siswa);
        await tuApi.ubahSiswa('s1', siswa);
        await tuApi.pindahKelas('s1', { tahun_ajaran_id: 't0', kelas_id: 'k1' });
        await tuApi.hapusSiswa('s1');
        await tuApi.daftarMapel();
        await tuApi.buatMapel(mapel);
        await tuApi.ubahMapel('p-1', mapel);
        await tuApi.hapusMapel('p-1');
        await tuApi.daftarGuru();
        await tuApi.daftarPeran();
        await tuApi.buatGuru(guru);
        await tuApi.ubahGuru('g1', guru);
        await tuApi.hapusGuru('g1');

        expect(get).toHaveBeenCalledWith('/academic/api/kelas', { params: {} });
        expect(get).toHaveBeenCalledWith('/academic/api/siswa', { params: { tahun_ajaran_id: 't0' } });
        expect(get).toHaveBeenCalledWith('/academic/api/guru/opsi', { params: { peran: 'wali-kelas' } });
        expect(put).toHaveBeenCalledWith('/academic/api/tahun-ajaran/t1/aktifkan');
        expect(post).toHaveBeenCalledWith('/academic/api/siswa/s1/pindah-kelas', { tahun_ajaran_id: 't0', kelas_id: 'k1' });
        expect(del).toHaveBeenCalledWith('/academic/api/mapel/p-1');
        expect(get).toHaveBeenCalledTimes(8);
        expect(post).toHaveBeenCalledTimes(6);
        expect(put).toHaveBeenCalledTimes(6);
        expect(del).toHaveBeenCalledTimes(5);
    });
});

describe('Import Excel TU', () => {
    const file = new File(['x'], 'a.xlsx');

    it('melaporkan file yang tidak terbaca atau kosong', async () => {
        bacaExcel.mockRejectedValueOnce(new Error('rusak'));
        expect(await imporExcel(file, 'kelas', vi.fn())).toBe(0);
        expect(toast.error).toHaveBeenCalledWith('Gagal membaca file Excel');

        bacaExcel.mockResolvedValueOnce([]);
        expect(await imporExcel(file, 'kelas', vi.fn())).toBe(0);
        expect(toast.error).toHaveBeenCalledWith('File Excel kosong atau tidak berisi data');
    });

    it('memproses baris demi baris dan merangkum yang gagal', async () => {
        bacaExcel.mockResolvedValueOnce([{ a: 1 }, { a: 2 }, { a: 3 }]);
        const proses = vi
            .fn()
            .mockResolvedValueOnce(undefined)
            .mockRejectedValueOnce(new GagalBaris('Nama wajib diisi'))
            .mockRejectedValueOnce(galat('Kelas sudah ada'));

        expect(await imporExcel(file, 'kelas', proses)).toBe(1);
        expect(toast.success).toHaveBeenCalledWith('Import selesai: 1 kelas ditambahkan, 2 gagal');
        expect(toast.error).toHaveBeenCalledWith('Baris 3: Nama wajib diisi · Baris 4: Kelas sudah ada', { duration: 6000 });
    });
});

function Halaman({ jumlah }: { jumlah: number }) {
    const pg = usePagination(Array.from({ length: jumlah }, (_, i) => i));
    return (
        <>
            <p>baris {pg.items.join(',')}</p>
            <PaginasiTu pagination={pg} label="data" />
        </>
    );
}

describe('Komponen bersama TU', () => {
    it('format tanggal dan pencarian', () => {
        expect(formatTanggal(null)).toBe('-');
        expect(formatTanggal('bukan-tanggal')).toBe('bukan-tanggal');
        expect(formatTanggal('2026-07-13')).toMatch(/13/);
        expect(cocok('', null)).toBe(true);
        expect(cocok('tkj', null, 'X TKJ 1')).toBe(true);
        expect(cocok('rpl', undefined, 'X TKJ 1')).toBe(false);
    });

    it('paginasi berpindah halaman dan tidak tampil tanpa data', () => {
        const { unmount } = render(<Halaman jumlah={12} />);
        expect(screen.getByText(/Hal 1 \/ 2/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: /Selanjutnya/ }));
        expect(screen.getByText('baris 10,11')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: /Sebelumnya/ }));
        expect(screen.getByText(/Hal 1 \/ 2/)).toBeInTheDocument();
        unmount();

        render(<Halaman jumlah={0} />);
        expect(screen.queryByText(/Menampilkan/)).not.toBeInTheDocument();
    });

    it('menu ⋮ terbuka, tertutup, dan menjalankan item', () => {
        const edit = vi.fn();
        render(
            <MenuBaris
                label="X TKJ 1"
                items={[
                    { label: 'Edit', warna: 'biru', onKlik: edit },
                    { label: 'Aktifkan', warna: 'hijau', onKlik: vi.fn(), disabled: true },
                ]}
            />,
        );
        const tombol = screen.getByRole('button', { name: 'Aksi X TKJ 1' });

        fireEvent.click(tombol);
        expect(screen.getByRole('menuitem', { name: 'Aktifkan' })).toBeDisabled();
        fireEvent.mouseDown(screen.getByRole('menu'));
        expect(screen.getByRole('menu')).toBeInTheDocument();
        fireEvent.click(tombol);
        expect(screen.queryByRole('menu')).not.toBeInTheDocument();

        fireEvent.click(tombol);
        fireEvent.mouseDown(document.body);
        expect(screen.queryByRole('menu')).not.toBeInTheDocument();

        fireEvent.click(tombol);
        act(() => {
            window.dispatchEvent(new Event('scroll'));
        });
        expect(screen.queryByRole('menu')).not.toBeInTheDocument();

        fireEvent.click(tombol);
        fireEvent.click(screen.getByRole('menuitem', { name: 'Edit' }));
        expect(edit).toHaveBeenCalled();
        expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    });
});
