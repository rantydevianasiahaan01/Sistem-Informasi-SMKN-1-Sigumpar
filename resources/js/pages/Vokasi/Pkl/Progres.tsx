import { type FormEvent, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';

import AppLayout from '@/layouts/AppLayout';
import type { SharedProps } from '@/types';

interface Props {
    progres: { id: string; minggu_ke: number; deskripsi: string; siswa_nama: string; perusahaan_nama: string }[];
    penempatan: { id: string; siswa_nama: string; perusahaan_nama: string }[];
}

export default function VokasiPklProgres({ progres, penempatan }: Props) {
    const { flash } = usePage<SharedProps>().props;
    const [penempatanId, setPenempatanId] = useState(penempatan[0]?.id ?? '');
    const [minggu, setMinggu] = useState('1');
    const [deskripsi, setDeskripsi] = useState('');

    const simpan = (e: FormEvent) => {
        e.preventDefault();
        router.post('/vokasi/progres-pkl', {
            penempatan_id: penempatanId,
            minggu_ke: Number(minggu),
            deskripsi,
        });
    };

    return (
        <AppLayout>
            <Head title="Progres PKL" />
            <div className="space-y-6">
                <div>
                    <h1 className="text-2xl font-bold text-[#1B1A1E]">Pelaporan Progres Mingguan PKL</h1>
                </div>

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

                <form onSubmit={simpan} className="grid gap-3 rounded-xl border border-[#E8EAED] bg-white p-5 md:grid-cols-4">
                    <select
                        aria-label="Pilih Penempatan"
                        value={penempatanId}
                        onChange={(e) => setPenempatanId(e.target.value)}
                        className="rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                    >
                        {penempatan.map((p) => (
                            <option key={p.id} value={p.id}>
                                {p.siswa_nama} — {p.perusahaan_nama}
                            </option>
                        ))}
                    </select>
                    <input
                        type="number"
                        min={1}
                        max={52}
                        required
                        aria-label="Minggu Ke"
                        value={minggu}
                        onChange={(e) => setMinggu(e.target.value)}
                        className="rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                    />
                    <input
                        type="text"
                        required
                        placeholder="Deskripsi progres..."
                        aria-label="Deskripsi Progres"
                        value={deskripsi}
                        onChange={(e) => setDeskripsi(e.target.value)}
                        className="rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                    />
                    <button type="submit" className="cursor-pointer rounded-lg bg-[#1C5891] px-4 py-2 text-sm font-medium text-white">
                        Catat Progres
                    </button>
                </form>

                <div className="rounded-xl border border-[#E8EAED] bg-white p-5 shadow-xs overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                        <thead>
                            <tr className="border-b border-[#E8EAED] bg-[#F8FAFC] text-[#4F4E56]">
                                <th className="px-4 py-2.5 font-semibold">Siswa</th>
                                <th className="px-4 py-2.5 font-semibold">Perusahaan</th>
                                <th className="px-4 py-2.5 font-semibold">Minggu</th>
                                <th className="px-4 py-2.5 font-semibold">Deskripsi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EEF1F4]">
                            {progres.length === 0 ? (
                                <tr>
                                    <td colSpan={4} className="px-4 py-6 text-center text-[#777680]">
                                        Belum ada progres PKL.
                                    </td>
                                </tr>
                            ) : (
                                progres.map((p) => (
                                    <tr key={p.id}>
                                        <td className="px-4 py-2.5 font-medium">{p.siswa_nama}</td>
                                        <td className="px-4 py-2.5">{p.perusahaan_nama}</td>
                                        <td className="px-4 py-2.5">Minggu {p.minggu_ke}</td>
                                        <td className="px-4 py-2.5">{p.deskripsi}</td>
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
