import { type ReactNode, useRef, useState } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import {
    BookOpen,
    Camera,
    Eye,
    EyeOff,
    IdCard,
    KeyRound,
    LogOut,
    Mail,
    Phone,
    Shield,
    Trash2,
    User,
} from 'lucide-react';
import toast from 'react-hot-toast';

import { LABEL_PERAN, labelSemuaPeran } from '@/config/menuByRole';
import AppLayout from '@/layouts/AppLayout';
import type { SharedProps } from '@/types';

export interface GuruProfil {
    id: string;
    nip: string | null;
    nama_lengkap: string;
    email: string | null;
    no_telepon: string | null;
    jabatan: string | null;
    mata_pelajaran: string | null;
}

interface Props {
    guru: GuruProfil | null;
}

function Baris({ icon, label, value }: { icon: ReactNode; label: string; value: string | null }) {
    return (
        <div className="flex items-start gap-3 py-3 border-b border-gray-100 last:border-0">
            <span className="text-gray-400 mt-0.5 flex-shrink-0">{icon}</span>
            <div className="flex-1 min-w-0">
                <p className="text-xs text-gray-500 mb-0.5">{label}</p>
                <p className="text-sm font-semibold text-gray-800 break-words">{value ?? '-'}</p>
            </div>
        </div>
    );
}

