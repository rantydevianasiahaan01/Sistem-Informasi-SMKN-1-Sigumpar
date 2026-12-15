import { type FormEvent, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';

import AppLayout from '@/layouts/AppLayout';
import type { SharedProps } from '@/types';

interface Props {
    nilai: {
        id: string;
        nisn: string;
        siswa_nama: string;
        judul_tugas: string;
        nilai_praktik: number;
        nilai_sikap: number;
        nilai_akhir: number;
    }[];
    siswa: { id: string; nama_lengkap: string }[];
    soal: { id: string; judul_tugas: string }[];
}

export default function VokasiUkkNilai({ nilai, siswa, soal }: Props) {
    const { flash } = usePage<SharedProps>().props;
    const [siswaId, setSiswaId] = useState(siswa[0]?.id ?? '');
    const [soalId, setSoalId] = useState(soal[0]?.id ?? '');
    const [praktik, setPraktik] = useState('85');
    const [sikap, setSikap] = useState('85');

    const simpan = (e: FormEvent) => {
        e.preventDefault();
        router.post('/vokasi/nilai-ukk', {
            siswa_id: siswaId,
            soal_id: soalId,
            nilai_praktik: Number(praktik),
            nilai_sikap: Number(sikap),
        });
    };

    return (
        <AppLayout>
            <Head title="Nilai UKK" />
            <div className="space-y-6">
                <h1 className="text-2xl font-bold text-[#1B1A1E]">Input Nilai UKK</h1>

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

                <form onSubmit={simpan} className="grid gap-3 rounded-xl border border-[#E8EAED] bg-white p-5 md:grid-cols-5">
                    <select
                        aria-label="Pilih Siswa"
                        value={siswaId}
                        onChange={(e) => setSiswaId(e.target.value)}
                        className="rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                    >
                        {siswa.map((s) => (
                            <option key={s.id} value={s.id}>
                                {s.nama_lengkap}
                            </option>
                        ))}
                    </select>
                    <select
                        aria-label="Pilih Soal"
                        value={soalId}
                        onChange={(e) => setSoalId(e.target.value)}
                        className="rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                    >
                        {soal.map((s) => (
                            <option key={s.id} value={s.id}>
                                {s.judul_tugas}
                            </option>
                        ))}
                    </select>
                    <input
                        type="number"
                        min={0}
                        max={100}
                        aria-label="Nilai Praktik"
                        value={praktik}
                        onChange={(e) => setPraktik(e.target.value)}
                        className="rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                    />
                    <input
                        type="number"
                        min={0}
                        max={100}
                        aria-label="Nilai Sikap"
                        value={sikap}
                        onChange={(e) => setSikap(e.target.value)}
                        className="rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                    />
                    <button type="submit" className="cursor-pointer rounded-lg bg-[#1C5891] px-4 py-2 text-sm font-medium text-white">
                        Simpan Nilai
                    </button>
                </form>

                <div className="rounded-xl border border-[#E8EAED] bg-white p-5 shadow-xs overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                        <thead>
                            <tr className="border-b border-[#E8EAED] bg-[#F8FAFC] text-[#4F4E56]">
                                <th className="px-4 py-2.5 font-semibold">NISN</th>
                                <th className="px-4 py-2.5 font-semibold">Siswa</th>
                                <th className="px-4 py-2.5 font-semibold">Soal</th>
                                <th className="px-4 py-2.5 font-semibold">Praktik</th>
                                <th className="px-4 py-2.5 font-semibold">Sikap</th>
                                <th className="px-4 py-2.5 font-semibold">Akhir</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EEF1F4]">
                            {nilai.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="px-4 py-6 text-center text-[#777680]">
                                        Belum ada nilai UKK.
                                    </td>
                                </tr>
                            ) : (
                                nilai.map((n) => (
                                    <tr key={n.id}>
                                        <td className="px-4 py-2.5">{n.nisn}</td>
                                        <td className="px-4 py-2.5 font-medium">{n.siswa_nama}</td>
                                        <td className="px-4 py-2.5">{n.judul_tugas}</td>
                                        <td className="px-4 py-2.5">{n.nilai_praktik}</td>
                                        <td className="px-4 py-2.5">{n.nilai_sikap}</td>
                                        <td className="px-4 py-2.5 font-bold text-[#1C5891]">{n.nilai_akhir}</td>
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
