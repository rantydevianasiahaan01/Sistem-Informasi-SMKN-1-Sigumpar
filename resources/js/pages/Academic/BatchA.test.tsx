import { router } from '@inertiajs/react';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import GuruIndex from '@/pages/Academic/Guru/Index';
import KelasIndex from '@/pages/Academic/Kelas/Index';
import MapelIndex from '@/pages/Academic/Mapel/Index';
import SiswaIndex from '@/pages/Academic/Siswa/Index';
import { renderWithInertia } from '@/test/render-with-inertia';

describe('Halaman Tata Usaha Batch A (Kelas, Mapel, Guru, Siswa)', () => {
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

    it('menguji CRUD KelasIndex', () => {
        renderWithInertia(
            <KelasIndex
                kelas={[
                    {
                        id: 'k-1',
                        nama_kelas: 'X TKJ 1',
                        tingkat: 'X',
                        jurusan: null,
                        rombel_id: 'r-1',
                        wali_kelas_guru_id: null,
                        wali_kelas_nama: null,
                    },
                ]}
                guru={[{ id: 'g-1', nama_lengkap: 'Hotman', nip: '123' }]}
                tahunAktif={{ id: 'ta-1', label: '2026/2027' }}
            />,
            { flash: { sukses: 'OK', error: null } },
        );

        fireEvent.change(screen.getByLabelText('Cari kelas'), { target: { value: 'TKJ' } });
        expect(screen.getByText('X TKJ 1')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Tambah Kelas' }));
        fireEvent.change(screen.getByLabelText('Nama Kelas'), { target: { value: 'XI TKJ 1' } });
        fireEvent.change(screen.getByLabelText('Tingkat'), { target: { value: 'XI' } });
        fireEvent.change(screen.getByLabelText('Jurusan'), { target: { value: 'TKJ' } });
        fireEvent.change(screen.getByLabelText('Wali Kelas'), { target: { value: 'g-1' } });
        fireEvent.submit(screen.getByLabelText('Nama Kelas').closest('form')!);

        fireEvent.click(screen.getByRole('button', { name: 'Ubah X TKJ 1' }));
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Ubah X TKJ 1' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tutup modal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Ubah X TKJ 1' }));
        fireEvent.submit(screen.getByLabelText('Nama Kelas').closest('form')!);

        fireEvent.click(screen.getByRole('button', { name: 'Hapus X TKJ 1' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tutup modal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Hapus X TKJ 1' }));
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Hapus X TKJ 1' }));
        fireEvent.click(screen.getByRole('button', { name: 'Hapus' }));

        expect(router.delete).toHaveBeenCalled();
    });

    it('menguji state kosong KelasIndex', () => {
        renderWithInertia(<KelasIndex kelas={[]} guru={[]} tahunAktif={null} />, {
            flash: { sukses: null, error: 'Err' },
        });
        expect(screen.getByText('Belum ada data kelas.')).toBeInTheDocument();
        expect(screen.getByRole('status')).toHaveTextContent('Err');
    });

    it('menguji CRUD MapelIndex', () => {
        renderWithInertia(
            <MapelIndex mapel={[{ id: 'm-1', kode: null, nama_mapel: 'Informatika', kkm: 75 }]} />,
            { flash: { sukses: 'OK', error: null } },
        );

        fireEvent.change(screen.getByLabelText('Cari mata pelajaran'), { target: { value: 'Info' } });
        fireEvent.click(screen.getByRole('button', { name: 'Tambah Mapel' }));
        fireEvent.change(screen.getByLabelText('Kode'), { target: { value: 'INF' } });
        fireEvent.change(screen.getByLabelText('Nama Mata Pelajaran'), { target: { value: 'INF' } });
        fireEvent.change(screen.getByLabelText('KKM'), { target: { value: '80' } });
        fireEvent.submit(screen.getByLabelText('Nama Mata Pelajaran').closest('form')!);

        fireEvent.click(screen.getByRole('button', { name: 'Ubah Informatika' }));
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Ubah Informatika' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tutup modal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Ubah Informatika' }));
        fireEvent.submit(screen.getByLabelText('Nama Mata Pelajaran').closest('form')!);

        fireEvent.click(screen.getByRole('button', { name: 'Hapus Informatika' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tutup modal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Hapus Informatika' }));
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Hapus Informatika' }));
        fireEvent.click(screen.getByRole('button', { name: 'Hapus' }));
    });

    it('menguji state kosong MapelIndex', () => {
        renderWithInertia(<MapelIndex mapel={[]} />, { flash: { sukses: null, error: 'Err' } });
        expect(screen.getByText('Belum ada data mata pelajaran.')).toBeInTheDocument();
    });

    it('menguji CRUD GuruIndex & buat akun', () => {
        renderWithInertia(
            <GuruIndex
                guru={[
                    {
                        id: 'g-1',
                        nip: null,
                        nama_lengkap: 'Hotman',
                        email: null,
                        no_telepon: null,
                        jabatan: null,
                    },
                ]}
                akunPerGuru={{
                    'g-1': [
                        {
                            id: 'u-1',
                            guru_id: 'g-1',
                            username: 'guru.demo',
                            role_id: 'r-1',
                            role_nama: 'guru-mapel',
                            role_label: 'Guru Mapel',
                            is_aktif: true,
                            peran: [
                                { id: 'r-1', nama: 'guru-mapel', label: 'Guru Mapel' },
                                { id: 'r-2', nama: 'wali-kelas', label: 'Wali Kelas' },
                            ],
                        },
                        {
                            id: 'u-2',
                            guru_id: 'g-1',
                            username: 'guru.lama',
                            role_id: 'r-1',
                            role_nama: 'guru-mapel',
                            role_label: 'Guru Mapel',
                            is_aktif: true,
                        },
                        {
                            id: 'u-3',
                            guru_id: 'g-1',
                            username: 'guru.tanpa.id',
                            role_nama: 'guru-mapel',
                            role_label: 'Guru Mapel',
                            is_aktif: false,
                        },
                    ],
                }}
                roles={[
                    { id: 'r-1', nama: 'guru-mapel', label: 'Guru Mapel' },
                    { id: 'r-2', nama: 'wali-kelas', label: 'Wali Kelas' },
                ]}
            />,
            { flash: { sukses: 'OK', error: null } },
        );

        fireEvent.change(screen.getByLabelText('Cari guru'), { target: { value: 'Hot' } });
        fireEvent.click(screen.getByRole('button', { name: 'Tambah Guru' }));
        fireEvent.change(screen.getByLabelText('NIP'), { target: { value: '123' } });
        fireEvent.change(screen.getByLabelText('Nama Lengkap'), { target: { value: 'Baru' } });
        fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@b.c' } });
        fireEvent.change(screen.getByLabelText('No. Telepon'), { target: { value: '081' } });
        fireEvent.change(screen.getByLabelText('Jabatan'), { target: { value: 'Guru' } });
        fireEvent.submit(screen.getByLabelText('Nama Lengkap').closest('form')!);

        fireEvent.click(screen.getByRole('button', { name: 'Ubah Hotman' }));
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Ubah Hotman' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tutup modal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Ubah Hotman' }));
        fireEvent.submit(screen.getByLabelText('Nama Lengkap').closest('form')!);

        fireEvent.click(screen.getByRole('button', { name: 'Buat akun Hotman' }));
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Buat akun Hotman' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tutup modal akun' }));
        fireEvent.click(screen.getByRole('button', { name: 'Buat akun Hotman' }));
        fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'hotman.2' } });
        // K-30: centang peran kedua, lalu lepas peran pertama (yang kedua jadi utama)
        fireEvent.click(screen.getByLabelText(/^Wali Kelas/));
        fireEvent.click(screen.getByLabelText(/^Guru Mapel/));
        fireEvent.change(screen.getByLabelText(/Password Awal/), { target: { value: 'Rahasia#1' } });
        fireEvent.submit(screen.getByLabelText('Username').closest('form')!);

        // Ubah peran akun yang sudah ada (data dengan dan tanpa daftar `peran`)
        expect(screen.getByRole('button', { name: 'Ubah peran guru.demo' })).toHaveTextContent('Guru Mapel, Wali Kelas');
        fireEvent.click(screen.getByRole('button', { name: 'Ubah peran guru.demo' }));
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Ubah peran guru.demo' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tutup modal peran' }));
        fireEvent.click(screen.getByRole('button', { name: 'Ubah peran guru.lama' }));
        expect(screen.getByRole('button', { name: 'Simpan Peran' })).toBeEnabled();
        fireEvent.click(screen.getByLabelText(/^Guru Mapel/));
        expect(screen.getByRole('button', { name: 'Simpan Peran' })).toBeDisabled();
        fireEvent.click(screen.getByLabelText(/^Wali Kelas/));
        fireEvent.submit(screen.getByLabelText(/^Wali Kelas/).closest('form')!);

        fireEvent.click(screen.getByRole('button', { name: 'Hapus Hotman' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tutup modal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Hapus Hotman' }));
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Hapus Hotman' }));
        fireEvent.click(screen.getByRole('button', { name: 'Hapus' }));
    });

    it('menguji state kosong GuruIndex', () => {
        renderWithInertia(
            <GuruIndex
                guru={[
                    {
                        id: 'g-2',
                        nip: '222',
                        nama_lengkap: 'Tanpa Akun',
                        email: null,
                        no_telepon: null,
                        jabatan: null,
                    },
                ]}
                akunPerGuru={{}}
                roles={[]}
            />,
            { flash: { sukses: null, error: 'Err' } },
        );
        expect(screen.getByText('Belum ada akun')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Cari guru'), { target: { value: 'zzz' } });
        expect(screen.getByText('Belum ada data guru.')).toBeInTheDocument();
    });

    it('menguji CRUD SiswaIndex', () => {
        renderWithInertia(
            <SiswaIndex
                siswa={[
                    {
                        id: 's-1',
                        nisn: '001',
                        nama_lengkap: 'Andreas',
                        jenis_kelamin: null,
                        kelas_tahun_ajaran_id: null,
                        status_rombel: null,
                        nama_kelas: null,
                    },
                ]}
                rombel={[{ id: 'r-1', nama_kelas: 'X TKJ 1', tingkat: 'X' }]}
            />,
            { flash: { sukses: 'OK', error: null } },
        );

        fireEvent.change(screen.getByLabelText('Cari siswa'), { target: { value: '001' } });
        fireEvent.click(screen.getByRole('button', { name: 'Tambah Siswa' }));
        fireEvent.change(screen.getByLabelText('NISN'), { target: { value: '002' } });
        fireEvent.change(screen.getByLabelText('Nama Lengkap'), { target: { value: 'Debora' } });
        fireEvent.change(screen.getByLabelText('Jenis Kelamin'), { target: { value: 'P' } });
        fireEvent.change(screen.getByLabelText('Kelas (Rombel)'), { target: { value: 'r-1' } });
        fireEvent.submit(screen.getByLabelText('NISN').closest('form')!);

        fireEvent.click(screen.getByRole('button', { name: 'Ubah Andreas' }));
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Ubah Andreas' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tutup modal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Ubah Andreas' }));
        fireEvent.submit(screen.getByLabelText('NISN').closest('form')!);

        fireEvent.click(screen.getByRole('button', { name: 'Hapus Andreas' }));
        fireEvent.click(screen.getByRole('button', { name: 'Tutup modal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Hapus Andreas' }));
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Hapus Andreas' }));
        fireEvent.click(screen.getByRole('button', { name: 'Hapus' }));
    });

    it('menguji state kosong SiswaIndex', () => {
        renderWithInertia(<SiswaIndex siswa={[]} rombel={[]} />, {
            flash: { sukses: null, error: 'Err' },
        });
        expect(screen.getByText('Belum ada data siswa.')).toBeInTheDocument();
    });
});
