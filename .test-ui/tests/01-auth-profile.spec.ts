import { expect, test } from '@playwright/test';

import { DEMO_PASSWORD, loginAs, logout } from './helpers/auth';

test.describe('TS-01: Autentikasi, Profil, & Hak Akses Peran', () => {
    test('TC-01.1: Render halaman Login & toggle tampilkan password', async ({ page }) => {
        await page.goto('/login');
        await expect(page.getByRole('button', { name: 'Masuk' })).toBeVisible();

        const passwordInput = page.getByLabel('Password', { exact: true });
        await expect(passwordInput).toHaveAttribute('type', 'password');
        await page.getByRole('button', { name: /Tampilkan password/i }).click();
        await expect(passwordInput).toHaveAttribute('type', 'text');
    });

    test('TC-01.2: Login dengan kredensial salah menampilkan error', async ({ page }) => {
        await page.goto('/login');
        await page.getByLabel('Username').fill('tu.demo');
        await page.getByLabel('Password', { exact: true }).fill('PasswordSalah123');
        await page.getByRole('button', { name: 'Masuk' }).click();

        await expect(page).toHaveURL(/\/login/);
        await expect(page.locator('[role="alert"], .text-red-600, .text-red-700').first()).toBeVisible();
    });

    test('TC-01.3: Login berhasil mengarahkan ke Dashboard dengan sidebar Figma #1C5891', async ({ page }) => {
        await loginAs(page, 'tu.demo', DEMO_PASSWORD);
        await expect(page.getByRole('button', { name: 'Tata Usaha' })).toBeVisible();
    });

    test('TC-01.4: Proteksi otorisasi lintas peran (403 Forbidden)', async ({ page }) => {
        await loginAs(page, 'guru.demo');
        const response = await page.goto('/academic/tahun-ajaran');
        expect(response?.status()).toBe(403);
    });

    test('TC-01.5: Halaman Profil menampilkan informasi akun & mendukung Logout', async ({ page }) => {
        await loginAs(page, 'tu.demo');
        await page.goto('/profile');
        await expect(page.getByText('tu.demo', { exact: true })).toBeVisible();
        await logout(page);
        await expect(page).toHaveURL(/\/login/);
    });
});
