import { router } from '@inertiajs/react';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import ProfileIndex, { type GuruProfil } from '@/pages/Profile/Index';
import { renderWithInertia } from '@/test/render-with-inertia';

const GURU_DEMO: GuruProfil = {
    id: 'guru-1',
    nip: 'DEMO-0003',
    nama_lengkap: 'Hotman Pardede',
    email: 'hotman@demo.local',
    no_telepon: '08123456789',
    jabatan: 'Guru',
    mata_pelajaran: 'Basis Data, Pemrograman Web',
};

describe('Halaman Profil Saya', () => {
    beforeEach(() => {
        vi.spyOn(router, 'post').mockImplementation((_url, _data, options) => {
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

    it('menampilkan informasi akun, data kepegawaian, foto profil, dan aksi ubah/hapus foto serta keluar', () => {
        renderWithInertia(<ProfileIndex guru={GURU_DEMO} />, {
            auth: {
                user: {
                    id: 'u-1',
                    username: 'guru.demo',
                    nama_lengkap: 'Hotman Pardede',
                    email: 'hotman@demo.local',
                    foto_profil: '/storage/profil/foto.jpg',
                    peran: ['guru-mapel'],
                    guru_id: 'guru-1',
                },
            },
        });

        expect(screen.getByText('DEMO-0003')).toBeInTheDocument();
        expect(screen.getByText('Basis Data, Pemrograman Web')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Ubah Foto' }));
        const inputFile = screen.getByLabelText('Pilih foto profil') as HTMLInputElement;
        fireEvent.change(inputFile, { target: { files: [] } });

        const file = new File(['abc'], 'avatar.png', { type: 'image/png' });
        fireEvent.change(inputFile, { target: { files: [file] } });
        expect(router.post).toHaveBeenCalledWith(
            '/profile/foto',
            { foto: file },
            expect.objectContaining({ forceFormData: true }),
        );

        fireEvent.click(screen.getByRole('button', { name: 'Hapus foto' }));
        expect(router.delete).toHaveBeenCalledWith('/profile/foto', expect.any(Object));

        fireEvent.click(screen.getByRole('button', { name: 'Keluar' }));
        expect(router.post).toHaveBeenCalledWith('/logout');
    });

    it('menangani validasi password, toggle tampilkan password, dan fallback guest', () => {
        renderWithInertia(<ProfileIndex guru={null} />, {
            errors: { password_lama: 'Password lama salah.' } as never,
        });

        expect(screen.getByRole('alert')).toHaveTextContent('Password lama salah.');

        const lama = screen.getByLabelText('Password Lama') as HTMLInputElement;
        const baru = screen.getByLabelText('Password Baru');
        const konfirmasi = screen.getByLabelText('Konfirmasi Password Baru');

        fireEvent.click(screen.getByRole('button', { name: /Tampilkan password/i }));
        expect(lama.type).toBe('text');
        fireEvent.click(screen.getByRole('button', { name: /Sembunyikan password/i }));
        expect(lama.type).toBe('password');

        fireEvent.change(lama, { target: { value: 'Lama#123' } });
        fireEvent.change(baru, { target: { value: 'Baru#1234' } });
        fireEvent.change(konfirmasi, { target: { value: 'Beda#1234' } });
        fireEvent.submit(lama.closest('form')!);
        expect(router.post).not.toHaveBeenCalled();

        fireEvent.change(konfirmasi, { target: { value: 'Baru#1234' } });
        fireEvent.submit(lama.closest('form')!);
        expect(router.post).toHaveBeenCalled();

        vi.mocked(router.post).mockImplementation((_url, _data, options) => {
            act(() => (options as { onStart?: (v: unknown) => void } | undefined)?.onStart?.({}));
        });
        fireEvent.submit(lama.closest('form')!);
        expect(screen.getByRole('button', { name: 'Menyimpan...' })).toBeDisabled();
    });
});
