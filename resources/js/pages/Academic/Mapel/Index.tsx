import { useState } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';

import ImportMasterBar from '@/components/ImportMasterBar';
import Modal from '@/components/Modal';
import AppLayout from '@/layouts/AppLayout';
import type { SharedProps } from '@/types';

export interface MapelItem {
    id: string;
    kode: string | null;
    nama_mapel: string;
    kkm: number;
}

interface Props {
    mapel: MapelItem[];
}

export default function MapelIndex({ mapel }: Props) {
    const { flash } = usePage<SharedProps>().props;
    const [searchQuery, setSearchQuery] = useState('');
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [selected, setSelected] = useState<MapelItem | null>(null);
    const [toDelete, setToDelete] = useState<MapelItem | null>(null);

    const { data, setData, post, put, processing, reset } = useForm({
        kode: '',
        nama_mapel: '',
        kkm: 75,
    });

    const filtered = mapel.filter((item) =>
        `${item.kode ?? ''} ${item.nama_mapel}`
            .toLowerCase()
            .includes(searchQuery.trim().toLowerCase()),
    );

    const openTambah = () => {
        setSelected(null);
        reset();
        setIsDialogOpen(true);
    };

    const openEdit = (item: MapelItem) => {
        setSelected(item);
        setData({
            kode: item.kode ?? '',
            nama_mapel: item.nama_mapel,
            kkm: item.kkm,
        });
        setIsDialogOpen(true);
    };

    const submitForm = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (selected) {
            put(`/academic/mapel/${selected.id}`, {
                onSuccess: () => {
                    setIsDialogOpen(false);
                    toast.success('Mata pelajaran diperbarui');
                },
            });
            return;
        }
        post('/academic/mapel', {
            onSuccess: () => {
                setIsDialogOpen(false);
                reset();
                toast.success('Mata pelajaran ditambahkan');
            },
        });
    };

    const hapus = (item: MapelItem) => {
        router.delete(`/academic/mapel/${item.id}`, {
            onSuccess: () => {
                setToDelete(null);
                toast.success('Mata pelajaran dihapus');
            },
        });
    };

    return (
        <AppLayout>
            <Head title="Mata Pelajaran — SMKN 1 Sigumpar" />

            <div className="w-full space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                        <h1 className="text-xl font-bold text-gray-900">Mata Pelajaran</h1>
                        <p className="text-sm text-gray-500">
                            Kelola daftar mata pelajaran dan KKM sekolah.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={openTambah}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#1C5891] px-4 py-2 text-sm font-semibold text-white hover:bg-[#164A7C]"
                    >
                        <Plus size={16} />
                        Tambah Mapel
                    </button>
                </div>

                {(flash.sukses ?? flash.error) && (
                    <div
                        role="status"
                        className={`rounded-lg border px-4 py-3 text-sm ${
                            flash.error
                                ? 'border-red-200 bg-red-50 text-red-700'
                                : 'border-green-200 bg-green-50 text-green-700'
                        }`}
                    >
                        {flash.error ?? flash.sukses}
                    </div>
                )}

                <ImportMasterBar entitas="mapel" />

                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                    <div className="p-4 border-b border-gray-100 flex items-center justify-between gap-3">
                        <div className="relative w-full max-w-xs">
                            <Search
                                size={15}
                                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                            />
                            <input
                                type="search"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Cari mata pelajaran..."
                                aria-label="Cari mata pelajaran"
                                className="w-full rounded-lg border border-gray-200 pl-9 pr-3 py-2 text-sm"
                            />
                        </div>
                        <span className="text-xs font-medium text-gray-500">
                            Total: {filtered.length}
                        </span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-gray-50 text-xs uppercase text-gray-500 border-b border-gray-100">
                                <tr>
                                    <th className="px-4 py-3">Kode</th>
                                    <th className="px-4 py-3">Nama Mata Pelajaran</th>
                                    <th className="px-4 py-3">KKM</th>
                                    <th className="px-4 py-3 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {filtered.length > 0 ? (
                                    filtered.map((item) => (
                                        <tr key={item.id} className="hover:bg-gray-50">
                                            <td className="px-4 py-3 font-mono text-xs text-gray-600">
                                                {item.kode ?? '-'}
                                            </td>
                                            <td className="px-4 py-3 font-semibold text-gray-900">
                                                {item.nama_mapel}
                                            </td>
                                            <td className="px-4 py-3 text-gray-700">{item.kkm}</td>
                                            <td className="px-4 py-3 text-right">
                                                <div className="inline-flex items-center gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => openEdit(item)}
                                                        aria-label={`Ubah ${item.nama_mapel}`}
                                                        className="rounded-lg border border-gray-200 p-1.5 text-gray-600 hover:bg-gray-100"
                                                    >
                                                        <Pencil size={14} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setToDelete(item)}
                                                        aria-label={`Hapus ${item.nama_mapel}`}
                                                        className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                                                    >
                                                        <Trash2 size={14} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td
                                            colSpan={4}
                                            className="px-4 py-10 text-center text-gray-400"
                                        >
                                            Belum ada data mata pelajaran.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {isDialogOpen && (
                <Modal
                    title={selected ? 'Ubah Mata Pelajaran' : 'Tambah Mata Pelajaran'}
                    onClose={() => setIsDialogOpen(false)}
                    footer={
                        <>
                            <button
                                type="button"
                                onClick={() => setIsDialogOpen(false)}
                                className="cursor-pointer rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                form="form-mapel"
                                disabled={processing}
                                className="cursor-pointer rounded-lg bg-[#1C5891] px-4 py-2 text-sm font-semibold text-white hover:bg-[#164A7C]"
                            >
                                Simpan
                            </button>
                        </>
                    }
                >
                    <form id="form-mapel" onSubmit={submitForm} className="space-y-4">
                        <div>
                            <label
                                htmlFor="mapel_kode"
                                className="mb-1 block text-xs font-semibold text-gray-600"
                            >
                                Kode
                            </label>
                            <input
                                id="mapel_kode"
                                value={data.kode}
                                onChange={(e) => setData('kode', e.target.value)}
                                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                            />
                        </div>
                        <div>
                            <label
                                htmlFor="mapel_nama"
                                className="mb-1 block text-xs font-semibold text-gray-600"
                            >
                                Nama Mata Pelajaran
                            </label>
                            <input
                                id="mapel_nama"
                                value={data.nama_mapel}
                                onChange={(e) => setData('nama_mapel', e.target.value)}
                                required
                                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                            />
                        </div>
                        <div>
                            <label
                                htmlFor="mapel_kkm"
                                className="mb-1 block text-xs font-semibold text-gray-600"
                            >
                                KKM
                            </label>
                            <input
                                id="mapel_kkm"
                                type="number"
                                min={0}
                                max={100}
                                value={data.kkm}
                                onChange={(e) => setData('kkm', Number(e.target.value))}
                                required
                                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                            />
                        </div>
                    </form>
                </Modal>
            )}

            {toDelete && (
                <Modal
                    title="Hapus Mata Pelajaran"
                    onClose={() => setToDelete(null)}
                    variant="danger"
                    maxWidth="sm"
                    footer={
                        <>
                            <button
                                type="button"
                                onClick={() => setToDelete(null)}
                                className="cursor-pointer rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50"
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                onClick={() => hapus(toDelete)}
                                className="cursor-pointer rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
                            >
                                Hapus
                            </button>
                        </>
                    }
                >
                    <p className="text-sm text-gray-600">
                        Yakin ingin menghapus{' '}
                        <span className="font-semibold">{toDelete.nama_mapel}</span>?
                    </p>
                </Modal>
            )}
        </AppLayout>
    );
}