export default function ProfileIndex({ guru }: Props) {
    const { auth, errors: pageErrors } = usePage<SharedProps>().props;
    const user = auth.user;
    const nama = user?.nama_lengkap ?? 'Pengguna';
    const username = user?.username ?? '-';
    const email = user?.email ?? null;
    const roles = [...(user?.peran ?? [])].sort();
    const labelPeran = labelSemuaPeran(roles);
    const fotoUrl = user?.foto_profil ?? null;
    const initial = nama.charAt(0).toUpperCase();

    const inputFoto = useRef<HTMLInputElement>(null);
    const [tampilkanPassword, setTampilkanPassword] = useState(false);

    const { data, setData, post, processing, reset } = useForm({
        password_lama: '',
        password_baru: '',
        password_baru_confirmation: '',
    });

    const gantiFoto = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;

        router.post(
            '/profile/foto',
            { foto: file },
            {
                forceFormData: true,
                onSuccess: () => toast.success('Foto profil diperbarui'),
            },
        );
    };

    const bersihkanFoto = () => {
        router.delete('/profile/foto', {
            onSuccess: () => toast.success('Foto profil dihapus'),
        });
    };

    const submitPassword = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (data.password_baru !== data.password_baru_confirmation) {
            toast.error('Konfirmasi password tidak cocok');
            return;
        }
        post('/ganti-password', {
            onSuccess: () => {
                reset();
                toast.success('Password berhasil diubah');
            },
        });
    };

    const pesanErrorPassword =
        [pageErrors.password_lama, pageErrors.password_baru].find(Boolean) ?? null;

    return (
        <AppLayout>
            <Head title="Profil Saya — SMKN 1 Sigumpar" />

            <div className="w-full">
                {/* Identitas */}
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 md:p-6 mb-6">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                        <div className="flex flex-col items-center gap-2 flex-shrink-0">
                            <div className="w-20 h-20 rounded-full bg-blue-100 overflow-hidden flex items-center justify-center">
                                {fotoUrl ? (
                                    <img
                                        src={fotoUrl}
                                        alt={`Foto profil ${nama}`}
                                        className="w-full h-full object-cover"
                                    />
                                ) : (
                                    <span className="text-3xl font-bold text-blue-600">
                                        {initial}
                                    </span>
                                )}
                            </div>

                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => inputFoto.current?.click()}
                                    className="flex items-center gap-1.5 text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 px-3 py-1.5 rounded-lg transition-colors"
                                >
                                    <Camera size={13} />
                                    Ubah Foto
                                </button>
                                {fotoUrl && (
                                    <button
                                        type="button"
                                        onClick={bersihkanFoto}
                                        title="Hapus foto"
                                        aria-label="Hapus foto"
                                        className="flex items-center text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 px-2.5 py-1.5 rounded-lg transition-colors"
                                    >
                                        <Trash2 size={13} />
                                    </button>
                                )}
                            </div>

                            <input
                                ref={inputFoto}
                                type="file"
                                accept="image/png,image/jpeg,image/webp,image/gif"
                                onChange={gantiFoto}
                                aria-label="Pilih foto profil"
                                hidden
                            />
                        </div>

                        <div className="flex-1 min-w-0">
                            <h1 className="text-xl font-bold text-gray-900 truncate">{nama}</h1>
                            <p className="text-sm text-gray-500 truncate">{email ?? '-'}</p>
                            <div className="flex flex-wrap gap-2 mt-2">
                                {roles.length > 0 ? (
                                    roles.map((role) => (
                                        <span
                                            key={role}
                                            className="text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-100 px-3 py-1 rounded-full"
                                        >
                                            {LABEL_PERAN[role]}
                                        </span>
                                    ))
                                ) : (
                                    <span className="text-xs font-semibold text-gray-500 bg-gray-100 px-3 py-1 rounded-full">
                                        Pengguna
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="flex gap-2 flex-shrink-0">
                            <button
                                type="button"
                                onClick={() => router.post('/logout')}
                                className="flex items-center gap-2 text-sm font-semibold text-red-600 bg-red-50 hover:bg-red-100 px-4 py-2 rounded-lg transition-colors"
                            >
                                <LogOut size={15} />
                                Keluar
                            </button>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Informasi Akun */}
                    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                        <div className="px-4 md:px-6 py-4 border-b border-gray-100 bg-gray-50">
                            <h2 className="text-base font-bold text-gray-800">Informasi Akun</h2>
                        </div>
                        <div className="px-4 md:px-6 py-2">
                            <Baris icon={<User size={16} />} label="Nama Lengkap" value={nama} />
                            <Baris icon={<IdCard size={16} />} label="Username" value={username} />
                            <Baris icon={<Mail size={16} />} label="Email" value={email} />
                            <Baris icon={<Shield size={16} />} label="Peran" value={labelPeran} />
                        </div>
                    </div>

                    {/* Data Kepegawaian */}
                    {guru && (
                        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                            <div className="px-4 md:px-6 py-4 border-b border-gray-100 bg-gray-50">
                                <h2 className="text-base font-bold text-gray-800">
                                    Data Kepegawaian
                                </h2>
                            </div>
                            <div className="px-4 md:px-6 py-2">
                                <Baris icon={<IdCard size={16} />} label="NIP" value={guru.nip} />
                                <Baris
                                    icon={<BookOpen size={16} />}
                                    label="Mata Pelajaran"
                                    value={guru.mata_pelajaran}
                                />
                                <Baris
                                    icon={<Phone size={16} />}
                                    label="No. Telepon"
                                    value={guru.no_telepon}
                                />
                            </div>
                        </div>
                    )}

                    {/* Ubah Password */}
                    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                        <div className="px-4 md:px-6 py-4 border-b border-gray-100 bg-gray-50 flex items-center gap-2">
                            <KeyRound size={16} className="text-gray-400" />
                            <h2 className="text-base font-bold text-gray-800">Ubah Password</h2>
                        </div>
                        <form onSubmit={submitPassword} className="px-4 md:px-6 py-4 space-y-4">
                            {pesanErrorPassword && (
                                <div
                                    role="alert"
                                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
                                >
                                    {pesanErrorPassword}
                                </div>
                            )}

                            <div>
                                <label
                                    htmlFor="profile_password_lama"
                                    className="block text-xs font-semibold text-gray-600 mb-1"
                                >
                                    Password Lama
                                </label>
                                <input
                                    id="profile_password_lama"
                                    type={tampilkanPassword ? 'text' : 'password'}
                                    value={data.password_lama}
                                    onChange={(e) => setData('password_lama', e.target.value)}
                                    autoComplete="current-password"
                                    required
                                    className="w-full text-sm border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="profile_password_baru"
                                    className="block text-xs font-semibold text-gray-600 mb-1"
                                >
                                    Password Baru
                                </label>
                                <input
                                    id="profile_password_baru"
                                    type={tampilkanPassword ? 'text' : 'password'}
                                    value={data.password_baru}
                                    onChange={(e) => setData('password_baru', e.target.value)}
                                    autoComplete="new-password"
                                    required
                                    className="w-full text-sm border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="profile_password_konfirmasi"
                                    className="block text-xs font-semibold text-gray-600 mb-1"
                                >
                                    Konfirmasi Password Baru
                                </label>
                                <input
                                    id="profile_password_konfirmasi"
                                    type={tampilkanPassword ? 'text' : 'password'}
                                    value={data.password_baru_confirmation}
                                    onChange={(e) =>
                                        setData('password_baru_confirmation', e.target.value)
                                    }
                                    autoComplete="new-password"
                                    required
                                    className="w-full text-sm border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>

                            <div className="flex items-center justify-between gap-3 pt-1">
                                <button
                                    type="button"
                                    onClick={() => setTampilkanPassword((t) => !t)}
                                    className="flex items-center gap-2 text-xs font-semibold text-gray-500 hover:text-gray-700"
                                >
                                    {tampilkanPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                                    {tampilkanPassword ? 'Sembunyikan' : 'Tampilkan'} password
                                </button>
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 disabled:cursor-not-allowed px-5 py-2 rounded-lg transition-colors"
                                >
                                    {processing ? 'Menyimpan...' : 'Simpan Password'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
