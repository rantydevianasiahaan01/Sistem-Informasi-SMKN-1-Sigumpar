import { useEffect, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';

import { labelSemuaPeran } from '@/config/menuByRole';
import AppLayout from '@/layouts/AppLayout';
import type { SharedProps } from '@/types';

export interface PengumumanItem {
    id: string;
    judul: string;
    isi: string | null;
    tanggal: string | null;
}

interface Props {
    nama: string;
    namaPengguna: string | null;
    labelPeran?: string | null;
    fotoUrl?: string | null;
    pengumuman?: PengumumanItem[];
}

const MONTHS = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
];

function formatTime(date: Date): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function formatDate(dateStr: string | null): string {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return `${MONTHS[d.getMonth()]} ${String(d.getDate()).padStart(2, '0')}, ${d.getFullYear()}`;
}

export default function Dashboard({
    namaPengguna,
    labelPeran = null,
    fotoUrl = null,
    pengumuman = [],
}: Props) {
    const { auth } = usePage<SharedProps>().props;
    const [time, setTime] = useState<Date>(() => new Date());
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 8;

    useEffect(() => {
        const timer = setInterval(() => setTime(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    const resolvedRole = labelPeran ?? labelSemuaPeran(auth.user?.peran ?? []);
    const userName = namaPengguna ?? auth.user?.nama_lengkap ?? 'Pengguna';
    const resolvedFoto = fotoUrl ?? auth.user?.foto_profil ?? null;
    const initial = userName.charAt(0).toUpperCase();

    const indexOfLast = currentPage * itemsPerPage;
    const indexOfFirst = indexOfLast - itemsPerPage;
    const currentItems = pengumuman.slice(indexOfFirst, indexOfLast);
    const totalPages = Math.ceil(pengumuman.length / itemsPerPage);

    return (
        <AppLayout namaPengguna={userName} labelPeran={resolvedRole} fotoUrl={resolvedFoto}>
            <Head title="SMKN 1 Sigumpar" />

            <div className="w-full">
                {/* Welcome + Clock */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 md:p-6 flex items-start gap-4">
                        <div className="w-12 h-12 rounded-full bg-blue-100 overflow-hidden flex items-center justify-center flex-shrink-0">
                            {resolvedFoto ? (
                                <img
                                    src={resolvedFoto}
                                    alt={`Foto profil ${userName}`}
                                    className="w-full h-full object-cover"
                                />
                            ) : (
                                <span className="text-xl font-bold text-blue-600">{initial}</span>
                            )}
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-base font-semibold text-gray-700">Selamat Datang</p>
                            <p className="text-lg font-bold text-gray-900 truncate">{userName}</p>
                            <p className="text-sm text-gray-500 mt-1">
                                Anda login sebagai {resolvedRole} pada sistem informasi SMK N 1
                                Sigumpar.
                            </p>
                        </div>
                    </div>

                    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 md:p-6 flex flex-col items-center justify-center">
                        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                            Waktu Sekarang
                        </p>
                        <p className="text-4xl font-bold font-mono text-gray-800 tracking-wider">
                            {formatTime(time)}
                        </p>
                        <p className="text-sm text-gray-400 mt-2">
                            {time.toLocaleDateString('id-ID', {
                                weekday: 'long',
                                year: 'numeric',
                                month: 'long',
                                day: 'numeric',
                            })}
                        </p>
                    </div>
                </div>

                {/* Pengumuman */}
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                    <div className="px-4 md:px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50">
                        <h2 className="text-base font-bold text-gray-800">Pengumuman Terbaru</h2>
                        {pengumuman.length > 0 && (
                            <span className="text-xs font-semibold text-gray-400 bg-gray-200 px-3 py-1 rounded-full">
                                {pengumuman.length} pengumuman
                            </span>
                        )}
                    </div>

                    <div className="divide-y divide-gray-50">
                        {currentItems.length > 0 ? (
                            currentItems.map((item) => (
                                <div
                                    key={item.id}
                                    role="link"
                                    tabIndex={0}
                                    onClick={() => router.visit(`/pengumuman/${item.id}`)}
                                    onKeyDown={(e) => e.key === 'Enter' && router.visit(`/pengumuman/${item.id}`)}
                                    className="flex gap-6 px-4 md:px-6 py-5 hover:bg-gray-50 cursor-pointer group transition-colors"
                                >
                                    <div className="w-28 flex-shrink-0 pt-0.5">
                                        <span className="text-xs text-gray-400 font-medium">
                                            {formatDate(item.tanggal)}
                                        </span>
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <h3 className="text-sm font-bold text-gray-800 group-hover:text-blue-600 transition-colors truncate">
                                            {item.judul}
                                        </h3>
                                        <p className="text-xs text-gray-500 mt-1 line-clamp-2">
                                            {item.isi ?? ''}
                                        </p>
                                    </div>
                                    <div className="flex-shrink-0 text-gray-300 group-hover:text-blue-400 transition-colors">→</div>
                                </div>
                            ))
                        ) : (
                            <div className="py-14 text-center text-gray-400">
                                <div className="text-4xl mb-3">📢</div>
                                <p className="font-medium">Belum ada pengumuman aktif saat ini.</p>
                            </div>
                        )}
                    </div>

                    {totalPages > 1 && (
                        <div className="px-4 md:px-6 py-4 border-t border-gray-100 flex items-center justify-between bg-white">
                            <span className="text-xs text-gray-500">
                                Menampilkan {indexOfFirst + 1}–{Math.min(indexOfLast, pengumuman.length)} dari{' '}
                                {pengumuman.length}
                            </span>
                            <div className="flex items-center gap-1">
                                <button
                                    type="button"
                                    onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                                    disabled={currentPage === 1}
                                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-gray-200 text-gray-600 disabled:opacity-40 hover:bg-gray-50"
                                >
                                    ← Sebelumnya
                                </button>
                                {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                                    <button
                                        key={n}
                                        type="button"
                                        onClick={() => setCurrentPage(n)}
                                        className={`w-8 h-8 text-xs font-bold rounded-lg border transition-colors ${
                                            currentPage === n
                                                ? 'bg-blue-600 text-white border-blue-600'
                                                : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                                        }`}
                                    >
                                        {n}
                                    </button>
                                ))}
                                <button
                                    type="button"
                                    onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                                    disabled={currentPage === totalPages}
                                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-gray-200 text-gray-600 disabled:opacity-40 hover:bg-gray-50"
                                >
                                    Selanjutnya →
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
