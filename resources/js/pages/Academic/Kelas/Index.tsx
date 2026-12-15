import { useState } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';

import ImportMasterBar from '@/components/ImportMasterBar';
import Modal from '@/components/Modal';
import AppLayout from '@/layouts/AppLayout';
import type { SharedProps } from '@/types';

export interface KelasItem {
    id: string;
    nama_kelas: string;
    tingkat: string;
    jurusan: string | null;
    rombel_id: string | null;
    wali_kelas_guru_id: string | null;
    wali_kelas_nama: string | null;
}

export interface GuruOption {
    id: string;
    nama_lengkap: string;
    nip: string | null;
}

interface Props {
    kelas: KelasItem[];
    guru: GuruOption[];
    tahunAktif: { id: string; label: string } | null;
}

export default function KelasIndex({ kelas, guru, tahunAktif }: Props) {
    const { flash } = usePage<SharedProps>().props;
    const [searchQuery, setSearchQuery] = useState('');
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [selected, setSelected] = useState<KelasItem | null>(null);
    const [toDelete, setToDelete] = useState<KelasItem | null>(null);

    const { data, setData, post, put, processing, reset } = useForm({
        nama_kelas: '',
        tingkat: 'X',
        jurusan: '',
        wali_kelas_guru_id: '',
    });

    const filtered = kelas.filter((item) =>
        `${item.nama_kelas} ${item.tingkat} ${item.jurusan ?? ''}`
            .toLowerCase()
            .includes(searchQuery.trim().toLowerCase()),
    );

    const openTambah = () => {
        setSelected(null);
        reset();
        setIsDialogOpen(true);
    };

    const openEdit = (item: KelasItem) => {
        setSelected(item);
        setData({
            nama_kelas: item.nama_kelas,
            tingkat: item.tingkat,
            jurusan: item.jurusan ?? '',
            wali_kelas_guru_id: item.wali_kelas_guru_id ?? '',
        });
        setIsDialogOpen(true);
    };

    const submitForm = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (selected) {
            put(`/academic/kelas/${selected.id}`, {
                onSuccess: () => {
                    setIsDialogOpen(false);
                    toast.success('Data kelas diperbarui');
                },
            });
            return;
        }
        post('/academic/kelas', {
            onSuccess: () => {
                setIsDialogOpen(false);
                reset();
                toast.success('Data kelas ditambahkan');
            },
        });
    };

    const hapus = (item: KelasItem) => {
        router.delete(`/academic/kelas/${item.id}`, {
            onSuccess: () => {
                setToDelete(null);
                toast.success('Data kelas dihapus');
            },
        });
    };

    return (
        <AppLayout>
            <Head title="Data Kelas — SMKN 1 Sigumpar" />

            <div className="w-full space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                        <h1 className="text-xl font-bold text-gray-900">Data Kelas &amp; Rombel</h1>
                        <p className="text-sm text-gray-500">
                            Tahun ajaran aktif: {tahunAktif?.label ?? 'Belum ada'}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={openTambah}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#1C5891] px-4 py-2 text-sm font-semibold text-white hover:bg-[#164A7C]"
                    >
                        <Plus size={16} />
                        Tambah Kelas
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

                <ImportMasterBar entitas="kelas" />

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
                                placeholder="Cari kelas..."
                                aria-label="Cari kelas"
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
                                    <th className="px-4 py-3">Nama Kelas</th>
                                    <th className="px-4 py-3">Tingkat</th>
                                    <th className="px-4 py-3">Jurusan</th>
                                    <th className="px-4 py-3">Wali Kelas</th>
                                    <th className="px-4 py-3 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {filtered.length > 0 ? (
                                    filtered.map((item) => (
                                        <tr key={item.id} className="hover:bg-gray-50">
                                            <td className="px-4 py-3 font-semibold text-gray-900">
                                                {item.nama_kelas}
                                            </td>
                                            <td className="px-4 py-3 text-gray-600">{item.tingkat}</td>
                                            <td className="px-4 py-3 text-gray-600">
                                                {item.jurusan ?? '-'}
                                            </td>
                                            <td className="px-4 py-3 text-gray-600">
                                                {item.wali_kelas_nama ?? '-'}
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <div className="inline-flex items-center gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => openEdit(item)}
                                                        aria-label={`Ubah ${item.nama_kelas}`}
                                                        className="rounded-lg border border-gray-200 p-1.5 text-gray-600 hover:bg-gray-100"
                                                    >
                                                        <Pencil size={14} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setToDelete(item)}
                                                        aria-label={`Hapus ${item.nama_kelas}`}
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
                                            colSpan={5}
                                            className="px-4 py-10 text-center text-gray-400"
                                        >
                                            Belum ada data kelas.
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
                    title={selected ? 'Ubah Kelas' : 'Tambah Kelas'}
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
                                form="form-kelas"
                                disabled={processing}
                                className="cursor-pointer rounded-lg bg-[#1C5891] px-4 py-2 text-sm font-semibold text-white hover:bg-[#164A7C]"
                            >
                                Simpan
                            </button>
                        </>
                    }
                >
                    <form id="form-kelas" onSubmit={submitForm} className="space-y-4">
                        <div>
                            <label
                                htmlFor="kelas_nama"
                                className="mb-1 block text-xs font-semibold text-gray-600"
                            >
                                Nama Kelas
                            </label>
                            <input
                                id="kelas_nama"
                                value={data.nama_kelas}
                                onChange={(e) => setData('nama_kelas', e.target.value)}
                                required
                                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label
                                    htmlFor="kelas_tingkat"
                                    className="mb-1 block text-xs font-semibold text-gray-600"
                                >
                                    Tingkat
                                </label>
                                <select
                                    id="kelas_tingkat"
                                    value={data.tingkat}
                                    onChange={(e) => setData('tingkat', e.target.value)}
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                                >
                                    <option value="X">X</option>
                                    <option value="XI">XI</option>
                                    <option value="XII">XII</option>
                                </select>
                            </div>
                            <div>
                                <label
                                    htmlFor="kelas_jurusan"
                                    className="mb-1 block text-xs font-semibold text-gray-600"
                                >
                                    Jurusan
                                </label>
                                <input
                                    id="kelas_jurusan"
                                    value={data.jurusan}
                                    onChange={(e) => setData('jurusan', e.target.value)}
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                                />
                            </div>
                        </div>
                        <div>
                            <label
                                htmlFor="kelas_wali"
                                className="mb-1 block text-xs font-semibold text-gray-600"
                            >
                                Wali Kelas
                            </label>
                            <select
                                id="kelas_wali"
                                value={data.wali_kelas_guru_id}
                                onChange={(e) => setData('wali_kelas_guru_id', e.target.value)}
                                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                            >
                                <option value="">— Belum ditentukan —</option>
                                {guru.map((g) => (
                                    <option key={g.id} value={g.id}>
                                        {g.nama_lengkap}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </form>
                </Modal>
            )}

            {toDelete && (
                <Modal
                    title="Hapus Kelas"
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
                        Yakin ingin menghapus kelas{' '}
                        <span className="font-semibold">{toDelete.nama_kelas}</span>?
                    </p>
                </Modal>
            )}
        </AppLayout>
    );
}
