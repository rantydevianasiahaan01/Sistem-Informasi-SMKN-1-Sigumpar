import { type FormEvent, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';

import ImportMasterBar from '@/components/ImportMasterBar';
import Modal from '@/components/Modal';
import AppLayout from '@/layouts/AppLayout';
import type { SharedProps } from '@/types';

interface PiketRow {
    id: string;
    tanggal: string;
    guru_id: string;
    keterangan: string | null;
    guru_nama: string;
}

interface Props {
    piket: PiketRow[];
    guru: { id: string; nama_lengkap: string }[];
    tahunAktif: { id: string; label: string } | null;
}

export default function PiketIndex({ piket, guru, tahunAktif }: Props) {
    const { flash } = usePage<SharedProps>().props;
    const [bukaModal, setBukaModal] = useState(false);
    const [sedangEdit, setSedangEdit] = useState<PiketRow | null>(null);
    const [tanggal, setTanggal] = useState('');
    const [guruId, setGuruId] = useState('');
    const [keterangan, setKeterangan] = useState('');

    const bukaTambah = () => {
        setSedangEdit(null);
        setTanggal('');
        setGuruId(guru[0]?.id ?? '');
        setKeterangan('');
        setBukaModal(true);
    };

    const bukaUbah = (item: PiketRow) => {
        setSedangEdit(item);
        setTanggal(item.tanggal);
        setGuruId(item.guru_id);
        setKeterangan(item.keterangan ?? '');
        setBukaModal(true);
    };

    const simpan = (e: FormEvent) => {
        e.preventDefault();
        const payload = { tanggal, guru_id: guruId, keterangan: keterangan || null };
        if (sedangEdit) {
            router.put(`/academic/piket/${sedangEdit.id}`, payload, {
                onSuccess: () => setBukaModal(false),
            });
            return;
        }
        router.post('/academic/piket', payload, {
            onSuccess: () => setBukaModal(false),
        });
    };

    return (
        <AppLayout>
            <Head title="Jadwal Piket" />

            <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold text-[#1B1A1E]">Jadwal Piket Guru</h1>
                        <p className="text-sm text-[#4F4E56]">
                            Tahun Ajaran Aktif: <strong>{tahunAktif?.label ?? 'Belum ada'}</strong>
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={bukaTambah}
                        className="cursor-pointer rounded-lg bg-[#1C5891] px-4 py-2 text-sm font-medium text-white hover:bg-[#164A7C]"
                    >
                        + Tambah Jadwal Piket
                    </button>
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

                <ImportMasterBar entitas="piket" />

                <div className="rounded-xl border border-[#E8EAED] bg-white p-5 shadow-xs overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                        <thead>
                            <tr className="border-b border-[#E8EAED] bg-[#F8FAFC] text-[#4F4E56]">
                                <th className="px-4 py-3 font-semibold">Tanggal</th>
                                <th className="px-4 py-3 font-semibold">Guru Piket</th>
                                <th className="px-4 py-3 font-semibold">Keterangan</th>
                                <th className="px-4 py-3 text-right font-semibold">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EEF1F4]">
                            {piket.length === 0 ? (
                                <tr>
                                    <td colSpan={4} className="px-4 py-8 text-center text-[#777680]">
                                        Belum ada jadwal piket.
                                    </td>
                                </tr>
                            ) : (
                                piket.map((item) => (
                                    <tr key={item.id}>
                                        <td className="px-4 py-3 font-medium">{item.tanggal}</td>
                                        <td className="px-4 py-3">{item.guru_nama}</td>
                                        <td className="px-4 py-3">{item.keterangan ?? '-'}</td>
                                        <td className="px-4 py-3 text-right">
                                            <div className="inline-flex gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => bukaUbah(item)}
                                                    aria-label={`Ubah piket ${item.guru_nama}`}
                                                    className="cursor-pointer rounded border border-[#D4D3DC] px-2.5 py-1 text-xs"
                                                >
                                                    Ubah
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => router.delete(`/academic/piket/${item.id}`)}
                                                    aria-label={`Hapus piket ${item.guru_nama}`}
                                                    className="cursor-pointer rounded border border-red-200 px-2.5 py-1 text-xs text-red-700"
                                                >
                                                    Hapus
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

            {bukaModal && (
                <Modal
                    title={sedangEdit ? 'Ubah Jadwal Piket' : 'Tambah Jadwal Piket'}
                    onClose={() => setBukaModal(false)}
                    footer={
                        <>
                            <button
                                type="button"
                                onClick={() => setBukaModal(false)}
                                className="cursor-pointer rounded-lg border border-[#D4D3DC] bg-white px-4 py-2 text-sm hover:bg-gray-50"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                form="form-piket"
                                className="cursor-pointer rounded-lg bg-[#1C5891] px-4 py-2 text-sm font-medium text-white hover:bg-[#164A7C]"
                            >
                                Simpan
                            </button>
                        </>
                    }
                >
                    <form id="form-piket" onSubmit={simpan} className="space-y-3">
                        <div>
                            <label htmlFor="piket-tanggal" className="mb-1 block text-sm font-medium">
                                Tanggal
                            </label>
                            <input
                                id="piket-tanggal"
                                type="date"
                                required
                                value={tanggal}
                                onChange={(e) => setTanggal(e.target.value)}
                                className="w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                            />
                        </div>
                        <div>
                            <label htmlFor="piket-guru" className="mb-1 block text-sm font-medium">
                                Guru Petugas
                            </label>
                            <select
                                id="piket-guru"
                                required
                                value={guruId}
                                onChange={(e) => setGuruId(e.target.value)}
                                className="w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                            >
                                {guru.map((g) => (
                                    <option key={g.id} value={g.id}>
                                        {g.nama_lengkap}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label htmlFor="piket-ket" className="mb-1 block text-sm font-medium">
                                Keterangan
                            </label>
                            <input
                                id="piket-ket"
                                type="text"
                                value={keterangan}
                                onChange={(e) => setKeterangan(e.target.value)}
                                className="w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                            />
                        </div>
                    </form>
                </Modal>
            )}
        </AppLayout>
    );
}
