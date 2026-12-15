import { useEffect, useRef, useState } from 'react';
import { FileDown, FileUp, MoreVertical, Plus } from 'lucide-react';

import ImportExcelModal, { type ImportProps } from '@/features/bersama/ImportExcelModal';

interface MenuAksiProps {
    onExport: () => void;
    exportDisabled: boolean;
    /** Dipanggil bila Import belum tersedia untuk halaman ini (mis. menampilkan toast). */
    onImportUnavailable?: () => void;
    /** Bila diisi, Import membuka modal unggah Excel + unduh template. */
    importProps?: ImportProps;
    /** Item "Tambah" di urutan pertama, seperti PageActionsMenu lama (opsional). */
    tambahLabel?: string;
    onTambah?: () => void;
}

/** Menu Aksi (titik tiga vertikal): Tambah, Import Excel, dan Export Excel, seperti PageActionsMenu lama. */
export default function MenuAksi({ onExport, exportDisabled, onImportUnavailable, importProps, tambahLabel = 'Tambah', onTambah }: MenuAksiProps) {
    const [open, setOpen] = useState(false);
    const [importOpen, setImportOpen] = useState(false);
    const rootRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return undefined;
        const onDoc = (e: MouseEvent) => {
            if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
        };
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setOpen(false);
        };
        document.addEventListener('mousedown', onDoc);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('mousedown', onDoc);
            document.removeEventListener('keydown', onKey);
        };
    }, [open]);

    const kelasItem =
        'w-full flex items-center gap-2 px-4 py-2.5 text-sm text-left text-gray-700 hover:bg-gray-50 disabled:opacity-50';

    return (
        <div className="relative" ref={rootRef}>
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-label="Menu aksi"
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[var(--smk-primary)] bg-[var(--smk-primary)] hover:bg-[var(--smk-primary-dark)] text-white text-sm font-semibold shadow-sm transition-colors"
            >
                <MoreVertical className="w-4 h-4" /> Aksi
            </button>
            {open && (
                <div role="menu" className="absolute right-0 z-20 mt-2 w-48 rounded-xl border border-gray-200 bg-white py-1 shadow-lg">
                    {onTambah && (
                        <button
                            type="button"
                            role="menuitem"
                            className={kelasItem}
                            onClick={() => {
                                setOpen(false);
                                onTambah();
                            }}
                        >
                            <Plus className="w-4 h-4" /> {tambahLabel}
                        </button>
                    )}
                    {(importProps ?? onImportUnavailable) && (
                        <button
                            type="button"
                            role="menuitem"
                            className={kelasItem}
                            disabled={importProps?.loading}
                            onClick={() => {
                                setOpen(false);
                                if (importProps) setImportOpen(true);
                                else onImportUnavailable!();
                            }}
                        >
                            <FileUp className="w-4 h-4" /> {importProps?.loading ? 'Mengimpor...' : 'Import Excel'}
                        </button>
                    )}
                    <button
                        type="button"
                        role="menuitem"
                        className={kelasItem}
                        disabled={exportDisabled}
                        onClick={() => {
                            setOpen(false);
                            onExport();
                        }}
                    >
                        <FileDown className="w-4 h-4" /> Export Excel
                    </button>
                </div>
            )}
            {importProps && importOpen && (
                <ImportExcelModal
                    {...importProps}
                    onClose={() => setImportOpen(false)}
                    onFile={async (file) => {
                        try {
                            await importProps.onFile(file);
                            setImportOpen(false);
                        } catch {
                            // Modal tetap terbuka bila import gagal.
                        }
                    }}
                />
            )}
        </div>
    );
}
