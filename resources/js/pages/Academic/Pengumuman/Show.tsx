import { Head, Link } from '@inertiajs/react';

import AppLayout from '@/layouts/AppLayout';

interface PengumumanDetail {
    id: string;
    judul: string;
    isi: string | null;
    tanggal_berakhir: string | null;
    created_at: string | null;
    pembuat_nama: string | null;
}

interface Props {
    pengumuman: PengumumanDetail;
}

/** Tanggal + jam seperti DetailPengumuman lama, mis. "19 November 2026 pukul 08.30". */
export const tanggalPengumuman = (nilai: string | null): string =>
    nilai
        ? new Date(nilai).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })
        : '-';

/** Detail pengumuman dari Dashboard (port `DetailPengumuman` sistem lama). */
export default function PengumumanShow({ pengumuman }: Props) {
    return (
        <AppLayout>
            <Head title={pengumuman.judul} />

            <div className="w-full">
                <Link
                    href="/"
                    className="mb-6 flex items-center text-blue-600 hover:text-blue-800 font-medium transition-colors bg-blue-50 px-3 py-1.5 rounded-lg w-fit"
                >
                    <span className="mr-2">&larr;</span> Kembali
                </Link>

                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                    <div className="p-4 md:p-8 border-b border-gray-100 bg-gray-50">
                        <div className="flex flex-wrap justify-between items-center mb-4 gap-4">
                            <span className="text-xs font-bold text-blue-700 bg-blue-100 px-3 py-1 rounded-full uppercase tracking-wider">INFORMASI</span>
                            <span className="text-sm text-gray-500 font-medium">{tanggalPengumuman(pengumuman.created_at)}</span>
                        </div>
                        <h1 className="text-3xl font-bold text-gray-800 leading-tight">{pengumuman.judul}</h1>
                    </div>

                    <div className="p-4 md:p-8">
                        <div className="prose max-w-none text-gray-700 leading-relaxed whitespace-pre-wrap text-justify">{pengumuman.isi}</div>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
