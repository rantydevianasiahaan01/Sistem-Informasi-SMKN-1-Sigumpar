import { Head, router, usePage } from '@inertiajs/react';

import AppLayout from '@/layouts/AppLayout';
import type { SharedProps } from '@/types';

interface PerangkatItem {
    id: string;
    nama_dokumen: string;
    jenis_dokumen: string;
    versi: number;
    file_path: string | null;
    guru_nama: string;
    nama_mapel: string | null;
    status_review: string | null;
}

export default function KepsekPerangkatAjar({ perangkat }: { perangkat: PerangkatItem[] }) {
    const { flash } = usePage<SharedProps>().props;

    const review = (id: string, status: 'disetujui' | 'revisi') => {
        router.post(`/kepsek/perangkat-ajar/${id}/review`, { status });
    };

    return (
        <AppLayout>
            <Head title="Pemeriksaan Perangkat Ajar" />
            <div className="space-y-6">
                <h1 className="text-2xl font-bold text-[#1B1A1E]">Pemeriksaan Perangkat Pembelajaran</h1>

                {(flash.sukses || flash.error) && (
                    <div
                        role="status"
                        className={`rounded-lg px-4 py-3 text-sm ${
                            flash.sukses
                                ? 'border border-[#1C5891]/30 bg-[#EDF4FB] text-[#0F3050]'
                                : 'border border-red-300 bg-red-50 text-red-700'
                        }`}
                    >
                        {flash.sukses ?? flash.error}
                    </div>
                )}

                <div className="rounded-xl border border-[#E8EAED] bg-white p-5 shadow-xs overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                        <thead>
                            <tr className="border-b border-[#E8EAED] bg-[#F8FAFC] text-[#4F4E56]">
                                <th className="px-4 py-2.5 font-semibold">Guru</th>
                                <th className="px-4 py-2.5 font-semibold">Dokumen</th>
                                <th className="px-4 py-2.5 font-semibold">Jenis</th>
                                <th className="px-4 py-2.5 font-semibold">Status</th>
                                <th className="px-4 py-2.5 text-right font-semibold">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EEF1F4]">
                            {perangkat.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-4 py-6 text-center text-[#777680]">
                                        Belum ada perangkat pembelajaran.
                                    </td>
                                </tr>
                            ) : (
                                perangkat.map((p) => (
                                    <tr key={p.id}>
                                        <td className="px-4 py-2.5">{p.guru_nama}</td>
                                        <td className="px-4 py-2.5 font-medium">{p.nama_dokumen} (v{p.versi})</td>
                                        <td className="px-4 py-2.5">{p.jenis_dokumen}</td>
                                        <td className="px-4 py-2.5 uppercase">{p.status_review ?? 'menunggu'}</td>
                                        <td className="px-4 py-2.5 text-right">
                                            <div className="inline-flex gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => review(p.id, 'disetujui')}
                                                    aria-label={`Setujui ${p.nama_dokumen}`}
                                                    className="cursor-pointer rounded border border-[#1C5891] px-2.5 py-1 text-xs text-[#1C5891]"
                                                >
                                                    Setujui
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => review(p.id, 'revisi')}
                                                    aria-label={`Revisi ${p.nama_dokumen}`}
                                                    className="cursor-pointer rounded border border-amber-500 px-2.5 py-1 text-xs text-amber-700"
                                                >
                                                    Revisi
                                                </button>
                                            </div>
                                        </td>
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
