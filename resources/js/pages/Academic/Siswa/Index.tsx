import { useState } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';

import ImportMasterBar from '@/components/ImportMasterBar';
import Modal from '@/components/Modal';
import AppLayout from '@/layouts/AppLayout';
import type { SharedProps } from '@/types';

export interface SiswaItem {
    id: string;
    nisn: string;
    nama_lengkap: string;
    jenis_kelamin: string | null;
    kelas_tahun_ajaran_id: string | null;
    status_rombel: string | null;
    nama_kelas: string | null;
}

export interface RombelOption {
    id: string;
    nama_kelas: string;
    tingkat: string;
}

interface Props {
    siswa: SiswaItem[];
    rombel: RombelOption[];
}

export default function SiswaIndex({ siswa, rombel }: Props) {
    const { flash } = usePage<SharedProps>().props;
    const [searchQuery, setSearchQuery] = useState('');
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [selected, setSelected] = useState<SiswaItem | null>(null);
    const [toDelete, setToDelete] = useState<SiswaItem | null>(null);

    const { data, setData, post, put, processing, reset } = useForm({
        nisn: '',
        nama_lengkap: '',
        jenis_kelamin: 'L',
        kelas_tahun_ajaran_id: '',
    });

    const filtered = siswa.filter((item) =>
        `${item.nisn} ${item.nama_lengkap} ${item.nama_kelas ?? ''}`
            .toLowerCase()
            .includes(searchQuery.trim().toLowerCase()),
    );

    const openTambah = () => {
        setSelected(null);
        reset();
        setIsDialogOpen(true);
    };

    const openEdit = (item: SiswaItem) => {
        setSelected(item);
        setData({
            nisn: item.nisn,
            nama_lengkap: item.nama_lengkap,
            jenis_kelamin: item.jenis_kelamin ?? 'L',
            kelas_tahun_ajaran_id: item.kelas_tahun_ajaran_id ?? '',
        });
        setIsDialogOpen(true);
    };

    const submitForm = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (selected) {
            put(`/academic/siswa/${selected.id}`, {
                onSuccess: () => {
                    setIsDialogOpen(false);
                    toast.success('Data siswa diperbarui');
                },
            });
            return;
        }
        post('/academic/siswa', {
            onSuccess: () => {
                setIsDialogOpen(false);
                reset();
                toast.success('Data siswa ditambahkan');
            },
        });
    };

    const hapus = (item: SiswaItem) => {
        router.delete(`/academic/siswa/${item.id}`, {
            onSuccess: () => {
                setToDelete(null);
                toast.success('Data siswa dihapus');
            },
        });
    };

    return (
        <AppLayout>
            <Head title="Data Siswa — SMKN 1 Sigumpar" />

            <div className="w-full space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                        <h1 className="text-xl font-bold text-gray-900">Data Siswa</h1>
                        <p className="text-sm text-gray-500">
                            Kelola data siswa dan penempatan rombel tahun ajaran aktif.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={openTambah}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#1C5891] px-4 py-2 text-sm font-semibold text-white hover:bg-[#164A7C]"
                    >
                        <Plus size={16} />
                        Tambah Siswa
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

                <ImportMasterBar entitas="siswa" />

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
                                placeholder="Cari NISN / nama siswa..."
                                aria-label="Cari siswa"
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
                                    <th className="px-4 py-3">NISN</th>
                                    <th className="px-4 py-3">Nama Lengkap</th>
                                    <th className="px-4 py-3">JK</th>
                                    <th className="px-4 py-3">Kelas</th>
                                    <th className="px-4 py-3 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {filtered.length > 0 ? (
                                    filtered.map((item) => (
                                        <tr key={item.id} className="hover:bg-gray-50">
                                            <td className="px-4 py-3 font-mono text-xs text-gray-600">
                                                {item.nisn}
                                            </td>
                                            <td className="px-4 py-3 font-semibold text-gray-900">
                                                {item.nama_lengkap}
                                            </td>
                                            <td className="px-4 py-3 text-gray-600">
                                                {item.jenis_kelamin ?? '-'}
                                            </td>
                                            <td className="px-4 py-3 text-gray-600">
                                                {item.nama_kelas ?? '-'}
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <div className="inline-flex items-center gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => openEdit(item)}
                                                        aria-label={`Ubah ${item.nama_lengkap}`}
                                                        className="rounded-lg border border-gray-200 p-1.5 text-gray-600 hover:bg-gray-100"
                                                    >
                                                        <Pencil size={14} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setToDelete(item)}
                                                        aria-label={`Hapus ${item.nama_lengkap}`}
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
                                            Belum ada data siswa.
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
                    title={selected ? 'Ubah Siswa' : 'Tambah Siswa'}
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
                                form="form-siswa"
                                disabled={processing}
                                className="cursor-pointer rounded-lg bg-[#1C5891] px-4 py-2 text-sm font-semibold text-white hover:bg-[#164A7C]"
                            >
                                Simpan
                            </button>
                        </>
                    }
                >
                    <form id="form-siswa" onSubmit={submitForm} className="space-y-4">
                        <div>
                            <label
                                htmlFor="siswa_nisn"
                                className="mb-1 block text-xs font-semibold text-gray-600"
                            >
                                NISN
                            </label>
                            <input
                                id="siswa_nisn"
                                value={data.nisn}
                                onChange={(e) => setData('nisn', e.target.value)}
                                required
                                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                            />
                        </div>
                        <div>
                            <label
                                htmlFor="siswa_nama"
                                className="mb-1 block text-xs font-semibold text-gray-600"
                            >
                                Nama Lengkap
                            </label>
                            <input
                                id="siswa_nama"
                                value={data.nama_lengkap}
                                onChange={(e) => setData('nama_lengkap', e.target.value)}
                                required
                                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label
                                    htmlFor="siswa_jk"
                                    className="mb-1 block text-xs font-semibold text-gray-600"
                                >
                                    Jenis Kelamin
                                </label>
                                <select
                                    id="siswa_jk"
                                    value={data.jenis_kelamin}
                                    onChange={(e) => setData('jenis_kelamin', e.target.value)}
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                                >
                                    <option value="L">Laki-laki</option>
                                    <option value="P">Perempuan</option>
                                </select>
                            </div>
                            <div>
                                <label
                                    htmlFor="siswa_rombel"
                                    className="mb-1 block text-xs font-semibold text-gray-600"
                                >
                                    Kelas (Rombel)
                                </label>
                                <select
                                    id="siswa_rombel"
                                    value={data.kelas_tahun_ajaran_id}
                                    onChange={(e) =>
                                        setData('kelas_tahun_ajaran_id', e.target.value)
                                    }
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                                >
                                    <option value="">— Belum ditempatkan —</option>
                                    {rombel.map((r) => (
                                        <option key={r.id} value={r.id}>
                                            {r.nama_kelas}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    </form>
                </Modal>
            )}

            {toDelete && (
                <Modal
                    title="Hapus Siswa"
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
                        <span className="font-semibold">{toDelete.nama_lengkap}</span>?
                    </p>
                </Modal>
            )}
        </AppLayout>
    );
}
