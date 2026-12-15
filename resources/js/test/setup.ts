import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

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
