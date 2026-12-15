import { useState } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import { CheckCircle2, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';

import Modal from '@/components/Modal';
import AppLayout from '@/layouts/AppLayout';
import type { SharedProps } from '@/types';

export interface TahunAjaranItem {
    id: string;
    label: string;
    tanggal_mulai: string | null;
    tanggal_selesai: string | null;
    is_active: boolean;
}

interface Props {
    tahunAjaran: TahunAjaranItem[];
}

function formatTanggal(value: string | null): string {
    if (!value) return '-';
    return new Date(value).toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });
}

export default function TahunAjaranIndex({ tahunAjaran }: Props) {
    const { flash, errors } = usePage<SharedProps>().props;
    const [searchQuery, setSearchQuery] = useState('');
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [selected, setSelected] = useState<TahunAjaranItem | null>(null);
    const [toDelete, setToDelete] = useState<TahunAjaranItem | null>(null);

    const { data, setData, post, put, processing, reset } = useForm({
        label: '',
        tanggal_mulai: '',
        tanggal_selesai: '',
        is_active: false,
    });

    const filtered = tahunAjaran.filter((item) =>
        item.label.toLowerCase().includes(searchQuery.trim().toLowerCase()),
    );

    const openTambah = () => {
        setSelected(null);
        reset();
        setIsDialogOpen(true);
    };

    const openEdit = (item: TahunAjaranItem) => {
        setSelected(item);
        setData({
            label: item.label,
            tanggal_mulai: item.tanggal_mulai ?? '',
            tanggal_selesai: item.tanggal_selesai ?? '',
            is_active: item.is_active,
        });
        setIsDialogOpen(true);
    };

    const submitForm = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (selected) {
            put(`/academic/tahun-ajaran/${selected.id}`, {
                onSuccess: () => {
                    setIsDialogOpen(false);
                    toast.success('Tahun ajaran diperbarui');
                },
            });
            return;
        }
        post('/academic/tahun-ajaran', {
            onSuccess: () => {
                setIsDialogOpen(false);
                reset();
                toast.success('Tahun ajaran ditambahkan');
            },
        });
    };

    const aktifkan = (item: TahunAjaranItem) => {
        router.post(
            `/academic/tahun-ajaran/${item.id}/aktifkan`,
            {},
            { onSuccess: () => toast.success(`Tahun ajaran ${item.label} diaktifkan`) },
        );
    };

    const hapus = (item: TahunAjaranItem) => {
        router.delete(`/academic/tahun-ajaran/${item.id}`, {
            onSuccess: () => {
                setToDelete(null);
                toast.success('Tahun ajaran dihapus');
            },
        });
    };

    return (
        <AppLayout>
            <Head title="Tahun Ajaran — SMKN 1 Sigumpar" />

            <div className="w-full space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                        <h1 className="text-xl font-bold text-gray-900">Tahun Ajaran</h1>
                        <p className="text-sm text-gray-500">
                            Kelola tahun ajaran akademik dan tentukan tahun ajaran aktif.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={openTambah}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#1C5891] px-4 py-2 text-sm font-semibold text-white hover:bg-[#164A7C]"
                    >
                        <Plus size={16} />
                        Tambah Tahun Ajaran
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
                                placeholder="Cari tahun ajaran..."
                                aria-label="Cari tahun ajaran"
                                className="w-full rounded-lg border border-gray-200 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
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
                                    <th className="px-4 py-3">Tahun Ajaran</th>
                                    <th className="px-4 py-3">Tanggal Mulai</th>
                                    <th className="px-4 py-3">Tanggal Selesai</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {filtered.length > 0 ? (
                                    filtered.map((item) => (
                                        <tr key={item.id} className="hover:bg-gray-50">
                                            <td className="px-4 py-3 font-semibold text-gray-900">
                                                {item.label}
                                            </td>
                                            <td className="px-4 py-3 text-gray-600">
                                                {formatTanggal(item.tanggal_mulai)}
                                            </td>
                                            <td className="px-4 py-3 text-gray-600">
                                                {formatTanggal(item.tanggal_selesai)}
                                            </td>
                                            <td className="px-4 py-3">
                                                {item.is_active ? (
                                                    <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2.5 py-0.5 text-xs font-semibold text-green-700">
                                                        <CheckCircle2 size={12} />
                                                        Aktif
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-600">
                                                        Nonaktif
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <div className="inline-flex items-center gap-2">
                                                    {!item.is_active && (
                                                        <button
                                                            type="button"
                                                            onClick={() => aktifkan(item)}
                                                            className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                                                        >
                                                            Aktifkan
                                                        </button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={() => openEdit(item)}
                                                        aria-label={`Ubah ${item.label}`}
                                                        className="rounded-lg border border-gray-200 p-1.5 text-gray-600 hover:bg-gray-100"
                                                    >
                                                        <Pencil size={14} />
                                                    </button>
                                                    {!item.is_active && (
                                                        <button
                                                            type="button"
                                                            onClick={() => setToDelete(item)}
                                                            aria-label={`Hapus ${item.label}`}
                                                            className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                                                        >
                                                            <Trash2 size={14} />
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td
                                            colSpan={5}
                                            className="px-4 py-10 text-center text-gray-400"
                                        >
                                            Belum ada data tahun ajaran.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Modal Tambah / Edit */}
            {isDialogOpen && (
                <Modal
                    title={selected ? 'Ubah Tahun Ajaran' : 'Tambah Tahun Ajaran'}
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
                                form="form-tahun-ajaran"
                                disabled={processing}
                                className="cursor-pointer rounded-lg bg-[#1C5891] px-4 py-2 text-sm font-semibold text-white hover:bg-[#164A7C]"
                            >
                                Simpan
                            </button>
                        </>
                    }
                >
                    <form id="form-tahun-ajaran" onSubmit={submitForm} className="space-y-4">
                        {errors.label && (
                            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                                {errors.label}
                            </div>
                        )}

                        <div>
                            <label
                                htmlFor="ta_label"
                                className="mb-1 block text-xs font-semibold text-gray-600"
                            >
                                Label (contoh: 2026/2027)
                            </label>
                            <input
                                id="ta_label"
                                value={data.label}
                                onChange={(e) => setData('label', e.target.value)}
                                required
                                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label
                                    htmlFor="ta_mulai"
                                    className="mb-1 block text-xs font-semibold text-gray-600"
                                >
                                    Tanggal Mulai
                                </label>
                                <input
                                    id="ta_mulai"
                                    type="date"
                                    value={data.tanggal_mulai}
                                    onChange={(e) => setData('tanggal_mulai', e.target.value)}
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                                />
                            </div>
                            <div>
                                <label
                                    htmlFor="ta_selesai"
                                    className="mb-1 block text-xs font-semibold text-gray-600"
                                >
                                    Tanggal Selesai
                                </label>
                                <input
                                    id="ta_selesai"
                                    type="date"
                                    value={data.tanggal_selesai}
                                    onChange={(e) => setData('tanggal_selesai', e.target.value)}
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                                />
                            </div>
                        </div>

                        <label className="flex items-center gap-2 text-sm text-gray-700">
                            <input
                                type="checkbox"
                                checked={data.is_active}
                                onChange={(e) => setData('is_active', e.target.checked)}
                            />
                            Jadikan tahun ajaran aktif
                        </label>
                    </form>
                </Modal>
            )}

            {/* Modal Hapus */}
            {toDelete && (
                <Modal
                    title="Hapus Tahun Ajaran"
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
                        Yakin ingin menghapus tahun ajaran{' '}
                        <span className="font-semibold">{toDelete.label}</span>?
                    </p>
                </Modal>
            )}
        </AppLayout>
    );
}
