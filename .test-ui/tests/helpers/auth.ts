import { expect, type Page } from '@playwright/test';

export const DEMO_PASSWORD = process.env.PLAYWRIGHT_DEMO_PASSWORD ?? 'Sigumpar#2026';

export async function loginAs(page: Page, username: string, password = DEMO_PASSWORD): Promise<void> {
    await page.goto('/login');
    await page.getByLabel('Username').fill(username);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Masuk' }).click();
    await page.waitForURL((url) => url.pathname === '/');
    await expect(page.locator('#smk-sidebar')).toBeVisible();
}

export async function logout(page: Page): Promise<void> {
    await page.getByRole('button', { name: 'Logout' }).click();
    await page.waitForURL((url) => url.pathname === '/login');
}
