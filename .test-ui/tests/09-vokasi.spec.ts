import { expect, test } from '@playwright/test';

import { loginAs } from './helpers/auth';

test.describe('TS-09: Koordinator Vokasi — PKL & UKK', () => {
    test.beforeEach(async ({ page }) => {
        await loginAs(page, 'vokasi.demo');
    });

    test('TC-09.1: Seluruh halaman PKL tampil tanpa error', async ({ page }) => {
        for (const path of ['/vokasi/lokasi-pkl', '/vokasi/progres-pkl', '/vokasi/nilai-pkl', '/vokasi/perpindahan-pkl']) {
            await page.goto(path);
            await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        }
    });

    test('TC-09.2: Seluruh halaman UKK tampil tanpa error', async ({ page }) => {
        for (const path of ['/vokasi/soal-ukk', '/vokasi/progres-ukk', '/vokasi/nilai-ukk', '/vokasi/sertifikat-ukk']) {
            await page.goto(path);
            await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        }
    });
});
