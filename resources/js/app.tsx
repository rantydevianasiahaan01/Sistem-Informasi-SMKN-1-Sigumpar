import { createInertiaApp } from '@inertiajs/react';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import { createRoot } from 'react-dom/client';
import { Toaster } from 'react-hot-toast';

const appName = 'SMKN 1 Sigumpar';
const pages = import.meta.glob(['./pages/**/*.tsx', '!./pages/**/*.test.tsx']);

createInertiaApp({
    title: (title) => title || appName,

    resolve: (name) => resolvePageComponent(`./pages/${name}.tsx`, pages),

    setup({ el, App, props }) {
        createRoot(el).render(
            <>
                <App {...props} />
                {/* Gaya notifikasi sama dengan sistem lama. */}
                <Toaster
                    position="top-center"
                    reverseOrder={false}
                    toastOptions={{
                        style: {
                            padding: '16px 24px',
                            fontSize: '14px',
                            maxWidth: '560px',
                            fontWeight: '600',
                            borderRadius: '10px',
                            color: '#0f2236',
                            background: '#ffffff',
                            border: '1px solid #dde6ef',
                            boxShadow: '0 8px 32px rgba(27,89,140,0.12)',
                        },
                        success: { duration: 3000 },
                        error: { duration: 4000 },
                    }}
                />
            </>,
        );
    },

    progress: {
        color: '#0f4f86',
    },
});
