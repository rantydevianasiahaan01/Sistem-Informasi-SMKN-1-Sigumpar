import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import laravel from 'laravel-vite-plugin';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
    plugins: [
        // Plugin Laravel menolak berjalan di CI kecuali untuk build; Vitest tidak memerlukannya.
        ...(process.env.VITEST
            ? []
            : [
                  laravel({
                      input: ['resources/css/app.css', 'resources/js/app.tsx'],
                      refresh: true,
                  }),
              ]),
        react(),
        tailwindcss(),
    ],
    resolve: {
        alias: {
            '@': path.resolve(__dirname, 'resources/js'),
        },
    },
    build: {
        rollupOptions: {
            output: {
                manualChunks: {
                    vendor: ['react', 'react-dom', '@inertiajs/react'],
                    icons: ['lucide-react', 'react-hot-toast'],
                },
            },
        },
    },
    server: {
        host: 'localhost',
        port: Number(process.env.VITE_PORT ?? 5173),
        hmr: {
            host: 'localhost',
        },
        watch: {
            ignored: ['**/storage/framework/views/**', '**/_legacy_source/**'],
        },
    },
    test: {
        globals: true,
        environment: 'jsdom',
        setupFiles: ['resources/js/test/setup.ts'],
        // Laptop pengembang menjalankan banyak berkas tes sekaligus; 5 dtk bawaan terlalu ketat.
        testTimeout: 30_000,
        include: ['resources/js/**/*.{test,spec}.{ts,tsx}'],
        coverage: {
            provider: 'v8',
            reporter: ['text', 'html', 'lcov'],
            include: ['resources/js/**/*.{ts,tsx}'],
            exclude: [
                'resources/js/test/**',
                'resources/js/types/**',
                'resources/js/app.tsx',
                'resources/js/main.tsx',
                'resources/js/ssr.tsx',
                'resources/js/**/*.d.ts',
            ],
            thresholds: {
                lines: 100,
                functions: 100,
                branches: 100,
                statements: 100,
            },
        },
    },
});
