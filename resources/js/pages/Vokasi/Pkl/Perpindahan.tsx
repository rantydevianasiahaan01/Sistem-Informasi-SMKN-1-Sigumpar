import { type FormEvent, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';

import AppLayout from '@/layouts/AppLayout';
import type { SharedProps } from '@/types';

interface Props {
    riwayat: {
        id: string;
        urutan: number;
        tanggal_pindah: string;
        alasan: string;
        disetujui_oleh: string;
        siswa_nama: string;
        perusahaan_asal: string;
        perusahaan_tujuan: string;
    }[];
    penempatanAktif: { id: string; siswa_nama: string; perusahaan_nama: string }[];
    perusahaan: { id: string; nama: string }[];
}

export default function VokasiPklPerpindahan({ riwayat, penempatanAktif, perusahaan }: Props) {
    const { flash } = usePage<SharedProps>().props;
    const [asalId, setAsalId] = useState(penempatanAktif[0]?.id ?? '');
    const [tujuanId, setTujuanId] = useState(perusahaan[0]?.id ?? '');
    const [tanggal, setTanggal] = useState('');
    const [alasan, setAlasan] = useState('');
    const [persetujuan, setPersetujuan] = useState('vokasi');

    const simpan = (e: FormEvent) => {
        e.preventDefault();
        router.post('/vokasi/perpindahan-pkl', {
            penempatan_asal_id: asalId,
            perusahaan_tujuan_id: tujuanId,
            tanggal_pindah: tanggal,
            alasan,
            disetujui_oleh: persetujuan,
        });
    };

    return (
        <AppLayout>
            <Head title="Perpindahan PKL" />
            <div className="space-y-6">
                <div>
                    <h1 className="text-2xl font-bold text-[#1B1A1E]">Perpindahan & Riwayat Lokasi PKL</h1>
                    <p className="text-sm text-[#4F4E56]">
                        Catatan perpindahan bersifat permanen (tidak dapat diubah atau dihapus).
                    </p>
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

                <form onSubmit={simpan} className="grid gap-3 rounded-xl border border-[#E8EAED] bg-white p-5 md:grid-cols-2">
                    <select
                        aria-label="Penempatan Asal"
                        value={asalId}
                        onChange={(e) => setAsalId(e.target.value)}
                        className="rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                    >
                        {penempatanAktif.map((p) => (
                            <option key={p.id} value={p.id}>
                                {p.siswa_nama} ({p.perusahaan_nama})
                            </option>
                        ))}
                    </select>
                    <select
                        aria-label="Perusahaan Tujuan"
                        value={tujuanId}
                        onChange={(e) => setTujuanId(e.target.value)}
                        className="rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                    >
                        {perusahaan.map((pt) => (
                            <option key={pt.id} value={pt.id}>
                                {pt.nama}
                            </option>
                        ))}
                    </select>
                    <input
                        type="date"
                        required
                        aria-label="Tanggal Pindah"
                        value={tanggal}
                        onChange={(e) => setTanggal(e.target.value)}
                        className="rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                    />
                    <select
                        aria-label="Disetujui Oleh"
                        value={persetujuan}
                        onChange={(e) => setPersetujuan(e.target.value)}
                        className="rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                    >
                        <option value="vokasi">Vokasi</option>
                        <option value="kepala-sekolah">Kepala Sekolah</option>
                        <option value="orang-tua">Orang Tua</option>
                    </select>
                    <input
                        type="text"
                        required
                        placeholder="Alasan perpindahan..."
                        aria-label="Alasan"
                        value={alasan}
                        onChange={(e) => setAlasan(e.target.value)}
                        className="md:col-span-2 rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                    />
                    <button type="submit" className="cursor-pointer rounded-lg bg-[#1C5891] px-4 py-2 text-sm font-medium text-white md:w-fit">
                        Catat Perpindahan Permanen
                    </button>
                </form>

                <div className="rounded-xl border border-[#E8EAED] bg-white p-5 shadow-xs overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                        <thead>
                            <tr className="border-b border-[#E8EAED] bg-[#F8FAFC] text-[#4F4E56]">
                                <th className="px-4 py-2.5 font-semibold">Tanggal</th>
                                <th className="px-4 py-2.5 font-semibold">Siswa</th>
                                <th className="px-4 py-2.5 font-semibold">Asal → Tujuan</th>
                                <th className="px-4 py-2.5 font-semibold">Alasan</th>
                                <th className="px-4 py-2.5 font-semibold">Persetujuan</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EEF1F4]">
                            {riwayat.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-4 py-6 text-center text-[#777680]">
                                        Belum ada riwayat perpindahan PKL.
                                    </td>
                                </tr>
                            ) : (
                                riwayat.map((r) => (
                                    <tr key={r.id}>
                                        <td className="px-4 py-2.5">{r.tanggal_pindah}</td>
                                        <td className="px-4 py-2.5 font-medium">{r.siswa_nama}</td>
                                        <td className="px-4 py-2.5">
                                            {r.perusahaan_asal} → {r.perusahaan_tujuan}
                                        </td>
                                        <td className="px-4 py-2.5">{r.alasan}</td>
                                        <td className="px-4 py-2.5 uppercase">{r.disetujui_oleh}</td>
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
