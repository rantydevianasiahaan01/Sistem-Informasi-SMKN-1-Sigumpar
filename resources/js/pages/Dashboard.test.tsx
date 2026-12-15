import { router } from '@inertiajs/react';
import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import AppLayout from '@/layouts/AppLayout';
import Dashboard, { type PengumumanItem } from '@/pages/Dashboard';
import { renderWithInertia } from '@/test/render-with-inertia';
import type { AuthUser, Peran } from '@/types';

function buatPengumuman(jumlah: number): PengumumanItem[] {
    return Array.from({ length: jumlah }, (_, i) => ({
        id: `p${i + 1}`,
        judul: `Pengumuman ${i + 1}`,
        isi: i === 0 ? null : `Isi pengumuman nomor ${i + 1}`,
        tanggal: i === 0 ? null : '2026-12-14',
    }));
}

function buatUser(peran: Peran[], overrides: Partial<AuthUser> = {}): AuthUser {
    return {
        id: 'user-1',
        username: 'demo.user',
        nama_lengkap: 'Budi Santoso',
        email: 'budi@demo.local',
        foto_profil: null,
        peran,
        guru_id: 1,
        ...overrides,
    };
}

describe('Halaman Dashboard & Hak Akses Peran', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-12-14T08:30:00'));
        vi.spyOn(router, 'post').mockImplementation(() => {});
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.useRealTimers();
    });

    it('menampilkan kartu selamat datang, foto profil, jam langsung, dan pengumuman kosong', () => {
        renderWithInertia(
            <Dashboard
                nama="Sistem Informasi SMKN 1 Sigumpar"
                namaPengguna="Budi Santoso"
                labelPeran="Guru Mata Pelajaran"
                fotoUrl="/images/avatar.jpg"
            />,
        );

        expect(screen.getAllByText('Budi Santoso').length).toBeGreaterThan(0);
        expect(screen.getAllByAltText('Foto profil Budi Santoso')).toHaveLength(2);
        expect(screen.getByText('08:30:00')).toBeInTheDocument();

        act(() => {
            vi.advanceTimersByTime(1000);
        });
        expect(screen.getByText('08:30:01')).toBeInTheDocument();

        expect(screen.getByText('Belum ada pengumuman aktif saat ini.')).toBeInTheDocument();
    });

    it('menampilkan nama default "Pengguna" bila nama kosong dan tanpa menu peran saat guest', () => {
        renderWithInertia(
            <Dashboard nama="Sistem Informasi SMKN 1 Sigumpar" namaPengguna={null} />,
        );

        expect(screen.getAllByText('Pengguna').length).toBeGreaterThan(0);
        expect(screen.getAllByText('P').length).toBeGreaterThan(0);
        expect(screen.queryByRole('button', { name: 'Tata Usaha' })).not.toBeInTheDocument();
    });

    it('menampilkan daftar pengumuman dan mendukung paginasi', () => {
        renderWithInertia(
            <Dashboard
                nama="Sistem Informasi SMKN 1 Sigumpar"
                namaPengguna="Budi Santoso"
                pengumuman={buatPengumuman(10)}
            />,
        );

        expect(screen.getByText('10 pengumuman')).toBeInTheDocument();
        expect(screen.getByText('Pengumuman 1')).toBeInTheDocument();
        const kunjungi = vi.spyOn(router, 'visit').mockImplementation(() => {});
        fireEvent.click(screen.getByText('Pengumuman 1'));
        expect(kunjungi).toHaveBeenCalledWith('/pengumuman/p1');
        fireEvent.keyDown(screen.getByText('Pengumuman 2').closest('[role="link"]')!, { key: 'Enter' });
        expect(kunjungi).toHaveBeenLastCalledWith('/pengumuman/p2');
        fireEvent.keyDown(screen.getByText('Pengumuman 2').closest('[role="link"]')!, { key: 'Tab' });
        expect(kunjungi).toHaveBeenCalledTimes(2);
        expect(screen.queryByText('Pengumuman 9')).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Selanjutnya →' }));
        expect(screen.getByText('Pengumuman 9')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: '1' }));
        expect(screen.getByText('Pengumuman 1')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: '2' }));
        fireEvent.click(screen.getByRole('button', { name: '← Sebelumnya' }));
        expect(screen.getByText('Pengumuman 1')).toBeInTheDocument();
    });

    it('dapat membuka dan menutup sidebar dari toolbar dan overlay mobile', () => {
        renderWithInertia(
            <Dashboard nama="Sistem Informasi SMKN 1 Sigumpar" namaPengguna="Budi Santoso" />,
        );

        const toggleButtons = screen.getAllByRole('button', { name: 'Tutup sidebar' });
        fireEvent.click(toggleButtons[1]!);
        expect(screen.getAllByRole('button', { name: 'Buka sidebar' })).toHaveLength(2);

        const mobileToggle = screen.getAllByRole('button', { name: 'Buka sidebar' })[0]!;
        fireEvent.click(mobileToggle);

        const overlay = screen.getByTestId('sidebar-overlay');
        fireEvent.click(overlay);
        expect(screen.queryByTestId('sidebar-overlay')).not.toBeInTheDocument();
    });

    it('menampilkan menu sidebar sesuai peran dan mendukung sub-dropdown Vokasi', () => {
        renderWithInertia(
            <Dashboard nama="Sistem Informasi SMKN 1 Sigumpar" namaPengguna={null} />,
            {
                auth: {
                    user: buatUser(['vokasi', 'tata-usaha'], {
                        nama_lengkap: 'Juniar Manurung',
                    }),
                },
            },
        );

        expect(screen.getByRole('button', { name: 'Vokasi' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Tata Usaha' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'BK' })).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Vokasi' }));
        fireEvent.click(screen.getByRole('button', { name: 'PKL' }));
        expect(screen.getByText('Pelaporan Lokasi PKL')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Tata Usaha' }));
        expect(screen.getByText('Tahun Ajaran')).toBeInTheDocument();
    });

    it('menandai tautan aktif dan memakai fallback props di AppLayout', () => {
        renderWithInertia(
            <AppLayout>
                <div>Konten Halaman</div>
            </AppLayout>,
            {
                auth: {
                    user: buatUser(['tata-usaha'], {
                        nama_lengkap: 'Staf TU',
                        foto_profil: '/images/tu.jpg',
                    }),
                },
            },
            { url: '/academic/tahun-ajaran' },
        );

        const activeLink = screen.getByRole('link', { name: 'Tahun Ajaran' });
        expect(activeLink.className).toContain('smk-nav-sub--active');
        expect(screen.getByText('Konten Halaman')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Logout' }));
    });

    it('otomatis membuka collapse parent dan sub-dropdown Vokasi saat mengakses sub-menu', () => {
        renderWithInertia(
            <AppLayout>
                <div>PKL</div>
            </AppLayout>,
            {
                auth: { user: buatUser(['vokasi']) },
            },
            { url: '/vokasi/lokasi-pkl' },
        );

        const activePkl = screen.getByRole('link', { name: 'Pelaporan Lokasi PKL' });
        expect(activePkl.className).toContain('smk-nav-sub--active');
    });

    it('memakai fallback default di AppLayout saat user guest tanpa props dan menandai profil aktif', () => {
        renderWithInertia(
            <AppLayout>
                <div>Tamu</div>
            </AppLayout>,
            {},
            { url: '/profile' },
        );

        expect(screen.getAllByText('Pengguna').length).toBeGreaterThan(0);
        expect(screen.getByText('Tamu')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Pengguna/i }).className).toContain(
            'smk-user-profile--active',
        );
    });

    it('tidak menampilkan breadcrumb jika path tidak cocok dengan menu manapun', () => {
        renderWithInertia(
            <AppLayout>
                <div>Lainnya</div>
            </AppLayout>,
            {},
            { url: '/pengumuman/123' },
        );
        expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).not.toBeInTheDocument();
    });
});
