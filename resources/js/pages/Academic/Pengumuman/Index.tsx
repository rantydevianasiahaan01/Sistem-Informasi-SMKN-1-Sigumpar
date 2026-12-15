import { type FormEvent, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';

import Modal from '@/components/Modal';
import AppLayout from '@/layouts/AppLayout';
import type { SharedProps } from '@/types';

interface PengumumanRow {
    id: string;
    judul: string;
    isi: string | null;
    tanggal_berakhir: string | null;
    created_at: string | null;
    pembuat_nama: string | null;
}

interface Props {
    pengumuman: PengumumanRow[];
}

export default function PengumumanIndex({ pengumuman }: Props) {
    const { flash, errors } = usePage<SharedProps>().props;
    const [cari, setCari] = useState('');
    const [bukaModal, setBukaModal] = useState(false);
    const [sedangEdit, setSedangEdit] = useState<PengumumanRow | null>(null);
    const [konfirmasiHapus, setKonfirmasiHapus] = useState<PengumumanRow | null>(null);

    const [judul, setJudul] = useState('');
    const [isi, setIsi] = useState('');
    const [tanggalBerakhir, setTanggalBerakhir] = useState('');

    const tersaring = pengumuman.filter((item) =>
        item.judul.toLowerCase().includes(cari.toLowerCase()),
    );

    const bukaTambah = () => {
        setSedangEdit(null);
        setJudul('');
        setIsi('');
        setTanggalBerakhir('');
        setBukaModal(true);
    };

    const bukaUbah = (item: PengumumanRow) => {
        setSedangEdit(item);
        setJudul(item.judul);
        setIsi(item.isi ?? '');
        setTanggalBerakhir((item.tanggal_berakhir ?? '').slice(0, 10));
        setBukaModal(true);
    };

    const simpan = (e: FormEvent) => {
        e.preventDefault();
        const payload = {
            judul,
            isi: isi || null,
            tanggal_berakhir: tanggalBerakhir || null,
        };
        if (sedangEdit) {
            router.put(`/academic/pengumuman/${sedangEdit.id}`, payload, {
                onSuccess: () => setBukaModal(false),
            });
            return;
        }
        router.post('/academic/pengumuman', payload, {
            onSuccess: () => setBukaModal(false),
        });
    };

    const hapus = (id: string) => {
        router.delete(`/academic/pengumuman/${id}`, {
            onSuccess: () => setKonfirmasiHapus(null),
        });
    };

    return (
        <AppLayout>
            <Head title="Pengumuman" />

            <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold text-[#1B1A1E]">Pengumuman Sekolah</h1>
                        <p className="text-sm text-[#4F4E56]">
                            Kelola pengumuman resmi sekolah yang tampil di dashboard seluruh pengguna.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={bukaTambah}
                        className="cursor-pointer rounded-lg bg-[#1C5891] px-4 py-2 text-sm font-medium text-white hover:bg-[#164A7C]"
                    >
                        + Tambah Pengumuman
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

                <div className="rounded-xl border border-[#E8EAED] bg-white p-5 shadow-xs">
                    <div className="mb-4">
                        <input
                            type="search"
                            value={cari}
                            onChange={(e) => setCari(e.target.value)}
                            placeholder="Cari judul pengumuman..."
                            aria-label="Cari pengumuman"
                            className="w-full max-w-sm rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm outline-none focus:border-[#1C5891]"
                        />
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-left text-sm">
                            <thead>
                                <tr className="border-b border-[#E8EAED] bg-[#F8FAFC] text-[#4F4E56]">
                                    <th className="px-4 py-3 font-semibold">Judul</th>
                                    <th className="px-4 py-3 font-semibold">Pembuat</th>
                                    <th className="px-4 py-3 font-semibold">Berlaku Sampai</th>
                                    <th className="px-4 py-3 text-right font-semibold">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#EEF1F4]">
                                {tersaring.length === 0 ? (
                                    <tr>
                                        <td colSpan={4} className="px-4 py-8 text-center text-[#777680]">
                                            Belum ada pengumuman.
                                        </td>
                                    </tr>
                                ) : (
                                    tersaring.map((item) => (
                                        <tr key={item.id} className="hover:bg-[#FAFAFC]">
                                            <td className="px-4 py-3 font-medium text-[#1B1A1E]">
                                                <Link
                                                    href={`/pengumuman/${item.id}`}
                                                    className="hover:text-[#1C5891] hover:underline"
                                                >
                                                    {item.judul}
                                                </Link>
                                            </td>
                                            <td className="px-4 py-3 text-[#4F4E56]">
                                                {item.pembuat_nama ?? '-'}
                                            </td>
                                            <td className="px-4 py-3 text-[#4F4E56]">
                                                {item.tanggal_berakhir ? item.tanggal_berakhir.slice(0, 10) : 'Tanpa batas'}
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <div className="inline-flex items-center gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => bukaUbah(item)}
                                                        aria-label={`Ubah ${item.judul}`}
                                                        className="cursor-pointer rounded border border-[#D4D3DC] px-2.5 py-1 text-xs font-medium text-[#4F4E56] hover:bg-[#F3F2F7]"
                                                    >
                                                        Ubah
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setKonfirmasiHapus(item)}
                                                        aria-label={`Hapus ${item.judul}`}
                                                        className="cursor-pointer rounded border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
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
            </div>

            {bukaModal && (
                <Modal
                    title={sedangEdit ? 'Ubah Pengumuman' : 'Tambah Pengumuman'}
                    onClose={() => setBukaModal(false)}
                    maxWidth="lg"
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
                                form="form-pengumuman"
                                className="cursor-pointer rounded-lg bg-[#1C5891] px-4 py-2 text-sm font-medium text-white hover:bg-[#164A7C]"
                            >
                                Simpan
                            </button>
                        </>
                    }
                >
                    <form id="form-pengumuman" onSubmit={simpan} className="space-y-4">
                        <div>
                            <label htmlFor="pengumuman-judul" className="mb-1 block text-sm font-medium">
                                Judul Pengumuman
                            </label>
                            <input
                                id="pengumuman-judul"
                                type="text"
                                required
                                value={judul}
                                onChange={(e) => setJudul(e.target.value)}
                                className="w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                            />
                            {errors.judul && <p className="mt-1 text-xs text-red-600">{errors.judul}</p>}
                        </div>
                        <div>
                            <label htmlFor="pengumuman-isi" className="mb-1 block text-sm font-medium">
                                Isi Pengumuman
                            </label>
                            <textarea
                                id="pengumuman-isi"
                                rows={4}
                                value={isi}
                                onChange={(e) => setIsi(e.target.value)}
                                className="w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                            />
                        </div>
                        <div>
                            <label htmlFor="pengumuman-berakhir" className="mb-1 block text-sm font-medium">
                                Tanggal Berakhir (Opsional)
                            </label>
                            <input
                                id="pengumuman-berakhir"
                                type="date"
                                value={tanggalBerakhir}
                                onChange={(e) => setTanggalBerakhir(e.target.value)}
                                className="w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                            />
                        </div>
                    </form>
                </Modal>
            )}

            {konfirmasiHapus && (
                <Modal
                    title="Hapus Pengumuman?"
                    onClose={() => setKonfirmasiHapus(null)}
                    variant="danger"
                    maxWidth="sm"
                    footer={
                        <>
                            <button
                                type="button"
                                onClick={() => setKonfirmasiHapus(null)}
                                className="cursor-pointer rounded-lg border border-[#D4D3DC] bg-white px-4 py-2 text-sm hover:bg-gray-50"
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                onClick={() => hapus(konfirmasiHapus.id)}
                                className="cursor-pointer rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
                            >
                                Hapus
                            </button>
                        </>
                    }
                >
                    <p className="text-sm text-[#4F4E56]">
                        Pengumuman <strong>{konfirmasiHapus.judul}</strong> akan dihapus permanen.
                    </p>
                </Modal>
            )}
        </AppLayout>
    );
}
