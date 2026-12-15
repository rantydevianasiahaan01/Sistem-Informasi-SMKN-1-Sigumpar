import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import TabelMonitoring from '@/components/TabelMonitoring';
import { renderWithInertia } from '@/test/render-with-inertia';

const KOLOM = [
    { key: 'nama', label: 'Nama' },
    { key: 'status', label: 'Status' },
];

describe('TabelMonitoring', () => {
    afterEach(() => {
        cleanup();
    });

    it('menampilkan judul, deskripsi, dan header kolom', () => {
        renderWithInertia(<TabelMonitoring judul="Monitoring Uji" deskripsi="Deskripsi uji" kolom={KOLOM} rows={[]} pesanKosong="Kosong" />);

        expect(screen.getByRole('heading', { name: 'Monitoring Uji' })).toBeInTheDocument();
        expect(screen.getByText('Deskripsi uji')).toBeInTheDocument();
        expect(screen.getByText('Nama')).toBeInTheDocument();
        expect(screen.getByText('Status')).toBeInTheDocument();
    });

    it('menampilkan pesan kosong dengan colSpan sesuai jumlah kolom', () => {
        renderWithInertia(<TabelMonitoring judul="J" deskripsi="D" kolom={KOLOM} rows={[]} pesanKosong="Belum ada data." />);

        const sel = screen.getByText('Belum ada data.');
        expect(sel).toBeInTheDocument();
        expect(sel).toHaveAttribute('colspan', '2');
    });

    it('menampilkan baris data, memakai id sebagai key, dan "-" untuk nilai kosong', () => {
        renderWithInertia(
            <TabelMonitoring
                judul="J"
                deskripsi="D"
                kolom={KOLOM}
                rows={[
                    { id: 'r-1', nama: 'Andreas', status: 'aktif' },
                    { nama: 'Debora', status: null },
                    { id: 'r-3', nama: 'Hotman' },
                    { id: 'r-4', nama: 42, status: 0 },
                ]}
                pesanKosong="Kosong"
            />,
        );

        expect(screen.queryByText('Kosong')).not.toBeInTheDocument();
        expect(screen.getByText('Andreas')).toBeInTheDocument();
        expect(screen.getByText('aktif')).toBeInTheDocument();
        expect(screen.getByText('Debora')).toBeInTheDocument();
        expect(screen.getByText('Hotman')).toBeInTheDocument();
        // null (Debora) dan undefined (Hotman) sama-sama tampil "-"
        expect(screen.getAllByText('-')).toHaveLength(2);
        // angka diubah ke string, termasuk 0 yang tidak boleh dianggap kosong
        expect(screen.getByText('42')).toBeInTheDocument();
        expect(screen.getByText('0')).toBeInTheDocument();
    });
});