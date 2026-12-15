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
                <Toaster position="top-right" />
            </>,
        );
    },

    progress: {
        color: '#0f766e',
    },
});
