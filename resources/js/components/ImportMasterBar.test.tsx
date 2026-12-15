import { router } from '@inertiajs/react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import ImportMasterBar from '@/components/ImportMasterBar';

describe('ImportMasterBar', () => {
    beforeEach(() => {
        vi.spyOn(router, 'post').mockImplementation((_url, _data, opts) => {
            (opts as { onSuccess?: () => void } | undefined)?.onSuccess?.();
        });
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it('menampilkan tautan template dan mengunggah berkas impor', () => {
        render(<ImportMasterBar entitas="siswa" />);

        expect(screen.getByRole('link', { name: 'Template Excel (.xlsx)' })).toHaveAttribute(
            'href',
            '/academic/siswa/template?format=xlsx',
        );
        expect(screen.getByRole('link', { name: 'Template JSON (.json)' })).toHaveAttribute(
            'href',
            '/academic/siswa/template?format=json',
        );

        const input = screen.getByLabelText('Unggah berkas siswa');
        fireEvent.submit(input.closest('form')!);
        expect(router.post).not.toHaveBeenCalled();

        const file = new File(['[]'], 'siswa.json', { type: 'application/json' });
        fireEvent.change(input, { target: { files: [] } });
        fireEvent.change(input, { target: { files: [file] } });
        fireEvent.submit(input.closest('form')!);
        expect(router.post).toHaveBeenCalledWith(
            '/academic/siswa/import',
            { file },
            expect.objectContaining({ forceFormData: true }),
        );
    });
});
