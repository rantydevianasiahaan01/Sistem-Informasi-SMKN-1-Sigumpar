import { useState } from 'react';
import { Head, useForm, usePage } from '@inertiajs/react';

import type { SharedProps } from '@/types';

export default function Login() {
    const [lihatPassword, setLihatPassword] = useState(false);

    const { data, setData, post, processing, errors } = useForm({
        username: '',
        password: '',
    });

    const kirimMasuk = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        post('/login');
    };

    const gayaInput =
        'w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500';

    const pageErrors = usePage<SharedProps>().props.errors;
    const pesanGalat =
        errors.username ?? errors.password ?? pageErrors.username ?? pageErrors.password ?? null;

    return (
        <>
            <Head title="SMKN 1 Sigumpar" />

            <div className="min-h-screen bg-[#0f4f86] flex items-center justify-center px-4 py-10">
                <div className="w-full max-w-sm">
                    <div className="text-center mb-7">
                        <img
                            src="/images/login.jpeg"
                            alt="Logo SMKN 1 Sigumpar"
                            className="w-14 h-14 rounded-2xl object-cover mx-auto mb-4"
                        />
                        <h1 className="text-xl font-bold text-white">Sistem Informasi Akademik</h1>
                        <p className="text-sm text-white/80 mt-1">SMK N1 Sigumpar</p>
                    </div>

                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                        {pesanGalat && (
                            <div
                                role="alert"
                                className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
                            >
                                {pesanGalat}
                            </div>
                        )}

                        <form onSubmit={kirimMasuk} className="space-y-4">
                            <div>
                                <label
                                    htmlFor="username"
                                    className="block text-xs font-bold text-gray-500 uppercase mb-1.5"
                                >
                                    Username
                                </label>
                                <input
                                    id="username"
                                    value={data.username}
                                    onChange={(e) => setData('username', e.target.value)}
                                    autoComplete="username"
                                    autoFocus
                                    required
                                    className={gayaInput}
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="password"
                                    className="block text-xs font-bold text-gray-500 uppercase mb-1.5"
                                >
                                    Password
                                </label>
                                <input
                                    id="password"
                                    type={lihatPassword ? 'text' : 'password'}
                                    value={data.password}
                                    onChange={(e) => setData('password', e.target.value)}
                                    autoComplete="current-password"
                                    required
                                    className={gayaInput}
                                />
                                <button
                                    type="button"
                                    onClick={() => setLihatPassword((v) => !v)}
                                    className="mt-2 text-xs font-semibold text-blue-600 hover:text-blue-800"
                                >
                                    {lihatPassword ? 'Sembunyikan' : 'Tampilkan'} password
                                </button>
                            </div>

                            <button
                                type="submit"
                                disabled={processing}
                                className="w-full py-3 bg-[#0f4f86] hover:bg-[#0d4678] disabled:opacity-60 text-white font-bold text-sm rounded-xl transition-all"
                            >
                                {processing ? 'Memproses...' : 'Masuk'}
                            </button>
                        </form>
                    </div>

                    <p className="mt-5 text-center text-xs text-gray-400">Lupa password? Hubungi tata usaha untuk mereset akun Anda.</p>
                </div>
            </div>
        </>
    );
}
