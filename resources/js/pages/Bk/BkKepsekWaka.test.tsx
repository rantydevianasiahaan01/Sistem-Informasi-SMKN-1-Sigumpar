import { router } from '@inertiajs/react';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import KepsekAbsensiGuru from '@/pages/Kepsek/AbsensiGuru';
import KepsekAbsensiSiswa from '@/pages/Kepsek/AbsensiSiswa';
import KepsekEvaluasiKinerja from '@/pages/Kepsek/EvaluasiKinerja';
import KepsekPerangkatAjar from '@/pages/Kepsek/PerangkatAjar';
import KepsekPersetujuanPengembalian from '@/pages/Kepsek/PersetujuanPengembalian';
import KepsekPkl from '@/pages/Kepsek/Pkl';
import KepsekRekapNilaiFinal from '@/pages/Kepsek/RekapNilaiFinal';
import KepsekUkk from '@/pages/Kepsek/Ukk';
import { renderWithInertia } from '@/test/render-with-inertia';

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

    it('menguji seluruh halaman Kepala Sekolah', () => {
        renderWithInertia(<KepsekAbsensiGuru data={[{ id: '1', tanggal: '2026-12-14', guru_nama: 'Hotman', status: 'hadir', keterangan: null }]} />);
        cleanup();
        renderWithInertia(<KepsekAbsensiGuru data={[]} />);
        expect(screen.getByText('Belum ada data absensi guru.')).toBeInTheDocument();

        cleanup();
        renderWithInertia(<KepsekAbsensiSiswa data={[{ id: '1', tanggal: '2026-12-14', nisn: '001', siswa_nama: 'Andreas', status: 'hadir' }]} />);
        cleanup();
        renderWithInertia(<KepsekPkl data={[{ siswa_nama: 'Andreas', perusahaan_nama: 'PT A', posisi: 'IT', status: 'aktif' }]} />);
        cleanup();
        renderWithInertia(<KepsekUkk data={[{ id: '1', siswa_nama: 'Andreas', judul_tugas: 'Kasir', nilai_praktik: 90, nilai_sikap: 85 }]} />);
        cleanup();
        renderWithInertia(<KepsekRekapNilaiFinal data={[{ id: '1', siswa_nama: 'Andreas', nama_mapel: 'PBO', semester: 'ganjil', uts: 80, uas: 85, predikat_perilaku: 'A' }]} />);

        cleanup();
        renderWithInertia(
            <KepsekPerangkatAjar
                perangkat={[
                    { id: 'pp-1', nama_dokumen: 'RPP 1', jenis_dokumen: 'RPP', versi: 1, file_path: null, guru_nama: 'Hotman', nama_mapel: null, status_review: null },
                    { id: 'pp-2', nama_dokumen: 'RPP 2', jenis_dokumen: 'RPP', versi: 1, file_path: null, guru_nama: 'Hotman', nama_mapel: 'PBO', status_review: 'disetujui' },
                ]}
            />,
            { flash: { sukses: 'OK', error: null } },
        );
        fireEvent.click(screen.getByRole('button', { name: 'Setujui RPP 1' }));
        fireEvent.click(screen.getByRole('button', { name: 'Revisi RPP 1' }));
        cleanup();
        renderWithInertia(<KepsekPerangkatAjar perangkat={[]} />, { flash: { sukses: null, error: 'Err' } });
        expect(screen.getByText('Belum ada perangkat pembelajaran.')).toBeInTheDocument();

        cleanup();
        renderWithInertia(
            <KepsekEvaluasiKinerja
                evaluasi={[
                    { id: 'e-1', guru_nama: 'Hotman', semester: 'ganjil', perencanaan: 88, pelaksanaan: 88, penilaian: 88, pengembangan: 88, kedisiplinan: 88, skor: 88, catatan: null },
                    { id: 'e-2', guru_nama: 'Sari', semester: 'genap', perencanaan: 90, pelaksanaan: 90, penilaian: 90, pengembangan: 90, kedisiplinan: 90, skor: 90, catatan: 'Baik' },
                ]}
                guru={[{ id: 'g-1', nama_lengkap: 'Hotman' }]}
            />,
            { flash: { sukses: 'OK', error: null } },
        );
        fireEvent.click(screen.getByRole('button', { name: 'Tambah Evaluasi' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tutup modal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tambah Evaluasi' }));
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tambah Evaluasi' }));
        fireEvent.change(screen.getByLabelText('Pilih Guru'), { target: { value: 'g-1' } });
        fireEvent.change(screen.getByLabelText('Semester'), { target: { value: 'genap' } });
        fireEvent.change(screen.getByLabelText('Perencanaan'), { target: { value: '90' } });
        fireEvent.change(screen.getByLabelText('Pelaksanaan'), { target: { value: '90' } });
        fireEvent.change(screen.getByLabelText('Penilaian'), { target: { value: '90' } });
        fireEvent.change(screen.getByLabelText('Pengembangan'), { target: { value: '90' } });
        fireEvent.change(screen.getByLabelText('Kedisiplinan'), { target: { value: '90' } });
        fireEvent.change(screen.getByLabelText('Catatan'), { target: { value: 'Bagus' } });
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Evaluasi' }));

        // Edit evaluasi
        fireEvent.click(screen.getByRole('button', { name: 'Ubah Hotman' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tutup modal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Ubah Hotman' }));
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Ubah Sari' }));
        fireEvent.change(screen.getByLabelText('Semester'), { target: { value: 'ganjil' } });
        fireEvent.change(screen.getByLabelText('Perencanaan'), { target: { value: '95' } });
        fireEvent.change(screen.getByLabelText('Pelaksanaan'), { target: { value: '95' } });
        fireEvent.change(screen.getByLabelText('Penilaian'), { target: { value: '95' } });
        fireEvent.change(screen.getByLabelText('Pengembangan'), { target: { value: '95' } });
        fireEvent.change(screen.getByLabelText('Kedisiplinan'), { target: { value: '95' } });
        fireEvent.change(screen.getByLabelText('Catatan'), { target: { value: '   ' } });
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));
        expect(router.put).toHaveBeenCalledWith(
            '/kepsek/evaluasi-kinerja/e-2',
            expect.objectContaining({ semester: 'ganjil', catatan: null }),
            expect.any(Object),
        );
        fireEvent.click(screen.getByRole('button', { name: 'Ubah Hotman' }));
        fireEvent.change(screen.getByLabelText('Catatan'), { target: { value: 'Bagus' } });
        fireEvent.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));
        expect(router.put).toHaveBeenCalledWith(
            '/kepsek/evaluasi-kinerja/e-1',
            expect.objectContaining({ catatan: 'Bagus' }),
            expect.any(Object),
        );

        // Hapus evaluasi
        fireEvent.click(screen.getByRole('button', { name: 'Hapus Hotman' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tutup modal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Hapus Hotman' }));
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Hapus Hotman' }));
        fireEvent.click(screen.getByRole('button', { name: 'Hapus' }));
        expect(router.delete).toHaveBeenCalledWith('/kepsek/evaluasi-kinerja/e-1', expect.any(Object));

        cleanup();
        renderWithInertia(<KepsekEvaluasiKinerja evaluasi={[]} guru={[]} />, { flash: { sukses: null, error: 'Err' } });
        expect(screen.getByText('Belum ada evaluasi guru.')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Tambah Evaluasi' }));

        cleanup();
        renderWithInertia(
            <KepsekPersetujuanPengembalian
                pengembalian={[
                    { id: 'k-1', tanggal_pengajuan: '2026-12-14', jenis: 'Pembinaan', alasan: 'Berat', status: 'diajukan', siswa_nama: 'Andreas' },
                    { id: 'k-2', tanggal_pengajuan: '2026-12-13', jenis: 'Pembinaan', alasan: 'Uji', status: 'disetujui', siswa_nama: 'Debora' },
                ]}
            />,
            { flash: { sukses: 'OK', error: null } },
        );
        fireEvent.click(screen.getByRole('button', { name: 'Setujui Andreas' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tolak Andreas' }));
        cleanup();
        renderWithInertia(<KepsekPersetujuanPengembalian pengembalian={[]} />, { flash: { sukses: null, error: 'Err' } });
        expect(screen.getByText('Belum ada pengajuan pengembalian.')).toBeInTheDocument();
    });
});
