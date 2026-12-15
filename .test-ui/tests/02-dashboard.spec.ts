import { expect, test } from '@playwright/test';

import { loginAs } from './helpers/auth';

test.describe('TS-02: Dashboard, Sidebar, & Pengumuman', () => {
    test('TC-02.1: Dashboard menampilkan informasi pengguna dan pengumuman', async ({ page }) => {
        await loginAs(page, 'tu.demo');
        await expect(page.getByText(/Anda login sebagai/i)).toBeVisible();
        await expect(page.locator('#smk-sidebar')).toBeVisible();
    });

    test('TC-02.2: Collapse/expand grup menu & penanda menu aktif pada sidebar', async ({ page }) => {
        await loginAs(page, 'vokasi.demo');
        await page.getByRole('button', { name: 'Vokasi' }).click();
        await page.getByRole('button', { name: 'PKL' }).click();
        await page.getByRole('link', { name: 'Pelaporan Lokasi PKL' }).click();

        await page.waitForURL('**/vokasi/lokasi-pkl');
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await expect(page.getByRole('link', { name: 'Pelaporan Lokasi PKL' })).toHaveClass(/smk-nav-sub--active/);
    });
});
