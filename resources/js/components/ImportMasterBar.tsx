import { type FormEvent, useId, useState } from 'react';
import { router } from '@inertiajs/react';
import { Upload } from 'lucide-react';

interface Props {
    entitas: 'siswa' | 'guru' | 'mapel' | 'kelas' | 'pengampu' | 'jadwal' | 'piket' | 'evaluasi-kinerja' | 'nilai-siswa' | 'penilaian-harian' | 'presensi-harian';
    basePath?: string;
    queryParams?: Record<string, string>;
    extraData?: Record<string, string>;
}

export default function ImportMasterBar({ entitas, basePath, queryParams, extraData }: Props) {
    const inputId = useId();
    const [file, setFile] = useState<File | null>(null);
    const prefix = basePath ?? `/academic/${entitas}`;

    const templateUrl = (format: 'xlsx' | 'json') => {
        const params = new URLSearchParams({ format, ...queryParams });
        return `${prefix}/template?${params.toString()}`;
    };

    const unggah = (e: FormEvent) => {
        e.preventDefault();
        if (!file) return;
        router.post(
            `${prefix}/import`,
            { ...extraData, file },
            {
                forceFormData: true,
                onSuccess: () => setFile(null),
            },
        );
    };

    return (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E8EAED] bg-white p-3.5 text-sm shadow-xs">
            <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-[#4F4E56]">Impor Massal:</span>
                <a
                    href={templateUrl('xlsx')}
                    className="cursor-pointer rounded-lg border border-[#1C5891] px-3 py-1.5 text-xs font-medium text-[#1C5891] hover:bg-[#EDF4FB]"
                >
                    Template Excel (.xlsx)
                </a>
                <a
                    href={templateUrl('json')}
                    className="cursor-pointer rounded-lg border border-[#1B1A1E] px-3 py-1.5 text-xs font-medium text-[#1B1A1E] hover:bg-[#EEF1F4]"
                >
                    Template JSON (.json)
                </a>
            </div>
            <form onSubmit={unggah} className="flex flex-wrap items-center gap-2">
                <input
                    id={inputId}
                    type="file"
                    accept=".json,.xlsx,.xls,.csv"
                    aria-label={`Unggah berkas ${entitas}`}
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    className="sr-only"
                />
                <label
                    htmlFor={inputId}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-[#1C5891] bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-[#0F3050] hover:bg-[#EDF4FB]"
                >
                    <Upload size={14} />
                    <span>{file ? file.name : 'Pilih File JSON / Excel'}</span>
                </label>
                <button
                    type="submit"
                    disabled={!file}
                    className="cursor-pointer rounded-lg bg-[#1C5891] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#164A7C] disabled:cursor-not-allowed disabled:opacity-50"
                >
                    Impor Data
                </button>
            </form>
        </div>
    );
}
