import { useEffect, useRef, useState } from 'react';
import { Download, Upload, X } from 'lucide-react';

export interface ImportProps {
    onFile: (file: File) => Promise<void>;
    loading: boolean;
    onDownloadTemplate?: () => void;
    title?: string;
    hint?: string;
}

/** Modal import Excel: unduh template + pilih file (sama dengan ImportExcelModal lama). */
export default function ImportExcelModal({
    onClose,
    onFile,
    onDownloadTemplate,
    loading,
    title = 'Import Excel',
    hint = 'Unduh template, isi data sesuai kolom, lalu unggah file .xlsx atau .xls.',
}: ImportProps & { onClose: () => void }) {
    const inputRef = useRef<HTMLInputElement>(null);
    const [selected, setSelected] = useState<File | null>(null);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !loading) onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [loading, onClose]);

    return (
        <div
            className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/40"
            onClick={() => {
                if (!loading) onClose();
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label={title}
                className="w-full max-w-md bg-white rounded-xl shadow-lg border border-gray-200"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-gray-100">
                    <div>
                        <h2 className="text-lg font-bold text-gray-800">{title}</h2>
                        <p className="text-sm text-gray-500 mt-1">{hint}</p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={loading}
                        className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-600 disabled:opacity-50"
                        aria-label="Tutup"
                    >
                        <X size={18} />
                    </button>
                </div>

                <div className="px-5 py-4 space-y-4">
                    {onDownloadTemplate && (
                        <button
                            type="button"
                            onClick={onDownloadTemplate}
                            disabled={loading}
                            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 text-sm font-semibold transition-colors disabled:opacity-50"
                        >
                            <Download size={16} />
                            Unduh Template Excel
                        </button>
                    )}
                    <input
                        ref={inputRef}
                        type="file"
                        accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                        className="hidden"
                        aria-label="File Excel"
                        onChange={(e) => {
                            setSelected(e.target.files?.[0] ?? null);
                            e.target.value = '';
                        }}
                    />
                    <button
                        type="button"
                        onClick={() => inputRef.current?.click()}
                        disabled={loading}
                        className="w-full flex flex-col items-center justify-center gap-2 px-4 py-8 rounded-lg border-2 border-dashed border-gray-300 hover:border-teal-500 hover:bg-teal-50/40 text-gray-500 transition-colors disabled:opacity-50"
                    >
                        <Upload size={22} className="text-teal-600" />
                        <span className="text-sm font-semibold text-gray-700">{selected ? selected.name : 'Pilih file Excel'}</span>
                        <span className="text-xs text-gray-400">Format .xlsx atau .xls</span>
                    </button>
                </div>

                <div className="flex justify-end gap-2 px-5 py-4 border-t border-gray-100 bg-gray-50 rounded-b-xl">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={loading}
                        className="px-4 py-2 rounded-lg text-sm font-semibold text-gray-600 hover:bg-gray-200 disabled:opacity-50"
                    >
                        Batal
                    </button>
                    <button
                        type="button"
                        onClick={() => void onFile(selected!)}
                        disabled={!selected || loading}
                        className="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {loading ? 'Mengimpor...' : 'Import'}
                    </button>
                </div>
            </div>
        </div>
    );
}
