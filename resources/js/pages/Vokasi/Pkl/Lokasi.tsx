import { type FormEvent, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';

import AppLayout from '@/layouts/AppLayout';
import type { SharedProps } from '@/types';

interface Props {
    perusahaan: { id: string; nama: string; alamat: string | null; bidang_usaha: string | null }[];
    penempatan: {
        id: string;
        siswa_nama: string;
        nisn: string;
        perusahaan_nama: string;
        posisi: string | null;
        tanggal_mulai: string;
        status: string;
    }[];
    siswa: { id: string; nisn: string; nama_lengkap: string }[];
}

export default function VokasiPklLokasi({ perusahaan, penempatan, siswa }: Props) {
    const { flash } = usePage<SharedProps>().props;
    const [namaPt, setNamaPt] = useState('');
    const [bidang, setBidang] = useState('');
    const [alamat, setAlamat] = useState('');

    const [siswaId, setSiswaId] = useState(siswa[0]?.id ?? '');
    const [ptId, setPtId] = useState(perusahaan[0]?.id ?? '');
    const [posisi, setPosisi] = useState('');
    const [tglMulai, setTglMulai] = useState('');

    const tambahPt = (e: FormEvent) => {
        e.preventDefault();
        router.post('/vokasi/lokasi-pkl/perusahaan', {
            nama: namaPt,
            bidang_usaha: bidang || null,
            alamat: alamat || null,
        });
    };

    const tambahPenempatan = (e: FormEvent) => {
        e.preventDefault();
        router.post('/vokasi/lokasi-pkl/penempatan', {
            siswa_id: siswaId,
            perusahaan_id: ptId,
            posisi: posisi || null,
            tanggal_mulai: tglMulai,
        });
    };

    return (
        <AppLayout>
            <Head title="Lokasi & Penempatan PKL" />
            <div className="space-y-6">
                <div>
                    <h1 className="text-2xl font-bold text-[#1B1A1E]">Pelaporan Lokasi & Penempatan PKL</h1>
                    <p className="text-sm text-[#4F4E56]">Kelola daftar perusahaan mitra dan penempatan PKL siswa.</p>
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

                <div className="grid gap-5 md:grid-cols-2">
                    <form onSubmit={tambahPt} className="space-y-3 rounded-xl border border-[#E8EAED] bg-white p-5">
                        <h2 className="text-base font-bold">Tambah Perusahaan Mitra</h2>
                        <input
                            type="text"
                            required
                            placeholder="Nama Perusahaan"
                            aria-label="Nama Perusahaan"
                            value={namaPt}
                            onChange={(e) => setNamaPt(e.target.value)}
                            className="w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                        />
                        <input
                            type="text"
                            placeholder="Bidang Usaha"
                            aria-label="Bidang Usaha"
                            value={bidang}
                            onChange={(e) => setBidang(e.target.value)}
                            className="w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                        />
                        <input
                            type="text"
                            placeholder="Alamat"
                            aria-label="Alamat"
                            value={alamat}
                            onChange={(e) => setAlamat(e.target.value)}
                            className="w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                        />
                        <button type="submit" className="cursor-pointer rounded-lg bg-[#1C5891] px-4 py-2 text-sm font-medium text-white">
                            Simpan Perusahaan
                        </button>
                    </form>

                    <form onSubmit={tambahPenempatan} className="space-y-3 rounded-xl border border-[#E8EAED] bg-white p-5">
                        <h2 className="text-base font-bold">Tempatkan Siswa PKL</h2>
                        <select
                            aria-label="Pilih Siswa PKL"
                            value={siswaId}
                            onChange={(e) => setSiswaId(e.target.value)}
                            className="w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                        >
                            {siswa.map((s) => (
                                <option key={s.id} value={s.id}>
                                    {s.nama_lengkap}
                                </option>
                            ))}
                        </select>
                        <select
                            aria-label="Pilih Perusahaan PKL"
                            value={ptId}
                            onChange={(e) => setPtId(e.target.value)}
                            className="w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                        >
                            {perusahaan.map((p) => (
                                <option key={p.id} value={p.id}>
                                    {p.nama}
                                </option>
                            ))}
                        </select>
                        <div className="grid grid-cols-2 gap-3">
                            <input
                                type="text"
                                placeholder="Posisi / Divisi"
                                aria-label="Posisi"
                                value={posisi}
                                onChange={(e) => setPosisi(e.target.value)}
                                className="rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                            />
                            <input
                                type="date"
                                required
                                aria-label="Tanggal Mulai"
                                value={tglMulai}
                                onChange={(e) => setTglMulai(e.target.value)}
                                className="rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                            />
                        </div>
                        <button type="submit" className="cursor-pointer rounded-lg bg-[#1B1A1E] px-4 py-2 text-sm font-medium text-white">
                            Simpan Penempatan
                        </button>
                    </form>
                </div>

                <div className="rounded-xl border border-[#E8EAED] bg-white p-5 shadow-xs overflow-x-auto">
                    <h2 className="mb-3 text-base font-bold">Daftar Perusahaan ({perusahaan.length})</h2>
                    <table className="w-full border-collapse text-left text-sm">
                        <thead>
                            <tr className="border-b border-[#E8EAED] bg-[#F8FAFC] text-[#4F4E56]">
                                <th className="px-4 py-2.5 font-semibold">Nama</th>
                                <th className="px-4 py-2.5 font-semibold">Bidang</th>
                                <th className="px-4 py-2.5 font-semibold">Alamat</th>
                                <th className="px-4 py-2.5 text-right font-semibold">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EEF1F4]">
                            {perusahaan.length === 0 ? (
                                <tr>
                                    <td colSpan={4} className="px-4 py-6 text-center text-[#777680]">
                                        Belum ada perusahaan mitra.
                                    </td>
                                </tr>
                            ) : (
                                perusahaan.map((p) => (
                                    <tr key={p.id}>
                                        <td className="px-4 py-2.5 font-medium">{p.nama}</td>
                                        <td className="px-4 py-2.5">{p.bidang_usaha ?? '-'}</td>
                                        <td className="px-4 py-2.5">{p.alamat ?? '-'}</td>
                                        <td className="px-4 py-2.5 text-right">
                                            <button
                                                type="button"
                                                onClick={() => router.delete(`/vokasi/lokasi-pkl/perusahaan/${p.id}`)}
                                                aria-label={`Hapus ${p.nama}`}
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

                <div className="rounded-xl border border-[#E8EAED] bg-white p-5 shadow-xs overflow-x-auto">
                    <h2 className="mb-3 text-base font-bold">Penempatan Siswa ({penempatan.length})</h2>
                    <table className="w-full border-collapse text-left text-sm">
                        <thead>
                            <tr className="border-b border-[#E8EAED] bg-[#F8FAFC] text-[#4F4E56]">
                                <th className="px-4 py-2.5 font-semibold">Siswa</th>
                                <th className="px-4 py-2.5 font-semibold">Perusahaan</th>
                                <th className="px-4 py-2.5 font-semibold">Posisi</th>
                                <th className="px-4 py-2.5 font-semibold">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EEF1F4]">
                            {penempatan.length === 0 ? (
                                <tr>
                                    <td colSpan={4} className="px-4 py-6 text-center text-[#777680]">
                                        Belum ada penempatan PKL.
                                    </td>
                                </tr>
                            ) : (
                                penempatan.map((pk) => (
                                    <tr key={pk.id}>
                                        <td className="px-4 py-2.5 font-medium">{pk.siswa_nama}</td>
                                        <td className="px-4 py-2.5">{pk.perusahaan_nama}</td>
                                        <td className="px-4 py-2.5">{pk.posisi ?? '-'}</td>
                                        <td className="px-4 py-2.5 uppercase">{pk.status}</td>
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
