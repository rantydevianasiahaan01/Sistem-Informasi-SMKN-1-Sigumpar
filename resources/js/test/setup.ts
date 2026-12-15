import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// findBy*/waitFor menunggu sampai 5 dtk (bawaan 1 dtk) supaya tidak gagal saat laptop sibuk.
configure({ asyncUtilTimeout: 5_000 });

/**
 * Bersihkan DOM dan stub global yang ada di browser tapi tidak ada di jsdom.
 */
afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

// jsdom tak mengimplementasikan matchMedia, tapi beberapa komponen UI memakainya.
if (!window.matchMedia) {
    window.matchMedia = (query: string): MediaQueryList =>
        ({
            matches: false,
            media: query,
            onchange: null,
            addListener: () => {},
            removeListener: () => {},
            addEventListener: () => {},
            removeEventListener: () => {},
            dispatchEvent: () => false,
        }) as MediaQueryList;
}
