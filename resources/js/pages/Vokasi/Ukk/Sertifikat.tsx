import { type FormEvent, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';

import AppLayout from '@/layouts/AppLayout';
import type { SharedProps } from '@/types';

interface Props {
    sertifikat: {
        id: string;
        nisn: string;
        siswa_nama: string;
        nomor_sertifikat: string;
        tanggal_terbit: string | null;
        predikat: string | null;
        file_path: string | null;
        file_nama: string | null;
    }[];
    siswa: { id: string; nama_lengkap: string }[];
}

export default function VokasiUkkSertifikat({ sertifikat, siswa }: Props) {
    const { flash } = usePage<SharedProps>().props;
    const [siswaId, setSiswaId] = useState(siswa[0]?.id ?? '');
    const [nomor, setNomor] = useState('');
    const [tanggal, setTanggal] = useState('');
    const [predikat, setPredikat] = useState('Sangat Kompeten');
    const [file, setFile] = useState<File | null>(null);

    const simpan = (e: FormEvent) => {
        e.preventDefault();
        router.post(
            '/vokasi/sertifikat-ukk',
            { siswa_id: siswaId, nomor_sertifikat: nomor, tanggal_terbit: tanggal, predikat, file },
            { forceFormData: true },
        );
    };

    return (
        <AppLayout>
            <Head title="Sertifikat UKK" />
            <div className="space-y-6">
                <h1 className="text-2xl font-bold text-[#1B1A1E]">Penerbitan Sertifikat UKK</h1>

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

                <form onSubmit={simpan} className="grid gap-3 rounded-xl border border-[#E8EAED] bg-white p-5 md:grid-cols-3">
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
                    <input
                        type="text"
                        required
                        placeholder="Nomor Sertifikat"
                        aria-label="Nomor Sertifikat"
                        value={nomor}
                        onChange={(e) => setNomor(e.target.value)}
                        className="rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                    />
                    <input
                        type="date"
                        required
                        aria-label="Tanggal Terbit"
                        value={tanggal}
                        onChange={(e) => setTanggal(e.target.value)}
                        className="rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                    />
                    <input
                        type="text"
                        required
                        aria-label="Predikat"
                        value={predikat}
                        onChange={(e) => setPredikat(e.target.value)}
                        className="rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                    />
                    <input
                        type="file"
                        aria-label="Berkas Sertifikat"
                        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                        className="text-sm"
                    />
                    <button type="submit" className="cursor-pointer rounded-lg bg-[#1C5891] px-4 py-2 text-sm font-medium text-white">
                        Terbitkan Sertifikat
                    </button>
                </form>

                <div className="rounded-xl border border-[#E8EAED] bg-white p-5 shadow-xs overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                        <thead>
                            <tr className="border-b border-[#E8EAED] bg-[#F8FAFC] text-[#4F4E56]">
                                <th className="px-4 py-2.5 font-semibold">Nomor</th>
                                <th className="px-4 py-2.5 font-semibold">Siswa</th>
                                <th className="px-4 py-2.5 font-semibold">Tanggal</th>
                                <th className="px-4 py-2.5 font-semibold">Predikat</th>
                                <th className="px-4 py-2.5 font-semibold">Berkas</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EEF1F4]">
                            {sertifikat.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-4 py-6 text-center text-[#777680]">
                                        Belum ada sertifikat UKK.
                                    </td>
                                </tr>
                            ) : (
                                sertifikat.map((sc) => (
                                    <tr key={sc.id}>
                                        <td className="px-4 py-2.5 font-medium">{sc.nomor_sertifikat}</td>
                                        <td className="px-4 py-2.5">{sc.siswa_nama}</td>
                                        <td className="px-4 py-2.5">{sc.tanggal_terbit ?? '-'}</td>
                                        <td className="px-4 py-2.5">{sc.predikat ?? '-'}</td>
                                        <td className="px-4 py-2.5">
                                            {sc.file_path ? (
                                                <a href={sc.file_path} target="_blank" rel="noreferrer" className="text-[#1C5891] hover:underline">
                                                    {sc.file_nama ?? 'Unduh'}
                                                </a>
                                            ) : (
                                                '-'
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
