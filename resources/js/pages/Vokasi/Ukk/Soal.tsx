import { type FormEvent, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';

import AppLayout from '@/layouts/AppLayout';
import type { SharedProps } from '@/types';

interface Props {
    soal: {
        id: string;
        judul_tugas: string;
        instruksi: string;
        file_path: string | null;
        file_nama: string | null;
        nama_kelas: string;
    }[];
    rombel: { id: string; nama_kelas: string }[];
}

export default function VokasiUkkSoal({ soal, rombel }: Props) {
    const { flash } = usePage<SharedProps>().props;
    const [rombelId, setRombelId] = useState(rombel[0]?.id ?? '');
    const [judul, setJudul] = useState('');
    const [instruksi, setInstruksi] = useState('');
    const [file, setFile] = useState<File | null>(null);

    const simpan = (e: FormEvent) => {
        e.preventDefault();
        router.post(
            '/vokasi/soal-ukk',
            { kelas_tahun_ajaran_id: rombelId, judul_tugas: judul, instruksi, file },
            { forceFormData: true },
        );
    };

    return (
        <AppLayout>
            <Head title="Bank Soal UKK" />
            <div className="space-y-6">
                <h1 className="text-2xl font-bold text-[#1B1A1E]">Bank Soal UKK</h1>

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

                <form onSubmit={simpan} className="space-y-3 rounded-xl border border-[#E8EAED] bg-white p-5">
                    <div className="grid gap-3 md:grid-cols-2">
                        <select
                            aria-label="Pilih Kelas"
                            value={rombelId}
                            onChange={(e) => setRombelId(e.target.value)}
                            className="rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                        >
                            {rombel.map((r) => (
                                <option key={r.id} value={r.id}>
                                    {r.nama_kelas}
                                </option>
                            ))}
                        </select>
                        <input
                            type="text"
                            required
                            placeholder="Judul Tugas UKK"
                            aria-label="Judul Tugas"
                            value={judul}
                            onChange={(e) => setJudul(e.target.value)}
                            className="rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                        />
                    </div>
                    <textarea
                        required
                        rows={2}
                        placeholder="Instruksi pengerjaan..."
                        aria-label="Instruksi"
                        value={instruksi}
                        onChange={(e) => setInstruksi(e.target.value)}
                        className="w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                    />
                    <input
                        type="file"
                        aria-label="Berkas Soal"
                        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                        className="text-sm"
                    />
                    <button type="submit" className="cursor-pointer rounded-lg bg-[#1C5891] px-4 py-2 text-sm font-medium text-white">
                        Simpan Soal
                    </button>
                </form>

                <div className="rounded-xl border border-[#E8EAED] bg-white p-5 shadow-xs overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                        <thead>
                            <tr className="border-b border-[#E8EAED] bg-[#F8FAFC] text-[#4F4E56]">
                                <th className="px-4 py-2.5 font-semibold">Kelas</th>
                                <th className="px-4 py-2.5 font-semibold">Judul Tugas</th>
                                <th className="px-4 py-2.5 font-semibold">Berkas</th>
                                <th className="px-4 py-2.5 text-right font-semibold">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EEF1F4]">
                            {soal.length === 0 ? (
                                <tr>
                                    <td colSpan={4} className="px-4 py-6 text-center text-[#777680]">
                                        Belum ada soal UKK.
                                    </td>
                                </tr>
                            ) : (
                                soal.map((s) => (
                                    <tr key={s.id}>
                                        <td className="px-4 py-2.5">{s.nama_kelas}</td>
                                        <td className="px-4 py-2.5 font-medium">{s.judul_tugas}</td>
                                        <td className="px-4 py-2.5">
                                            {s.file_path ? (
                                                <a href={s.file_path} target="_blank" rel="noreferrer" className="text-[#1C5891] hover:underline">
                                                    {s.file_nama ?? 'Unduh'}
                                                </a>
                                            ) : (
                                                '-'
                                            )}
                                        </td>
                                        <td className="px-4 py-2.5 text-right">
                                            <button
                                                type="button"
                                                onClick={() => router.delete(`/vokasi/soal-ukk/${s.id}`)}
                                                aria-label={`Hapus ${s.judul_tugas}`}
                                                className="cursor-pointer rounded border border-red-200 px-2.5 py-1 text-xs text-red-700"
                                            >
                                                Hapus
                                            </button>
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
