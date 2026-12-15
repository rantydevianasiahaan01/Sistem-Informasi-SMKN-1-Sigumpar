import { useId } from 'react';
import { Upload } from 'lucide-react';

interface Props {
    label: string;
    accept?: string;
    required?: boolean;
    file: File | null;
    onChange: (file: File | null) => void;
    placeholder?: string;
}

export default function FileUploadField({
    label,
    accept,
    required = false,
    file,
    onChange,
    placeholder = 'Pilih File',
}: Props) {
    const inputId = useId();

    return (
        <div>
            <label htmlFor={inputId} className="mb-1 block text-sm font-medium text-[#1B1A1E]">
                {label}
            </label>
            <input
                id={inputId}
                type="file"
                accept={accept}
                required={required}
                onChange={(e) => onChange(e.target.files?.[0] ?? null)}
                className="sr-only"
            />
            <label
                htmlFor={inputId}
                className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-[#1C5891] bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-medium text-[#0F3050] hover:bg-[#EDF4FB]"
            >
                <Upload size={15} className="shrink-0" />
                <span className="truncate">{file ? file.name : placeholder}</span>
            </label>
        </div>
    );
}
