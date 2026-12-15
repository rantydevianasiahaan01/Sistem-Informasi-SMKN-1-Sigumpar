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

export default function PengumumanShow({ pengumuman }: Props) {
    return (
        <AppLayout>
            <Head title={pengumuman.judul} />

            <div className="mx-auto max-w-3xl space-y-5">
                <div>
                    <Link
                        href="/"
                        className="inline-flex items-center text-sm font-medium text-[#1C5891] hover:underline"
                    >
                        ← Kembali ke Dashboard
                    </Link>
                </div>

                <article className="rounded-xl border border-[#E8EAED] bg-white p-6 shadow-xs">
                    <h1 className="text-2xl font-bold text-[#1B1A1E]">{pengumuman.judul}</h1>
                    <div className="mt-2 flex flex-wrap gap-4 text-xs text-[#777680]">
                        <span>Oleh: {pengumuman.pembuat_nama ?? 'Tata Usaha'}</span>
                        <span>Dibuat: {pengumuman.created_at ? pengumuman.created_at.slice(0, 10) : '-'}</span>
                        {pengumuman.tanggal_berakhir && (
                            <span>Berlaku s.d. {pengumuman.tanggal_berakhir.slice(0, 10)}</span>
                        )}
                    </div>
                    <hr className="my-4 border-[#EEF1F4]" />
                    <div className="whitespace-pre-line text-sm leading-relaxed text-[#2F2E35]">
                        {pengumuman.isi ?? 'Tidak ada rincian isi pengumuman.'}
                    </div>
                </article>
            </div>
        </AppLayout>
    );
}
