import { useEffect } from 'react';

/** Lightbox foto (pengganti ImagePreviewModal lama). Untuk PDF, tampil di bingkai. */
export default function PratinjauGambar({ src, nama, pdf = false, onClose }: { src: string; nama: string; pdf?: boolean; onClose: () => void }) {
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" onClick={onClose}>
            <div
                role="dialog"
                aria-label={nama}
                className="relative max-w-4xl w-full max-h-[90vh] flex flex-col items-center"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="w-full flex items-center justify-between mb-3">
                    <span className="text-white text-sm font-medium truncate max-w-xs opacity-80">{nama}</span>
                    <div className="flex gap-2 ml-auto">
                        <a
                            href={`${src}${src.includes('?') ? '&' : '?'}unduh=1`}
                            className="px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white text-xs font-semibold rounded-lg transition-colors"
                        >
                            Unduh
                        </a>
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white text-xs font-semibold rounded-lg transition-colors"
                        >
                            ✕ Tutup
                        </button>
                    </div>
                </div>
                {pdf ? (
                    <iframe src={src} title={nama} className="w-full h-[75vh] bg-white rounded-xl" />
                ) : (
                    <img src={src} alt={nama} className="max-w-full max-h-[80vh] object-contain rounded-xl shadow-2xl" />
                )}
            </div>
        </div>
    );
}
