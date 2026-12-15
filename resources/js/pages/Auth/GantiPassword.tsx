import { Head, useForm, usePage } from '@inertiajs/react';

import type { SharedProps } from '@/types';

export default function GantiPassword() {
    const { data, setData, post, processing, errors } = useForm({
        password_lama: '',
        password_baru: '',
        password_baru_confirmation: '',
    });

    const kirim = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        post('/ganti-password');
    };

    const gayaInput =
        'w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500';

    const pageErrors = usePage<SharedProps>().props.errors;
    const pesanGalat =
        [
            errors.password_lama,
            errors.password_baru,
            pageErrors.password_lama,
            pageErrors.password_baru,
        ].find(Boolean) ?? null;

    return (
        <>
            <Head title="Ganti Password Wajib" />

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

                        <form onSubmit={kirim} className="space-y-4">
                            <p className="text-sm text-gray-600">
                                Password ini masih password sementara dari tata usaha. Buat password baru sebelum melanjutkan.
                            </p>

                            <div>
                                <label
                                    htmlFor="password_lama"
                                    className="block text-xs font-bold text-gray-500 uppercase mb-1.5"
                                >
                                    Password Saat Ini
                                </label>
                                <input
                                    id="password_lama"
                                    type="password"
                                    value={data.password_lama}
                                    onChange={(e) => setData('password_lama', e.target.value)}
                                    required
                                    className={gayaInput}
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="password_baru"
                                    className="block text-xs font-bold text-gray-500 uppercase mb-1.5"
                                >
                                    Password Baru
                                </label>
                                <input
                                    id="password_baru"
                                    type="password"
                                    value={data.password_baru}
                                    onChange={(e) => setData('password_baru', e.target.value)}
                                    autoComplete="new-password"
                                    required
                                    className={gayaInput}
                                />
                                <p className="mt-1.5 text-xs text-gray-400">Minimal 8 karakter</p>
                            </div>

                            <div>
                                <label
                                    htmlFor="password_baru_confirmation"
                                    className="block text-xs font-bold text-gray-500 uppercase mb-1.5"
                                >
                                    Ulangi Password Baru
                                </label>
                                <input
                                    id="password_baru_confirmation"
                                    type="password"
                                    value={data.password_baru_confirmation}
                                    onChange={(e) =>
                                        setData('password_baru_confirmation', e.target.value)
                                    }
                                    required
                                    className={gayaInput}
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={processing}
                                className="w-full py-3 bg-[#0f4f86] hover:bg-[#0d4678] disabled:opacity-60 text-white font-bold text-sm rounded-xl transition-all"
                            >
                                {processing ? 'Menyimpan...' : 'Simpan & Lanjutkan'}
                            </button>
                        </form>
                    </div>

                    <p className="mt-5 text-center text-xs text-gray-400">Lupa password? Hubungi tata usaha untuk mereset akun Anda.</p>
                </div>
            </div>
        </>
    );
}
