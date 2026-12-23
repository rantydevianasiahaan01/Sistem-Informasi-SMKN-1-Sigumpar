import { defineConfig } from '@playwright/test';

/**
 * Konfigurasi KHUSUS test API (BB-API-001 s/d BB-API-065).
 * Jalankan: npx playwright test -c playwright.api.config.ts
 * Test UI tetap memakai playwright.config.ts (folder ./tests).
 */
export default defineConfig({
    testDir: './tests-api',
    fullyParallel: false,
    workers: 1,
    retries: 0,
    timeout: 60_000,
    // Pengaman: berhenti bila aplikasi tidak terhubung ke database DEMO.
    globalSetup: './tests-api/helpers/global-setup.ts',
    reporter: [['list'], ['html', { open: 'never', outputFolder: './playwright-report-api' }]],
    outputDir: './test-results-api',
    use: {
        baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:7101',
        extraHTTPHeaders: { Accept: 'application/json' },
    },
});
