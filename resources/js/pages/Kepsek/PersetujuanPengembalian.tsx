import { Head, router, usePage } from '@inertiajs/react';

import AppLayout from '@/layouts/AppLayout';
import type { SharedProps } from '@/types';

interface PengembalianItem {
    id: string;
    tanggal_pengajuan: string;
    jenis: string;
    alasan: string;
    status: string;
    siswa_nama: string;
}

export default function KepsekPersetujuanPengembalian({ pengembalian }: { pengembalian: PengembalianItem[] }) {
    const { flash } = usePage<SharedProps>().props;

    const putuskan = (id: string, keputusan: 'disetujui' | 'ditolak') => {
        router.post(`/kepsek/persetujuan-pengembalian/${id}/keputusan`, {
            keputusan,
            catatan_keputusan: keputusan === 'ditolak' ? 'Ditolak oleh Kepala Sekolah' : 'Disetujui',
        });
    };

    return (
        <AppLayout>
            <Head title="Persetujuan Pengembalian Siswa" />
            <div className="space-y-6">
                <h1 className="text-2xl font-bold text-[#1B1A1E]">Persetujuan Pengembalian Siswa</h1>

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
                                <th className="px-4 py-2.5 font-semibold">Tanggal</th>
                                <th className="px-4 py-2.5 font-semibold">Siswa</th>
                                <th className="px-4 py-2.5 font-semibold">Alasan</th>
                                <th className="px-4 py-2.5 font-semibold">Status</th>
                                <th className="px-4 py-2.5 text-right font-semibold">Keputusan</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EEF1F4]">
                            {pengembalian.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-4 py-6 text-center text-[#777680]">
                                        Belum ada pengajuan pengembalian.
                                    </td>
                                </tr>
                            ) : (
                                pengembalian.map((p) => (
                                    <tr key={p.id}>
                                        <td className="px-4 py-2.5">{p.tanggal_pengajuan}</td>
                                        <td className="px-4 py-2.5 font-medium">{p.siswa_nama}</td>
                                        <td className="px-4 py-2.5">{p.alasan}</td>
                                        <td className="px-4 py-2.5 uppercase">{p.status}</td>
                                        <td className="px-4 py-2.5 text-right">
                                            {p.status === 'diajukan' && (
                                                <div className="inline-flex gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => putuskan(p.id, 'disetujui')}
                                                        aria-label={`Setujui ${p.siswa_nama}`}
                                                        className="cursor-pointer rounded border border-[#1C5891] px-2.5 py-1 text-xs text-[#1C5891]"
                                                    >
                                                        Setujui
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => putuskan(p.id, 'ditolak')}
                                                        aria-label={`Tolak ${p.siswa_nama}`}
                                                        className="cursor-pointer rounded border border-red-200 px-2.5 py-1 text-xs text-red-700"
                                                    >
                                                        Tolak
                                                    </button>
                                                </div>
                                            )}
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
