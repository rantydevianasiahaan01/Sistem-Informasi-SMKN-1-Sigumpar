import { render, type RenderOptions, type RenderResult } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { App as InertiaApp } from '@inertiajs/react';
import type { ErrorBag, Errors, Page } from '@inertiajs/core';

import type { SharedProps } from '@/types';

/**
 * Halaman Inertia memakai `Head` dan `usePage`, yang keduanya membutuhkan
 * context dari Inertia. Tanpa pembungkus, komponen gagal saat
 * `headManager.createProvider()` dipanggil.
 *
 * Fungsi ini merender komponen di dalam Inertia App dengan props minimal
 * sehingga uji bisa fokus pada perilaku komponennya.
 */
export function renderWithInertia(
    ui: ReactNode,
    props: Partial<SharedProps> = {},
    options: RenderOptions & { url?: string } = {},
): RenderResult {
    const { url = '/', ...renderOptions } = options;
    const initialPage: Page<SharedProps> = {
        component: 'Test',
        props: {
            auth: { user: null },
            flash: { sukses: null, error: null },
            errors: {} as Errors & ErrorBag,
            ...props,
        },
        url,
        version: null,
        clearHistory: false,
        encryptHistory: false,
        flash: {},
        rememberedState: {},
        deferredProps: {},
        mergeProps: [],
    };

    function Wrapper({ children }: { children?: ReactNode }) {
        // `initialComponent` yang dipakai App Inertia untuk menentukan apa
        // yang dirender. Props halaman diteruskan lewat children, jadi komponen
        // yang diuji tetap memakai props miliknya sendiri.
        return createElement(InertiaApp, {
            initialPage,
            initialComponent: () => children ?? null,
            resolveComponent: () => () => children ?? null,
        });
    }

    return render(ui, { wrapper: Wrapper, ...renderOptions });
}
