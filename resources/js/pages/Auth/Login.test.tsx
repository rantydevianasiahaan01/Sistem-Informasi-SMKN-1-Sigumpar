import { router } from '@inertiajs/react';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import GantiPassword from '@/pages/Auth/GantiPassword';
import Login from '@/pages/Auth/Login';
import { renderWithInertia } from '@/test/render-with-inertia';

describe('Halaman Login & Ganti Password', () => {
    beforeEach(() => {
        vi.spyOn(router, 'visit').mockImplementation(() => {});
        vi.spyOn(router, 'post').mockImplementation(() => {});
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it('merender form login, toggle tampilkan password, dan submit', () => {
        renderWithInertia(<Login />);

        const usernameInput = screen.getByLabelText('Username') as HTMLInputElement;
        const passwordInput = screen.getByLabelText('Password') as HTMLInputElement;

        fireEvent.change(usernameInput, { target: { value: 'tu.demo' } });
        fireEvent.change(passwordInput, { target: { value: 'Sigumpar#2026' } });
        expect(passwordInput.type).toBe('password');

        fireEvent.click(screen.getByRole('button', { name: /Tampilkan password/i }));
        expect(passwordInput.type).toBe('text');

        fireEvent.submit(usernameInput.closest('form')!);
        expect(router.post).toHaveBeenCalled();
    });

    it('menampilkan label proses saat login dan ganti password dikirim', () => {
        vi.mocked(router.post).mockImplementation((_url, _data, options) => {
            act(() => (options as { onStart?: (v: unknown) => void } | undefined)?.onStart?.({}));
        });
        renderWithInertia(<Login />);
        fireEvent.submit(screen.getByLabelText('Username').closest('form')!);
        expect(screen.getByRole('button', { name: 'Memproses...' })).toBeDisabled();
        cleanup();

        renderWithInertia(<GantiPassword />);
        fireEvent.submit(screen.getByLabelText('Password Baru').closest('form')!);
        expect(screen.getByRole('button', { name: 'Menyimpan...' })).toBeDisabled();
    });

    it('menampilkan alert galat pada Login dan submit GantiPassword', () => {
        renderWithInertia(<Login />, {
            errors: { username: 'Username atau password salah.' } as never,
        });
        expect(screen.getByRole('alert')).toHaveTextContent('Username atau password salah.');
    });

    it('merender GantiPassword tanpa galat', () => {
        renderWithInertia(<GantiPassword />);
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('merender GantiPassword dengan galat dan submit', () => {
        renderWithInertia(<GantiPassword />, {
            errors: { password_lama: 'Password lama tidak sesuai.' } as never,
        });
        expect(screen.getByText(/password sementara dari tata usaha/)).toBeInTheDocument();
        expect(screen.getByText('Password lama tidak sesuai.')).toBeInTheDocument();

        const lama = screen.getByLabelText('Password Saat Ini');
        const baru = screen.getByLabelText('Password Baru');
        const ulang = screen.getByLabelText('Ulangi Password Baru');

        fireEvent.change(lama, { target: { value: 'lama' } });
        fireEvent.change(baru, { target: { value: 'Baru#1234' } });
        fireEvent.change(ulang, { target: { value: 'Baru#1234' } });
        fireEvent.submit(lama.closest('form')!);
        expect(router.post).toHaveBeenCalled();
    });
});
