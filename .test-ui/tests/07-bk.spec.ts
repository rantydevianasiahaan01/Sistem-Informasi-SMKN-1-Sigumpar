import { expect, test } from '@playwright/test';

import { loginAs } from './helpers/auth';

test.describe('TS-07: Bimbingan Konseling', () => {
    test.beforeEach(async ({ page }) => {
        await loginAs(page, 'bk.demo');
    });

    test('TC-07.1 - TC-07.3: Pemanggilan, Pendampingan, & Pengembalian Siswa', async ({ page }) => {
        for (const path of ['/bk/pemanggilan', '/bk/pendampingan', '/bk/pengembalian']) {
            await page.goto(path);
            await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        }
    });
});
