import { type FormEvent, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';

import Modal from '@/components/Modal';
import AppLayout from '@/layouts/AppLayout';
import type { SharedProps } from '@/types';

interface UpacaraRow {
    id: string;
    tanggal: string;
    petugas_guru_id: string | null;
    tugas: string;
    keterangan: string | null;
    petugas_nama: string | null;
}

interface Props {
    upacara: UpacaraRow[];
    guru: { id: string; nama_lengkap: string }[];
}

export default function UpacaraIndex({ upacara, guru }: Props) {
    const { flash } = usePage<SharedProps>().props;
    const [bukaModal, setBukaModal] = useState(false);
    const [sedangEdit, setSedangEdit] = useState<UpacaraRow | null>(null);
    const [tanggal, setTanggal] = useState('');
    const [petugasGuruId, setPetugasGuruId] = useState('');
    const [tugas, setTugas] = useState('');
    const [keterangan, setKeterangan] = useState('');

    const bukaTambah = () => {
        setSedangEdit(null);
        setTanggal('');
        setPetugasGuruId('');
        setTugas('');
        setKeterangan('');
        setBukaModal(true);
    };

    const bukaUbah = (item: UpacaraRow) => {
        setSedangEdit(item);
        setTanggal(item.tanggal);
        setPetugasGuruId(item.petugas_guru_id ?? '');
        setTugas(item.tugas);
        setKeterangan(item.keterangan ?? '');
        setBukaModal(true);
    };

    const simpan = (e: FormEvent) => {
        e.preventDefault();
        const payload = {
            tanggal,
            petugas_guru_id: petugasGuruId || null,
            tugas,
            keterangan: keterangan || null,
        };
        if (sedangEdit) {
            router.put(`/academic/upacara/${sedangEdit.id}`, payload, {
                onSuccess: () => setBukaModal(false),
            });
            return;
        }
        router.post('/academic/upacara', payload, {
            onSuccess: () => setBukaModal(false),
        });
    };

    return (
        <AppLayout>
            <Head title="Jadwal Upacara" />

            <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold text-[#1B1A1E]">Jadwal Upacara</h1>
                        <p className="text-sm text-[#4F4E56]">
                            Pengelolaan petugas dan jadwal upacara bendera (khusus Tata Usaha).
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={bukaTambah}
                        className="cursor-pointer rounded-lg bg-[#1C5891] px-4 py-2 text-sm font-medium text-white hover:bg-[#164A7C]"
                    >
                        + Tambah Jadwal Upacara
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

                <div className="rounded-xl border border-[#E8EAED] bg-white p-5 shadow-xs overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                        <thead>
                            <tr className="border-b border-[#E8EAED] bg-[#F8FAFC] text-[#4F4E56]">
                                <th className="px-4 py-3 font-semibold">Tanggal</th>
                                <th className="px-4 py-3 font-semibold">Tugas</th>
                                <th className="px-4 py-3 font-semibold">Petugas</th>
                                <th className="px-4 py-3 font-semibold">Keterangan</th>
                                <th className="px-4 py-3 text-right font-semibold">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EEF1F4]">
                            {upacara.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-4 py-8 text-center text-[#777680]">
                                        Belum ada jadwal upacara.
                                    </td>
                                </tr>
                            ) : (
                                upacara.map((item) => (
                                    <tr key={item.id}>
                                        <td className="px-4 py-3 font-medium">{item.tanggal}</td>
                                        <td className="px-4 py-3">{item.tugas}</td>
                                        <td className="px-4 py-3">{item.petugas_nama ?? '-'}</td>
                                        <td className="px-4 py-3">{item.keterangan ?? '-'}</td>
                                        <td className="px-4 py-3 text-right">
                                            <div className="inline-flex gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => bukaUbah(item)}
                                                    aria-label={`Ubah upacara ${item.tugas}`}
                                                    className="cursor-pointer rounded border border-[#D4D3DC] px-2.5 py-1 text-xs"
                                                >
                                                    Ubah
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => router.delete(`/academic/upacara/${item.id}`)}
                                                    aria-label={`Hapus upacara ${item.tugas}`}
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
                    title={sedangEdit ? 'Ubah Jadwal Upacara' : 'Tambah Jadwal Upacara'}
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
                                form="form-upacara"
                                className="cursor-pointer rounded-lg bg-[#1C5891] px-4 py-2 text-sm font-medium text-white hover:bg-[#164A7C]"
                            >
                                Simpan
                            </button>
                        </>
                    }
                >
                    <form id="form-upacara" onSubmit={simpan} className="space-y-3">
                        <div>
                            <label htmlFor="upacara-tanggal" className="mb-1 block text-sm font-medium">
                                Tanggal
                            </label>
                            <input
                                id="upacara-tanggal"
                                type="date"
                                required
                                value={tanggal}
                                onChange={(e) => setTanggal(e.target.value)}
                                className="w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                            />
                        </div>
                        <div>
                            <label htmlFor="upacara-tugas" className="mb-1 block text-sm font-medium">
                                Tugas
                            </label>
                            <input
                                id="upacara-tugas"
                                type="text"
                                required
                                value={tugas}
                                onChange={(e) => setTugas(e.target.value)}
                                className="w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                            />
                        </div>
                        <div>
                            <label htmlFor="upacara-petugas" className="mb-1 block text-sm font-medium">
                                Petugas (Guru)
                            </label>
                            <select
                                id="upacara-petugas"
                                value={petugasGuruId}
                                onChange={(e) => setPetugasGuruId(e.target.value)}
                                className="w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                            >
                                <option value="">-- Pilih Guru --</option>
                                {guru.map((g) => (
                                    <option key={g.id} value={g.id}>
                                        {g.nama_lengkap}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label htmlFor="upacara-ket" className="mb-1 block text-sm font-medium">
                                Keterangan
                            </label>
                            <input
                                id="upacara-ket"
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
