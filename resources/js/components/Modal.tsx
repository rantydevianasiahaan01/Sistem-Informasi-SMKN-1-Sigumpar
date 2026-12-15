import type { ReactNode } from 'react';

interface Props {
    title: string;
    onClose: () => void;
    closeLabel?: string;
    variant?: 'primary' | 'danger';
    maxWidth?: 'sm' | 'md' | 'lg';
    children: ReactNode;
    footer?: ReactNode;
}

const WIDTH_CLASS: Record<NonNullable<Props['maxWidth']>, string> = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
};

export default function Modal({
    title,
    onClose,
    closeLabel = 'Tutup modal',
    variant = 'primary',
    maxWidth = 'md',
    children,
    footer,
}: Props) {
    const headerClass =
        variant === 'danger'
            ? 'bg-red-600 text-white'
            : 'bg-[#1C5891] text-white';

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className={`w-full ${WIDTH_CLASS[maxWidth]} overflow-hidden rounded-xl bg-white shadow-xl`}>
                <div className={`flex items-center justify-between px-6 py-4 ${headerClass}`}>
                    <h2 className="text-base font-bold">{title}</h2>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={closeLabel}
                        className="cursor-pointer rounded px-1.5 py-0.5 text-lg leading-none text-white/90 hover:bg-white/15 hover:text-white"
                    >
                        ×
                    </button>
                </div>
                <div className="p-6">{children}</div>
                {footer && (
                    <div className="flex justify-end gap-2 border-t border-gray-200 bg-gray-100 px-6 py-3.5">
                        {footer}
                    </div>
                )}
            </div>
        </div>
    );
}
