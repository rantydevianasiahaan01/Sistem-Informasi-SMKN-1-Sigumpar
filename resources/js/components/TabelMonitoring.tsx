import { Head } from '@inertiajs/react';

import AppLayout from '@/layouts/AppLayout';

export interface KolomTabel {
    key: string;
    label: string;
}

interface Props {
    judul: string;
    deskripsi: string;
    kolom: KolomTabel[];
    rows: Record<string, unknown>[];
    pesanKosong: string;
}

export default function TabelMonitoring({ judul, deskripsi, kolom, rows, pesanKosong }: Props) {
    return (
        <AppLayout>
            <Head title={judul} />
            <div className="space-y-6">
                <div>
                    <h1 className="text-2xl font-bold text-[#1B1A1E]">{judul}</h1>
                    <p className="text-sm text-[#4F4E56]">{deskripsi}</p>
                </div>

                <div className="rounded-xl border border-[#E8EAED] bg-white p-5 shadow-xs overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                        <thead>
                            <tr className="border-b border-[#E8EAED] bg-[#F8FAFC] text-[#4F4E56]">
                                {kolom.map((k) => (
                                    <th key={k.key} className="px-4 py-3 font-semibold">
                                        {k.label}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EEF1F4]">
                            {rows.length === 0 ? (
                                <tr>
                                    <td colSpan={kolom.length} className="px-4 py-8 text-center text-[#777680]">
                                        {pesanKosong}
                                    </td>
                                </tr>
                            ) : (
                                rows.map((row, idx) => (
                                    <tr key={String(row.id ?? idx)}>
                                        {kolom.map((k) => {
                                            const val = row[k.key];
                                            return (
                                                <td key={k.key} className="px-4 py-2.5">
                                                    {val === null || val === undefined ? '-' : String(val)}
                                                </td>
                                            );
                                        })}
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </AppLayout>
    );
}
