import { router } from '@inertiajs/react';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { wakaApi } from '@/features/waka/api';
import WakaAbsensiGuru from '@/pages/Waka/AbsensiGuru';
import WakaJadwal from '@/pages/Waka/Jadwal';
import WakaKurikulum from '@/pages/Waka/Kurikulum';
import WakaParenting from '@/pages/Waka/Parenting';
import WakaPerangkat from '@/pages/Waka/Perangkat';
import { renderWithInertia } from '@/test/render-with-inertia';

vi.mock('@/features/bersama/useTahunAjaran', () => ({
    default: () => ({ siap: true, tahunAjaranId: 'ta-1' }),
}));
vi.mock('@/features/bersama/PilihTahunAjaran', () => ({
    default: () => null,
}));

const REKAP_KOSONG = { total_mapel: 0, total_jadwal: 0, kelas: [] };

describe('Halaman Kepala Sekolah dan Waka Sekolah', () => {
    beforeEach(() => {
        vi.spyOn(router, 'post').mockImplementation((_url, _data, options) => {
            if (options && typeof options === 'object' && 'onSuccess' in options && typeof options.onSuccess === 'function') {
                options.onSuccess({} as never);
            }
        });
        vi.spyOn(router, 'put').mockImplementation((_url, _data, options) => {
            if (options && typeof options === 'object' && 'onSuccess' in options && typeof options.onSuccess === 'function') {
                options.onSuccess({} as never);
            }
        });
        vi.spyOn(router, 'delete').mockImplementation((_url, options) => {
            if (options && typeof options === 'object' && 'onSuccess' in options && typeof options.onSuccess === 'function') {
                options.onSuccess({} as never);
            }
        });
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it('menguji seluruh halaman Waka Sekolah', async () => {
        renderWithInertia(
            <WakaKurikulum
                program={[
                    { id: 'p-1', nama_program: 'Workshop', bidang: 'Kurikulum', status: 'berjalan' },
                    { id: 'p-2', nama_program: 'IHT', bidang: null, status: 'selesai' },
                ]}
                supervisi={[
                    { id: 's-1', pengampu_id: 'pg-1', tanggal: '2026-12-14', guru_nama: 'Hotman', nama_mapel: 'PBO', aspek_penilaian: 'Kelas', nilai: 88 },
                    { id: 's-2', tanggal: '2026-12-13', guru_nama: 'Sari', nama_mapel: 'MTK', aspek_penilaian: null, nilai: null },
                ]}
                pengampu={[{ id: 'pg-1', guru_nama: 'Hotman', nama_mapel: 'PBO' }]}
                rekap={REKAP_KOSONG}
            />,
            { flash: { sukses: 'OK', error: null } },
        );
        fireEvent.click(screen.getByRole('button', { name: 'Tambah Program Kerja' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tutup modal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tambah Program Kerja' }));
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tambah Program Kerja' }));
        fireEvent.change(screen.getByLabelText('Nama Program'), { target: { value: 'IHT' } });
        fireEvent.change(screen.getByLabelText('Bidang'), { target: { value: 'Akademik' } });
        fireEvent.change(screen.getByLabelText('Status Program'), { target: { value: 'selesai' } });
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Program' }));

        fireEvent.click(screen.getByRole('button', { name: 'Tambah Program Kerja' }));
        fireEvent.change(screen.getByLabelText('Nama Program'), { target: { value: 'IHT 2' } });
        fireEvent.change(screen.getByLabelText('Bidang'), { target: { value: '' } });
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Program' }));

        // Ubah & Hapus Program Kerja
        fireEvent.click(screen.getByRole('button', { name: 'Ubah Workshop' }));
        fireEvent.change(screen.getByLabelText('Nama Program'), { target: { value: 'Workshop Edit' } });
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

        fireEvent.click(screen.getByRole('button', { name: /Supervisi Guru/ }));
        fireEvent.click(screen.getByRole('button', { name: 'Catat Supervisi Guru' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tutup modal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Catat Supervisi Guru' }));
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Catat Supervisi Guru' }));
        fireEvent.change(screen.getByLabelText('Pilih Pengampu'), { target: { value: 'pg-1' } });
        fireEvent.change(screen.getByLabelText('Tanggal Supervisi'), { target: { value: '2026-12-15' } });
        fireEvent.change(screen.getByLabelText('Aspek Penilaian'), { target: { value: 'RPP' } });
        fireEvent.change(screen.getByLabelText('Nilai Supervisi'), { target: { value: '90' } });
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Supervisi' }));

        fireEvent.click(screen.getByRole('button', { name: 'Catat Supervisi Guru' }));
        fireEvent.change(screen.getByLabelText('Tanggal Supervisi'), { target: { value: '2026-12-16' } });
        fireEvent.change(screen.getByLabelText('Aspek Penilaian'), { target: { value: '' } });
        fireEvent.change(screen.getByLabelText('Nilai Supervisi'), { target: { value: '' } });
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Supervisi' }));

        // Ubah & Hapus Supervisi Guru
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

        fireEvent.click(screen.getByRole('button', { name: /Program Kerja/ }));

        cleanup();
        renderWithInertia(<WakaKurikulum program={[]} supervisi={[]} pengampu={[]} rekap={REKAP_KOSONG} />, {
            flash: { sukses: null, error: 'Err' },
        });
        expect(screen.getByText('Belum ada program kerja.')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: /Supervisi Guru/ }));
        expect(screen.getByText('Belum ada data supervisi.')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Catat Supervisi Guru' }));

        // Perangkat: data diambil lewat wakaApi, bukan props
        cleanup();
        vi.spyOn(wakaApi, 'getPerangkat').mockResolvedValue({
            data: [
                { id: 'pp-1', nama_dokumen: 'RPP 1', jenis_dokumen: 'RPP', versi: 1, guru_nama: 'Hotman', status_review: null, file_name: 'rpp1.pdf', file_mime: 'application/pdf' },
                { id: 'pp-2', nama_dokumen: 'RPP 2', jenis_dokumen: 'RPP', versi: 2, guru_nama: 'Hotman', status_review: 'disetujui', file_name: 'rpp2.png', file_mime: 'image/png' },
            ],
        } as never);
        renderWithInertia(<WakaPerangkat />, { flash: { sukses: 'OK', error: null } });
        expect((await screen.findAllByText('RPP 1')).length).toBeGreaterThan(0);
        expect(wakaApi.getPerangkat).toHaveBeenCalled();

        cleanup();
        vi.spyOn(wakaApi, 'getPerangkat').mockResolvedValue({ data: [] } as never);
        renderWithInertia(<WakaPerangkat />, { flash: { sukses: null, error: 'Err' } });
        await waitFor(() => expect(wakaApi.getPerangkat).toHaveBeenCalled());

        // Jadwal masih memakai props
        cleanup();
        renderWithInertia(
            <WakaJadwal
                jadwal={[{ id: '1', hari: 'Senin', waktu_mulai: '07:30', waktu_berakhir: '08:15', nama_kelas: 'X', nama_mapel: 'PBO', guru_nama: 'Hotman' }]}
            />,
        );

        // Absensi Guru: data diambil lewat wakaApi
        cleanup();
        vi.spyOn(wakaApi, 'getAbsensiGuru').mockResolvedValue({
            data: [{ id: '1', tanggal: '2026-12-14', guru_nama: 'Hotman', status: 'hadir' }],
        } as never);
        renderWithInertia(<WakaAbsensiGuru />);
        expect((await screen.findAllByText('Hotman')).length).toBeGreaterThan(0);

        // Parenting: data diambil lewat wakaApi
        cleanup();
        vi.spyOn(wakaApi, 'getKelas').mockResolvedValue({ data: [] } as never);
        vi.spyOn(wakaApi, 'getParenting').mockResolvedValue({
            data: [{ id: 'pr-1', tanggal: '2026-12-14', nama_kelas: 'X', agenda: 'Rapat', ringkasan: 'Ringkasan', kehadiran_ortu: null }],
        } as never);
        renderWithInertia(<WakaParenting />);
        await waitFor(() => expect(wakaApi.getParenting).toHaveBeenCalled());

        cleanup();
        vi.spyOn(wakaApi, 'getParenting').mockResolvedValue({ data: [] } as never);
        renderWithInertia(<WakaParenting />);
        await waitFor(() => expect(wakaApi.getParenting).toHaveBeenCalled());
    });
});