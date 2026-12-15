import { router } from '@inertiajs/react';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import ArsipSuratIndex from '@/pages/Academic/ArsipSurat/Index';
import JadwalIndex from '@/pages/Academic/Jadwal/Index';
import PengumumanIndex from '@/pages/Academic/Pengumuman/Index';
import PengumumanShow from '@/pages/Academic/Pengumuman/Show';
import PiketIndex from '@/pages/Academic/Piket/Index';
import UpacaraIndex from '@/pages/Academic/Upacara/Index';
import { renderWithInertia } from '@/test/render-with-inertia';

describe('Halaman Tata Usaha Batch B (Pengumuman, Arsip Surat, Jadwal, Piket, Upacara)', () => {
    beforeEach(() => {
        vi.spyOn(router, 'post').mockImplementation((_url, _data, opts) => {
            (opts as { onSuccess?: () => void } | undefined)?.onSuccess?.();
        });
        vi.spyOn(router, 'put').mockImplementation((_url, _data, opts) => {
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

    it('menguji CRUD PengumumanIndex dan PengumumanShow', () => {
        renderWithInertia(
            <PengumumanIndex
                pengumuman={[
                    {
                        id: 'p-1',
                        judul: 'Libur Nasional',
                        isi: 'Besok libur',
                        tanggal_berakhir: '2026-12-31',
                        created_at: '2026-12-14',
                        pembuat_nama: null,
                    },
                ]}
            />,
            { flash: { sukses: 'OK', error: null }, errors: { judul: 'Wajib' } as unknown as Record<string, never> },
        );

        fireEvent.change(screen.getByLabelText('Cari pengumuman'), { target: { value: 'Libur' } });
        fireEvent.click(screen.getByRole('button', { name: '+ Tambah Pengumuman' }));
        fireEvent.change(screen.getByLabelText('Judul Pengumuman'), { target: { value: 'Baru' } });
        fireEvent.submit(screen.getByLabelText('Judul Pengumuman').closest('form')!);

        fireEvent.click(screen.getByRole('button', { name: '+ Tambah Pengumuman' }));
        fireEvent.change(screen.getByLabelText('Judul Pengumuman'), { target: { value: 'Baru 2' } });
        fireEvent.change(screen.getByLabelText('Isi Pengumuman'), { target: { value: 'Isi' } });
        fireEvent.change(screen.getByLabelText('Tanggal Berakhir (Opsional)'), { target: { value: '2026-12-30' } });
        fireEvent.submit(screen.getByLabelText('Judul Pengumuman').closest('form')!);

        fireEvent.click(screen.getByRole('button', { name: 'Ubah Libur Nasional' }));
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Ubah Libur Nasional' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tutup modal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Ubah Libur Nasional' }));
        fireEvent.submit(screen.getByLabelText('Judul Pengumuman').closest('form')!);

        fireEvent.click(screen.getByRole('button', { name: 'Hapus Libur Nasional' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tutup modal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Hapus Libur Nasional' }));
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Hapus Libur Nasional' }));
        fireEvent.click(screen.getByRole('button', { name: 'Hapus' }));

        cleanup();
        renderWithInertia(
            <PengumumanIndex
                pengumuman={[
                    {
                        id: 'p-2',
                        judul: 'Tanpa Isi',
                        isi: null,
                        tanggal_berakhir: null,
                        created_at: null,
                        pembuat_nama: 'TU',
                    },
                ]}
            />,
            { flash: { sukses: null, error: 'Err' } },
        );
        fireEvent.click(screen.getByRole('button', { name: 'Ubah Tanpa Isi' }));
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.change(screen.getByLabelText('Cari pengumuman'), { target: { value: 'zzz' } });
        expect(screen.getByText('Belum ada pengumuman.')).toBeInTheDocument();

        cleanup();
        renderWithInertia(
            <PengumumanShow
                pengumuman={{
                    id: 'p-1',
                    judul: 'Detail',
                    isi: null,
                    tanggal_berakhir: null,
                    created_at: null,
                    pembuat_nama: null,
                }}
            />,
        );
        expect(screen.getByText('Detail')).toBeInTheDocument();
        cleanup();
        renderWithInertia(
            <PengumumanShow
                pengumuman={{
                    id: 'p-2',
                    judul: 'Detail 2',
                    isi: 'Isi lengkap',
                    tanggal_berakhir: '2026-12-31',
                    created_at: '2026-12-14',
                    pembuat_nama: 'Admin',
                }}
            />,
        );
        expect(screen.getByText('Detail 2')).toBeInTheDocument();
    });

    it('menguji ArsipSuratIndex', () => {
        renderWithInertia(
            <ArsipSuratIndex
                arsip={[
                    {
                        id: 'a-1',
                        nomor_surat: '001/SMK',
                        judul: 'Edaran',
                        kategori: null,
                        tanggal_surat: '2026-12-14',
                        file_url: '/storage/a.pdf',
                        file_name: 'a.pdf',
                        menggantikan_id: null,
                        menggantikan_nomor: null,
                        pengunggah_nama: 'TU',
                    },
                ]}
            />,
            { flash: { sukses: 'OK', error: null }, errors: { nomor_surat: 'Duplikat' } as unknown as Record<string, never> },
        );

        fireEvent.change(screen.getByLabelText('Cari arsip surat'), { target: { value: 'Edar' } });
        fireEvent.click(screen.getByRole('button', { name: '+ Unggah Arsip Surat' }));
        fireEvent.submit(screen.getByLabelText('Nomor Surat').closest('form')!);

        const file = new File(['%PDF'], 'surat.pdf', { type: 'application/pdf' });
        fireEvent.change(screen.getByLabelText('Nomor Surat'), { target: { value: '002/SMK' } });
        fireEvent.change(screen.getByLabelText('Judul Surat'), { target: { value: 'Revisi' } });
        fireEvent.change(screen.getByLabelText('Tanggal Surat'), { target: { value: '2026-12-15' } });
        fireEvent.change(screen.getByLabelText(/File/), { target: { files: [] } });
        fireEvent.change(screen.getByLabelText(/File/), { target: { files: [file] } });
        fireEvent.submit(screen.getByLabelText('Nomor Surat').closest('form')!);

        fireEvent.click(screen.getByRole('button', { name: '+ Unggah Arsip Surat' }));
        fireEvent.change(screen.getByLabelText('Nomor Surat'), { target: { value: '003/SMK' } });
        fireEvent.change(screen.getByLabelText('Judul Surat'), { target: { value: 'Revisi 2' } });
        fireEvent.change(screen.getByLabelText('Kategori'), { target: { value: 'SK' } });
        fireEvent.change(screen.getByLabelText('Tanggal Surat'), { target: { value: '2026-12-16' } });
        fireEvent.change(screen.getByLabelText('Menggantikan Surat Sebelumnya (Opsional)'), { target: { value: 'a-1' } });
        fireEvent.change(screen.getByLabelText(/File/), { target: { files: [file] } });
        fireEvent.submit(screen.getByLabelText('Nomor Surat').closest('form')!);

        fireEvent.click(screen.getByRole('button', { name: '+ Unggah Arsip Surat' }));
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getByRole('button', { name: '+ Unggah Arsip Surat' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tutup modal' }));

        cleanup();
        renderWithInertia(<ArsipSuratIndex arsip={[]} />, { flash: { sukses: null, error: 'Err' } });
        expect(screen.getByText('Belum ada arsip surat.')).toBeInTheDocument();
    });

    it('menguji JadwalIndex (pengampu & jadwal mengajar)', () => {
        renderWithInertia(
            <JadwalIndex
                pengampu={[
                    {
                        id: 'pg-1',
                        mapel_id: 'm-1',
                        kelas_tahun_ajaran_id: 'r-1',
                        guru_id: 'g-1',
                        nama_mapel: 'PBO',
                        nama_kelas: 'XI RPL 1',
                        guru_nama: 'Hotman',
                    },
                ]}
                jadwal={[
                    {
                        id: 'j-1',
                        pengampu_id: 'pg-1',
                        hari: 'Senin',
                        jam_ke: null,
                        ruang: 'Lab 1',
                        waktu_mulai: '07:30:00',
                        waktu_berakhir: '09:00:00',
                        nama_mapel: 'PBO',
                        nama_kelas: 'XI RPL 1',
                        guru_nama: 'Hotman',
                    },
                    {
                        id: 'j-2',
                        pengampu_id: 'pg-1',
                        hari: 'Rabu',
                        jam_ke: 3,
                        ruang: null,
                        waktu_mulai: '10:00:00',
                        waktu_berakhir: '11:30:00',
                        nama_mapel: 'Basis Data',
                        nama_kelas: 'XI RPL 1',
                        guru_nama: 'Hotman',
                    },
                ]}
                mapel={[{ id: 'm-1', nama_mapel: 'PBO' }]}
                rombel={[{ id: 'r-1', nama_kelas: 'XI RPL 1', tingkat: 'XI' }]}
                guru={[{ id: 'g-1', nama_lengkap: 'Hotman' }]}
                tahunAktif={{ id: 'ta-1', label: '2026/2027' }}
            />,
            { flash: { sukses: 'OK', error: null } },
        );

        fireEvent.click(screen.getByRole('button', { name: '+ Tambah Pengampu' }));
        fireEvent.change(screen.getByLabelText('Kelas (Rombel)'), { target: { value: 'r-1' } });
        fireEvent.change(screen.getByLabelText('Mata Pelajaran'), { target: { value: 'm-1' } });
        fireEvent.change(screen.getByLabelText('Guru Pengampu'), { target: { value: 'g-1' } });
        fireEvent.submit(screen.getByLabelText('Kelas (Rombel)').closest('form')!);

        fireEvent.click(screen.getByRole('button', { name: '+ Tambah Pengampu' }));
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getByRole('button', { name: '+ Tambah Pengampu' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tutup modal pengampu' }));

        fireEvent.click(screen.getByRole('button', { name: '+ Tambah Jadwal' }));
        fireEvent.change(screen.getByLabelText('Pengampu (Kelas - Mapel - Guru)'), { target: { value: 'pg-1' } });
        fireEvent.change(screen.getByLabelText('Hari'), { target: { value: 'Selasa' } });
        fireEvent.change(screen.getByLabelText('Waktu Mulai'), { target: { value: '08:00' } });
        fireEvent.change(screen.getByLabelText('Waktu Berakhir'), { target: { value: '09:30' } });
        fireEvent.submit(screen.getByLabelText('Hari').closest('form')!);

        fireEvent.click(screen.getByRole('button', { name: '+ Tambah Jadwal' }));
        fireEvent.change(screen.getByLabelText('Jam Ke'), { target: { value: '2' } });
        fireEvent.change(screen.getByLabelText('Ruang'), { target: { value: 'Lab 1' } });
        fireEvent.submit(screen.getByLabelText('Hari').closest('form')!);

        fireEvent.click(screen.getByRole('button', { name: 'Ubah jadwal Basis Data' }));
        fireEvent.submit(screen.getByLabelText('Hari').closest('form')!);
        fireEvent.click(screen.getByRole('button', { name: 'Ubah jadwal PBO' }));
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Ubah jadwal PBO' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tutup modal jadwal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Ubah jadwal PBO' }));
        fireEvent.submit(screen.getByLabelText('Hari').closest('form')!);

        fireEvent.click(screen.getByRole('button', { name: 'Hapus jadwal PBO' }));
        fireEvent.click(screen.getByRole('button', { name: /Daftar Pengampu/ }));
        fireEvent.click(screen.getByRole('button', { name: 'Hapus pengampu PBO' }));
        fireEvent.click(screen.getByRole('button', { name: /Jadwal Mengajar/ }));

        cleanup();
        renderWithInertia(
            <JadwalIndex pengampu={[]} jadwal={[]} mapel={[]} rombel={[]} guru={[]} tahunAktif={null} />,
            { flash: { sukses: null, error: 'Err' } },
        );
        expect(screen.getByText('Belum ada jadwal mengajar.')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: '+ Tambah Pengampu' }));
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getByRole('button', { name: '+ Tambah Jadwal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getByRole('button', { name: /Daftar Pengampu/ }));
        expect(screen.getByText('Belum ada data pengampu.')).toBeInTheDocument();
    });

    it('menguji PiketIndex dan UpacaraIndex', () => {
        renderWithInertia(
            <PiketIndex
                piket={[{ id: 'pk-1', tanggal: '2026-12-14', guru_id: 'g-1', keterangan: null, guru_nama: 'Hotman' }]}
                guru={[{ id: 'g-1', nama_lengkap: 'Hotman' }]}
                tahunAktif={{ id: 'ta-1', label: '2026/2027' }}
            />,
            { flash: { sukses: 'OK', error: null } },
        );

        fireEvent.click(screen.getByRole('button', { name: '+ Tambah Jadwal Piket' }));
        fireEvent.change(screen.getByLabelText('Tanggal'), { target: { value: '2026-12-15' } });
        fireEvent.change(screen.getByLabelText('Guru Petugas'), { target: { value: 'g-1' } });
        fireEvent.submit(screen.getByLabelText('Tanggal').closest('form')!);

        fireEvent.click(screen.getByRole('button', { name: 'Ubah piket Hotman' }));
        fireEvent.change(screen.getByLabelText('Keterangan'), { target: { value: 'Gerbang' } });
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Ubah piket Hotman' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tutup modal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Ubah piket Hotman' }));
        fireEvent.submit(screen.getByLabelText('Tanggal').closest('form')!);
        fireEvent.click(screen.getByRole('button', { name: 'Hapus piket Hotman' }));

        cleanup();
        renderWithInertia(<PiketIndex piket={[]} guru={[]} tahunAktif={null} />, { flash: { sukses: null, error: 'Err' } });
        expect(screen.getByText('Belum ada jadwal piket.')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: '+ Tambah Jadwal Piket' }));
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));

        cleanup();
        renderWithInertia(
            <UpacaraIndex
                upacara={[{ id: 'u-1', tanggal: '2026-12-14', petugas_guru_id: null, tugas: 'Pembina', keterangan: null, petugas_nama: null }]}
                guru={[{ id: 'g-1', nama_lengkap: 'Hotman' }]}
            />,
            { flash: { sukses: 'OK', error: null } },
        );

        fireEvent.click(screen.getByRole('button', { name: '+ Tambah Jadwal Upacara' }));
        fireEvent.change(screen.getByLabelText('Tanggal'), { target: { value: '2026-12-21' } });
        fireEvent.change(screen.getByLabelText('Tugas'), { target: { value: 'Pemimpin' } });
        fireEvent.change(screen.getByLabelText('Petugas (Guru)'), { target: { value: 'g-1' } });
        fireEvent.change(screen.getByLabelText('Keterangan'), { target: { value: 'Lapangan' } });
        fireEvent.submit(screen.getByLabelText('Tugas').closest('form')!);

        fireEvent.click(screen.getByRole('button', { name: 'Ubah upacara Pembina' }));
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Ubah upacara Pembina' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tutup modal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Ubah upacara Pembina' }));
        fireEvent.submit(screen.getByLabelText('Tugas').closest('form')!);
        fireEvent.click(screen.getByRole('button', { name: 'Hapus upacara Pembina' }));

        cleanup();
        renderWithInertia(<UpacaraIndex upacara={[]} guru={[]} />, { flash: { sukses: null, error: 'Err' } });
        expect(screen.getByText('Belum ada jadwal upacara.')).toBeInTheDocument();
    });
});
