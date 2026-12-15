import { router } from '@inertiajs/react';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import VokasiPklLokasi from '@/pages/Vokasi/Pkl/Lokasi';
import VokasiPklNilai from '@/pages/Vokasi/Pkl/Nilai';
import VokasiPklPerpindahan from '@/pages/Vokasi/Pkl/Perpindahan';
import VokasiPklProgres from '@/pages/Vokasi/Pkl/Progres';
import VokasiUkkNilai from '@/pages/Vokasi/Ukk/Nilai';
import VokasiUkkProgres from '@/pages/Vokasi/Ukk/Progres';
import VokasiUkkSertifikat from '@/pages/Vokasi/Ukk/Sertifikat';
import VokasiUkkSoal from '@/pages/Vokasi/Ukk/Soal';
import { renderWithInertia } from '@/test/render-with-inertia';

describe('Halaman Pramuka & Vokasi', () => {
    beforeEach(() => {
        vi.spyOn(router, 'get').mockImplementation(() => undefined);
        vi.spyOn(router, 'post').mockImplementation((_url, _data, opts) => {
            (opts as { onSuccess?: () => void } | undefined)?.onSuccess?.();
        });
        vi.spyOn(router, 'delete').mockImplementation((_url, opts) => {
            (opts as { onSuccess?: () => void } | undefined)?.onSuccess?.();
        });
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it('menguji seluruh halaman PKL Vokasi', () => {
        renderWithInertia(
            <VokasiPklLokasi
                perusahaan={[
                    { id: 'pt-1', nama: 'PT A', alamat: null, bidang_usaha: null },
                    { id: 'pt-2', nama: 'PT B', alamat: 'Medan', bidang_usaha: 'IT' },
                ]}
                penempatan={[
                    { id: 'pk-1', siswa_nama: 'Andreas', nisn: '001', perusahaan_nama: 'PT A', posisi: null, tanggal_mulai: '2026-12-01', status: 'aktif' },
                    { id: 'pk-2', siswa_nama: 'Debora', nisn: '002', perusahaan_nama: 'PT B', posisi: 'QA', tanggal_mulai: '2026-12-01', status: 'aktif' },
                ]}
                siswa={[{ id: 's-1', nisn: '001', nama_lengkap: 'Andreas' }]}
            />,
            { flash: { sukses: 'OK', error: null } },
        );
        fireEvent.change(screen.getByLabelText('Nama Perusahaan'), { target: { value: 'PT C' } });
        fireEvent.change(screen.getByLabelText('Bidang Usaha'), { target: { value: 'IT' } });
        fireEvent.change(screen.getByLabelText('Alamat'), { target: { value: 'Toba' } });
        fireEvent.submit(screen.getByLabelText('Nama Perusahaan').closest('form')!);
        fireEvent.change(screen.getByLabelText('Bidang Usaha'), { target: { value: '' } });
        fireEvent.change(screen.getByLabelText('Alamat'), { target: { value: '' } });
        fireEvent.submit(screen.getByLabelText('Nama Perusahaan').closest('form')!);

        fireEvent.change(screen.getByLabelText('Pilih Siswa PKL'), { target: { value: 's-1' } });
        fireEvent.change(screen.getByLabelText('Pilih Perusahaan PKL'), { target: { value: 'pt-2' } });
        fireEvent.change(screen.getByLabelText('Posisi'), { target: { value: 'Dev' } });
        fireEvent.change(screen.getByLabelText('Tanggal Mulai'), { target: { value: '2026-12-14' } });
        fireEvent.submit(screen.getByLabelText('Tanggal Mulai').closest('form')!);
        fireEvent.change(screen.getByLabelText('Posisi'), { target: { value: '' } });
        fireEvent.submit(screen.getByLabelText('Tanggal Mulai').closest('form')!);
        fireEvent.click(screen.getByRole('button', { name: 'Hapus PT A' }));

        cleanup();
        renderWithInertia(<VokasiPklLokasi perusahaan={[]} penempatan={[]} siswa={[]} />, {
            flash: { sukses: null, error: 'Err' },
        });
        expect(screen.getByText('Belum ada perusahaan mitra.')).toBeInTheDocument();

        cleanup();
        renderWithInertia(
            <VokasiPklProgres
                progres={[{ id: 'pr-1', minggu_ke: 1, deskripsi: 'Setup', siswa_nama: 'Andreas', perusahaan_nama: 'PT A' }]}
                penempatan={[{ id: 'pk-1', siswa_nama: 'Andreas', perusahaan_nama: 'PT A' }]}
            />,
            { flash: { sukses: 'OK', error: null } },
        );
        fireEvent.change(screen.getByLabelText('Pilih Penempatan'), { target: { value: 'pk-1' } });
        fireEvent.change(screen.getByLabelText('Minggu Ke'), { target: { value: '2' } });
        fireEvent.change(screen.getByLabelText('Deskripsi Progres'), { target: { value: 'Testing' } });
        fireEvent.submit(screen.getByLabelText('Minggu Ke').closest('form')!);
        cleanup();
        renderWithInertia(<VokasiPklProgres progres={[]} penempatan={[]} />, { flash: { sukses: null, error: 'Err' } });
        expect(screen.getByText('Belum ada progres PKL.')).toBeInTheDocument();

        cleanup();
        renderWithInertia(
            <VokasiPklNilai
                nilai={[{ id: 'n-1', nisn: '001', siswa_nama: 'Andreas', nilai_praktik: 90, nilai_sikap: 85, nilai_laporan: 80, nilai_akhir: 87.75 }]}
                siswa={[{ id: 's-1', nisn: '001', nama_lengkap: 'Andreas' }]}
            />,
            { flash: { sukses: 'OK', error: null } },
        );
        fireEvent.change(screen.getByLabelText('Pilih Siswa'), { target: { value: 's-1' } });
        fireEvent.change(screen.getByLabelText('Nilai Praktik'), { target: { value: '91' } });
        fireEvent.change(screen.getByLabelText('Nilai Sikap'), { target: { value: '86' } });
        fireEvent.change(screen.getByLabelText('Nilai Laporan'), { target: { value: '82' } });
        fireEvent.submit(screen.getByLabelText('Nilai Praktik').closest('form')!);
        cleanup();
        renderWithInertia(<VokasiPklNilai nilai={[]} siswa={[]} />, { flash: { sukses: null, error: 'Err' } });
        expect(screen.getByText('Belum ada nilai PKL.')).toBeInTheDocument();

        cleanup();
        renderWithInertia(
            <VokasiPklPerpindahan
                riwayat={[
                    {
                        id: 'pp-1',
                        urutan: 1,
                        tanggal_pindah: '2026-12-14',
                        alasan: 'Kompetensi',
                        disetujui_oleh: 'vokasi',
                        siswa_nama: 'Andreas',
                        perusahaan_asal: 'PT A',
                        perusahaan_tujuan: 'PT B',
                    },
                ]}
                penempatanAktif={[{ id: 'pk-1', siswa_nama: 'Andreas', perusahaan_nama: 'PT A' }]}
                perusahaan={[{ id: 'pt-2', nama: 'PT B' }]}
            />,
            { flash: { sukses: 'OK', error: null } },
        );
        fireEvent.change(screen.getByLabelText('Penempatan Asal'), { target: { value: 'pk-1' } });
        fireEvent.change(screen.getByLabelText('Perusahaan Tujuan'), { target: { value: 'pt-2' } });
        fireEvent.change(screen.getByLabelText('Tanggal Pindah'), { target: { value: '2026-12-15' } });
        fireEvent.change(screen.getByLabelText('Disetujui Oleh'), { target: { value: 'kepala-sekolah' } });
        fireEvent.change(screen.getByLabelText('Alasan'), { target: { value: 'Pindah' } });
        fireEvent.submit(screen.getByLabelText('Alasan').closest('form')!);
        cleanup();
        renderWithInertia(<VokasiPklPerpindahan riwayat={[]} penempatanAktif={[]} perusahaan={[]} />, {
            flash: { sukses: null, error: 'Err' },
        });
        expect(screen.getByText('Belum ada riwayat perpindahan PKL.')).toBeInTheDocument();
    });

    it('menguji seluruh halaman UKK Vokasi', () => {
        const file = new File(['%PDF'], 'ukk.pdf', { type: 'application/pdf' });
        renderWithInertia(
            <VokasiUkkSoal
                soal={[
                    { id: 'u-1', judul_tugas: 'Kasir', instruksi: 'CRUD', file_path: '/storage/u.pdf', file_nama: null, nama_kelas: 'XII RPL 1' },
                    { id: 'u-2', judul_tugas: 'Jaringan', instruksi: 'VLAN', file_path: null, file_nama: null, nama_kelas: 'XII TKJ 1' },
                ]}
                rombel={[{ id: 'r-1', nama_kelas: 'XII RPL 1' }]}
            />,
            { flash: { sukses: 'OK', error: null } },
        );
        fireEvent.change(screen.getByLabelText('Pilih Kelas'), { target: { value: 'r-1' } });
        fireEvent.change(screen.getByLabelText('Judul Tugas'), { target: { value: 'Baru' } });
        fireEvent.change(screen.getByLabelText('Instruksi'), { target: { value: 'Buat' } });
        fireEvent.change(screen.getByLabelText('Berkas Soal'), { target: { files: [] } });
        fireEvent.change(screen.getByLabelText('Berkas Soal'), { target: { files: [file] } });
        fireEvent.submit(screen.getByLabelText('Judul Tugas').closest('form')!);
        fireEvent.click(screen.getByRole('button', { name: 'Hapus Kasir' }));
        cleanup();
        renderWithInertia(<VokasiUkkSoal soal={[]} rombel={[]} />, { flash: { sukses: null, error: 'Err' } });
        expect(screen.getByText('Belum ada soal UKK.')).toBeInTheDocument();

        cleanup();
        renderWithInertia(
            <VokasiUkkProgres
                progres={[{ id: 'pu-1', tahap: 'Desain', deskripsi: null, tanggal: '2026-12-14', siswa_nama: 'Andreas', judul_tugas: 'Kasir' }]}
                siswa={[{ id: 's-1', nama_lengkap: 'Andreas' }]}
                soal={[{ id: 'u-1', judul_tugas: 'Kasir' }]}
            />,
            { flash: { sukses: 'OK', error: null } },
        );
        fireEvent.change(screen.getByLabelText('Pilih Siswa'), { target: { value: 's-1' } });
        fireEvent.change(screen.getByLabelText('Pilih Soal'), { target: { value: 'u-1' } });
        fireEvent.change(screen.getByLabelText('Tahap'), { target: { value: 'Coding' } });
        fireEvent.change(screen.getByLabelText('Tanggal'), { target: { value: '2026-12-15' } });
        fireEvent.submit(screen.getByLabelText('Tahap').closest('form')!);
        cleanup();
        renderWithInertia(<VokasiUkkProgres progres={[]} siswa={[]} soal={[]} />, { flash: { sukses: null, error: 'Err' } });
        expect(screen.getByText('Belum ada progres UKK.')).toBeInTheDocument();

        cleanup();
        renderWithInertia(
            <VokasiUkkNilai
                nilai={[{ id: 'nu-1', nisn: '001', siswa_nama: 'Andreas', judul_tugas: 'Kasir', nilai_praktik: 90, nilai_sikap: 85, nilai_akhir: 88.5 }]}
                siswa={[{ id: 's-1', nama_lengkap: 'Andreas' }]}
                soal={[{ id: 'u-1', judul_tugas: 'Kasir' }]}
            />,
            { flash: { sukses: 'OK', error: null } },
        );
        fireEvent.change(screen.getByLabelText('Pilih Siswa'), { target: { value: 's-1' } });
        fireEvent.change(screen.getByLabelText('Pilih Soal'), { target: { value: 'u-1' } });
        fireEvent.change(screen.getByLabelText('Nilai Praktik'), { target: { value: '92' } });
        fireEvent.change(screen.getByLabelText('Nilai Sikap'), { target: { value: '88' } });
        fireEvent.submit(screen.getByLabelText('Nilai Praktik').closest('form')!);
        cleanup();
        renderWithInertia(<VokasiUkkNilai nilai={[]} siswa={[]} soal={[]} />, { flash: { sukses: null, error: 'Err' } });
        expect(screen.getByText('Belum ada nilai UKK.')).toBeInTheDocument();

        cleanup();
        renderWithInertia(
            <VokasiUkkSertifikat
                sertifikat={[
                    { id: 'sc-1', nisn: '001', siswa_nama: 'Andreas', nomor_sertifikat: 'UKK/001', tanggal_terbit: null, predikat: null, file_path: '/storage/s.pdf', file_nama: null },
                    { id: 'sc-2', nisn: '002', siswa_nama: 'Debora', nomor_sertifikat: 'UKK/002', tanggal_terbit: '2026-12-14', predikat: 'Kompeten', file_path: null, file_nama: null },
                ]}
                siswa={[{ id: 's-1', nama_lengkap: 'Andreas' }]}
            />,
            { flash: { sukses: 'OK', error: null } },
        );
        fireEvent.change(screen.getByLabelText('Pilih Siswa'), { target: { value: 's-1' } });
        fireEvent.change(screen.getByLabelText('Nomor Sertifikat'), { target: { value: 'UKK/003' } });
        fireEvent.change(screen.getByLabelText('Tanggal Terbit'), { target: { value: '2026-12-15' } });
        fireEvent.change(screen.getByLabelText('Predikat'), { target: { value: 'Kompeten' } });
        fireEvent.change(screen.getByLabelText('Berkas Sertifikat'), { target: { files: [] } });
        fireEvent.change(screen.getByLabelText('Berkas Sertifikat'), { target: { files: [file] } });
        fireEvent.submit(screen.getByLabelText('Nomor Sertifikat').closest('form')!);
        cleanup();
        renderWithInertia(<VokasiUkkSertifikat sertifikat={[]} siswa={[]} />, { flash: { sukses: null, error: 'Err' } });
        expect(screen.getByText('Belum ada sertifikat UKK.')).toBeInTheDocument();
    });
});
