import { router } from '@inertiajs/react';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import TahunAjaranIndex, { type TahunAjaranItem } from '@/pages/Academic/TahunAjaran/Index';
import { renderWithInertia } from '@/test/render-with-inertia';

const DATA_TA: TahunAjaranItem[] = [
    {
        id: 'ta-1',
        label: '2026/2027',
        tanggal_mulai: '2026-07-13',
        tanggal_selesai: '2027-06-30',
        is_active: true,
    },
    {
        id: 'ta-2',
        label: '2025/2026',
        tanggal_mulai: null,
        tanggal_selesai: null,
        is_active: false,
    },
];

describe('Halaman Tahun Ajaran', () => {
    beforeEach(() => {
        vi.spyOn(router, 'post').mockImplementation((_url, _data, options) => {
            (options as { onSuccess?: () => void } | undefined)?.onSuccess?.();
        });
        vi.spyOn(router, 'put').mockImplementation((_url, _data, options) => {
            (options as { onSuccess?: () => void } | undefined)?.onSuccess?.();
        });
        vi.spyOn(router, 'delete').mockImplementation((_url, options) => {
            (options as { onSuccess?: () => void } | undefined)?.onSuccess?.();
        });
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it('menampilkan daftar, pencarian, tambah, ubah, aktifkan, dan hapus tahun ajaran', () => {
        renderWithInertia(<TahunAjaranIndex tahunAjaran={DATA_TA} />, {
            flash: { sukses: 'Berhasil', error: null },
        });

        expect(screen.getByRole('status')).toHaveTextContent('Berhasil');
        expect(screen.getByText('2026/2027')).toBeInTheDocument();
        expect(screen.getByText('2025/2026')).toBeInTheDocument();

        fireEvent.change(screen.getByLabelText('Cari tahun ajaran'), {
            target: { value: '2025' },
        });
        expect(screen.queryByText('2026/2027')).not.toBeInTheDocument();

        fireEvent.change(screen.getByLabelText('Cari tahun ajaran'), { target: { value: '' } });

        fireEvent.click(screen.getByRole('button', { name: 'Aktifkan' }));
        expect(router.post).toHaveBeenCalledWith(
            '/academic/tahun-ajaran/ta-2/aktifkan',
            {},
            expect.any(Object),
        );

        // Tambah
        fireEvent.click(screen.getByRole('button', { name: 'Tambah Tahun Ajaran' }));
        fireEvent.change(screen.getByLabelText(/Label/), { target: { value: '2027/2028' } });
        fireEvent.change(screen.getByLabelText('Tanggal Mulai'), {
            target: { value: '2027-07-13' },
        });
        fireEvent.change(screen.getByLabelText('Tanggal Selesai'), {
            target: { value: '2028-06-30' },
        });
        fireEvent.click(screen.getByLabelText('Jadikan tahun ajaran aktif'));
        fireEvent.submit(screen.getByLabelText(/Label/).closest('form')!);
        expect(router.post).toHaveBeenCalled();

        // Ubah
        fireEvent.click(screen.getByRole('button', { name: 'Ubah 2025/2026' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tutup modal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Ubah 2026/2027' }));
        fireEvent.submit(screen.getByLabelText(/Label/).closest('form')!);
        expect(router.put).toHaveBeenCalled();

        // Hapus
        fireEvent.click(screen.getByRole('button', { name: 'Hapus 2025/2026' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tutup modal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Hapus 2025/2026' }));
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Hapus 2025/2026' }));
        fireEvent.click(screen.getByRole('button', { name: 'Hapus' }));
        expect(router.delete).toHaveBeenCalledWith('/academic/tahun-ajaran/ta-2', expect.any(Object));
    });

    it('menampilkan pesan kosong dan flash error serta validasi label', () => {
        renderWithInertia(<TahunAjaranIndex tahunAjaran={[]} />, {
            flash: { sukses: null, error: 'Gagal memuat' },
            errors: { label: 'Label sudah digunakan.' } as never,
        });

        expect(screen.getByRole('status')).toHaveTextContent('Gagal memuat');
        expect(screen.getByText('Belum ada data tahun ajaran.')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Tambah Tahun Ajaran' }));
        expect(screen.getByText('Label sudah digunakan.')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
    });
});
