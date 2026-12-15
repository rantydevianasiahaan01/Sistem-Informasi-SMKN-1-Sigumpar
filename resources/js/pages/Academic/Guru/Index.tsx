import { useState } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import { KeyRound, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';

import ImportMasterBar from '@/components/ImportMasterBar';
import Modal from '@/components/Modal';
import AppLayout from '@/layouts/AppLayout';
import type { SharedProps } from '@/types';

export interface GuruItem {
    id: string;
    nip: string | null;
    nama_lengkap: string;
    email: string | null;
    no_telepon: string | null;
    jabatan: string | null;
}

export interface AkunGuruItem {
    id: string;
    guru_id: string;
    username: string;
    role_id?: string;
    role_nama: string;
    role_label: string;
    is_aktif: boolean;
    /** Semua peran akun (K-30): peran utama lebih dulu. */
    peran?: RoleOption[];
}

export interface RoleOption {
    id: string;
    nama: string;
    label: string;
}

/** Daftar peran akun; data lama tanpa `peran` memakai peran utama saja. */
export function peranAkun(akun: AkunGuruItem): RoleOption[] {
    return akun.peran ?? [{ id: akun.role_id ?? '', nama: akun.role_nama, label: akun.role_label }];
}

interface PilihPeranProps {
    idPrefix: string;
    roles: RoleOption[];
    terpilih: string[];
    onChange: (ids: string[]) => void;
}

/** Kotak centang peran. Peran yang dicentang pertama menjadi peran utama. */
function PilihPeran({ idPrefix, roles, terpilih, onChange }: PilihPeranProps) {
    const ubah = (id: string, centang: boolean) => {
        onChange(centang ? [...terpilih, id] : terpilih.filter((x) => x !== id));
    };

    return (
        <fieldset>
            <legend className="mb-1 block text-xs font-semibold text-gray-600">
                Peran (boleh lebih dari satu)
            </legend>
            <div className="grid grid-cols-2 gap-2">
                {roles.map((r) => (
                    <label
                        key={r.id}
                        htmlFor={`${idPrefix}-${r.id}`}
                        className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-700"
                    >
                        <input
                            id={`${idPrefix}-${r.id}`}
                            type="checkbox"
                            checked={terpilih.includes(r.id)}
                            onChange={(e) => ubah(r.id, e.target.checked)}
                        />
                        {r.label}
                        {terpilih[0] === r.id && (
                            <span className="ml-auto text-[10px] font-semibold text-blue-700">utama</span>
                        )}
                    </label>
                ))}
            </div>
        </fieldset>
    );
}

interface Props {
    guru: GuruItem[];
    akunPerGuru: Record<string, AkunGuruItem[]>;
    roles: RoleOption[];
}

export default function GuruIndex({ guru, akunPerGuru, roles }: Props) {
    const { flash } = usePage<SharedProps>().props;
    const [searchQuery, setSearchQuery] = useState('');
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [selected, setSelected] = useState<GuruItem | null>(null);
    const [akunTarget, setAkunTarget] = useState<GuruItem | null>(null);
    const [peranTarget, setPeranTarget] = useState<AkunGuruItem | null>(null);
    const [toDelete, setToDelete] = useState<GuruItem | null>(null);

    const { data, setData, post, put, processing, reset } = useForm({
        nip: '',
        nama_lengkap: '',
        email: '',
        no_telepon: '',
        jabatan: '',
    });

    const akunForm = useForm({
        username: '',
        role_ids: roles[0] ? [roles[0].id] : ([] as string[]),
        password: '',
    });

    const peranForm = useForm({ role_ids: [] as string[] });

    const openPeran = (akun: AkunGuruItem) => {
        setPeranTarget(akun);
        peranForm.setData('role_ids', peranAkun(akun).map((r) => r.id));
    };

    const submitPeran = (e: React.FormEvent<HTMLFormElement>, akun: AkunGuruItem) => {
        e.preventDefault();
        peranForm.put(`/academic/guru/akun/${akun.id}/peran`, {
            onSuccess: () => {
                setPeranTarget(null);
                toast.success('Peran akun diperbarui');
            },
        });
    };

    const filtered = guru.filter((item) =>
        `${item.nip ?? ''} ${item.nama_lengkap} ${item.jabatan ?? ''}`
            .toLowerCase()
            .includes(searchQuery.trim().toLowerCase()),
    );

    const openTambah = () => {
        setSelected(null);
        reset();
        setIsDialogOpen(true);
    };

    const openEdit = (item: GuruItem) => {
        setSelected(item);
        setData({
            nip: item.nip ?? '',
            nama_lengkap: item.nama_lengkap,
            email: item.email ?? '',
            no_telepon: item.no_telepon ?? '',
            jabatan: item.jabatan ?? '',
        });
        setIsDialogOpen(true);
    };

    const submitForm = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (selected) {
            put(`/academic/guru/${selected.id}`, {
                onSuccess: () => {
                    setIsDialogOpen(false);
                    toast.success('Data guru diperbarui');
                },
            });
            return;
        }
        post('/academic/guru', {
            onSuccess: () => {
                setIsDialogOpen(false);
                reset();
                toast.success('Data guru ditambahkan');
            },
        });
    };

    const submitAkun = (e: React.FormEvent<HTMLFormElement>, target: GuruItem) => {
        e.preventDefault();
        akunForm.post(`/academic/guru/${target.id}/akun`, {
            onSuccess: () => {
                setAkunTarget(null);
                akunForm.reset();
                toast.success('Akun login dibuat');
            },
        });
    };

    const hapus = (item: GuruItem) => {
        router.delete(`/academic/guru/${item.id}`, {
            onSuccess: () => {
                setToDelete(null);
                toast.success('Data guru dihapus');
            },
        });
    };

    return (
        <AppLayout>
            <Head title="Data Guru — SMKN 1 Sigumpar" />

            <div className="w-full space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                        <h1 className="text-xl font-bold text-gray-900">Data Guru</h1>
                        <p className="text-sm text-gray-500">
                            Kelola data guru dan pembuatan akun login per peran.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={openTambah}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#1C5891] px-4 py-2 text-sm font-semibold text-white hover:bg-[#164A7C]"
                    >
                        <Plus size={16} />
                        Tambah Guru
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

                <ImportMasterBar entitas="guru" />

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
                                placeholder="Cari guru..."
                                aria-label="Cari guru"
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
                                    <th className="px-4 py-3">NIP</th>
                                    <th className="px-4 py-3">Nama Lengkap</th>
                                    <th className="px-4 py-3">Jabatan</th>
                                    <th className="px-4 py-3">Akun</th>
                                    <th className="px-4 py-3 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {filtered.length > 0 ? (
                                    filtered.map((item) => {
                                        const akunList = akunPerGuru[item.id] ?? [];
                                        return (
                                            <tr key={item.id} className="hover:bg-gray-50">
                                                <td className="px-4 py-3 font-mono text-xs text-gray-600">
                                                    {item.nip ?? '-'}
                                                </td>
                                                <td className="px-4 py-3 font-semibold text-gray-900">
                                                    {item.nama_lengkap}
                                                </td>
                                                <td className="px-4 py-3 text-gray-600">
                                                    {item.jabatan ?? '-'}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <div className="flex flex-wrap gap-1">
                                                        {akunList.length > 0 ? (
                                                            akunList.map((a) => (
                                                                <button
                                                                    type="button"
                                                                    key={a.id}
                                                                    onClick={() => openPeran(a)}
                                                                    aria-label={`Ubah peran ${a.username}`}
                                                                    title="Klik untuk mengubah peran"
                                                                    className="cursor-pointer rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                                                                >
                                                                    {a.username} (
                                                                    {peranAkun(a)
                                                                        .map((r) => r.label)
                                                                        .join(', ')}
                                                                    )
                                                                </button>
                                                            ))
                                                        ) : (
                                                            <span className="text-xs text-gray-400">
                                                                Belum ada akun
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 text-right">
                                                    <div className="inline-flex items-center gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => setAkunTarget(item)}
                                                            aria-label={`Buat akun ${item.nama_lengkap}`}
                                                            className="rounded-lg border border-blue-200 bg-blue-50 p-1.5 text-blue-700 hover:bg-blue-100"
                                                        >
                                                            <KeyRound size={14} />
                                                        </button>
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
                                        );
                                    })
                                ) : (
                                    <tr>
                                        <td
                                            colSpan={5}
                                            className="px-4 py-10 text-center text-gray-400"
                                        >
                                            Belum ada data guru.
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
                    title={selected ? 'Ubah Guru' : 'Tambah Guru'}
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
                                form="form-guru"
                                disabled={processing}
                                className="cursor-pointer rounded-lg bg-[#1C5891] px-4 py-2 text-sm font-semibold text-white hover:bg-[#164A7C]"
                            >
                                Simpan
                            </button>
                        </>
                    }
                >
                    <form id="form-guru" onSubmit={submitForm} className="space-y-4">
                        <div>
                            <label
                                htmlFor="guru_nip"
                                className="mb-1 block text-xs font-semibold text-gray-600"
                            >
                                NIP
                            </label>
                            <input
                                id="guru_nip"
                                value={data.nip}
                                onChange={(e) => setData('nip', e.target.value)}
                                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                            />
                        </div>
                        <div>
                            <label
                                htmlFor="guru_nama"
                                className="mb-1 block text-xs font-semibold text-gray-600"
                            >
                                Nama Lengkap
                            </label>
                            <input
                                id="guru_nama"
                                value={data.nama_lengkap}
                                onChange={(e) => setData('nama_lengkap', e.target.value)}
                                required
                                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label
                                    htmlFor="guru_email"
                                    className="mb-1 block text-xs font-semibold text-gray-600"
                                >
                                    Email
                                </label>
                                <input
                                    id="guru_email"
                                    type="email"
                                    value={data.email}
                                    onChange={(e) => setData('email', e.target.value)}
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                                />
                            </div>
                            <div>
                                <label
                                    htmlFor="guru_telp"
                                    className="mb-1 block text-xs font-semibold text-gray-600"
                                >
                                    No. Telepon
                                </label>
                                <input
                                    id="guru_telp"
                                    value={data.no_telepon}
                                    onChange={(e) => setData('no_telepon', e.target.value)}
                                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                                />
                            </div>
                        </div>
                        <div>
                            <label
                                htmlFor="guru_jabatan"
                                className="mb-1 block text-xs font-semibold text-gray-600"
                            >
                                Jabatan
                            </label>
                            <input
                                id="guru_jabatan"
                                value={data.jabatan}
                                onChange={(e) => setData('jabatan', e.target.value)}
                                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                            />
                        </div>
                    </form>
                </Modal>
            )}

            {akunTarget && (
                <Modal
                    title={`Buat Akun — ${akunTarget.nama_lengkap}`}
                    onClose={() => setAkunTarget(null)}
                    closeLabel="Tutup modal akun"
                    footer={
                        <>
                            <button
                                type="button"
                                onClick={() => setAkunTarget(null)}
                                className="cursor-pointer rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                form="form-guru-akun"
                                disabled={akunForm.processing || akunForm.data.role_ids.length === 0}
                                className="cursor-pointer rounded-lg bg-[#1C5891] px-4 py-2 text-sm font-semibold text-white hover:bg-[#164A7C]"
                            >
                                Buat Akun
                            </button>
                        </>
                    }
                >
                    <form id="form-guru-akun" onSubmit={(e) => submitAkun(e, akunTarget)} className="space-y-4">
                        <div>
                            <label
                                htmlFor="akun_username"
                                className="mb-1 block text-xs font-semibold text-gray-600"
                            >
                                Username
                            </label>
                            <input
                                id="akun_username"
                                value={akunForm.data.username}
                                onChange={(e) => akunForm.setData('username', e.target.value)}
                                required
                                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                            />
                        </div>
                        <PilihPeran
                            idPrefix="akun-peran"
                            roles={roles}
                            terpilih={akunForm.data.role_ids}
                            onChange={(ids) => akunForm.setData('role_ids', ids)}
                        />
                        <div>
                            <label
                                htmlFor="akun_password"
                                className="mb-1 block text-xs font-semibold text-gray-600"
                            >
                                Password Awal (min. 8 karakter)
                            </label>
                            <input
                                id="akun_password"
                                type="password"
                                value={akunForm.data.password}
                                onChange={(e) => akunForm.setData('password', e.target.value)}
                                required
                                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                            />
                        </div>
                    </form>
                </Modal>
            )}

            {peranTarget && (
                <Modal
                    title={`Ubah Peran — ${peranTarget.username}`}
                    onClose={() => setPeranTarget(null)}
                    closeLabel="Tutup modal peran"
                    footer={
                        <>
                            <button
                                type="button"
                                onClick={() => setPeranTarget(null)}
                                className="cursor-pointer rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                form="form-guru-peran"
                                disabled={peranForm.processing || peranForm.data.role_ids.length === 0}
                                className="cursor-pointer rounded-lg bg-[#1C5891] px-4 py-2 text-sm font-semibold text-white hover:bg-[#164A7C] disabled:opacity-50"
                            >
                                Simpan Peran
                            </button>
                        </>
                    }
                >
                    <form id="form-guru-peran" onSubmit={(e) => submitPeran(e, peranTarget)} className="space-y-4">
                        <PilihPeran
                            idPrefix="ubah-peran"
                            roles={roles}
                            terpilih={peranForm.data.role_ids}
                            onChange={(ids) => peranForm.setData('role_ids', ids)}
                        />
                        <p className="text-xs text-gray-500">
                            Peran yang dicentang pertama menjadi peran utama. Akun akan melihat semua menu dari peran
                            yang dicentang.
                        </p>
                    </form>
                </Modal>
            )}

            {toDelete && (
                <Modal
                    title="Hapus Guru"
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
