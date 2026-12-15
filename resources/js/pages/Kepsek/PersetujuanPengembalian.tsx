import { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import { History } from 'lucide-react';

import { KepalaHalaman } from '@/features/bk/Komponen';
import { DaftarPengembalian, DetailPengembalian, RiwayatAktivitas } from '@/features/bk/Pengembalian';
import AppLayout from '@/layouts/AppLayout';

/**
 * Persetujuan Pengembalian Siswa untuk kepala sekolah. Pengajuan yang menunggu tampil
 * lebih dulu; tombol Tinjau membuka halaman keputusan.
 */
export default function KepsekPersetujuanPengembalian() {
    const [detailId, setDetailId] = useState<string | null>(null);
    const [riwayatId, setRiwayatId] = useState<string | null>(null);

    return (
        <AppLayout>
            <Head title="Persetujuan Pengembalian Siswa" />
            <div className="w-full space-y-5">
                <KepalaHalaman
                    ikon={History}
                    judul="Persetujuan Pengembalian Siswa"
                    subjudul="Tinjau pengajuan dari Guru BK. Pengembalian siswa baru berlaku setelah Anda setujui."
                    catatanRahasia={false}
                />
                <DaftarPengembalian
                    mode="kepsek"
                    onLihat={setDetailId}
                    onRiwayat={setRiwayatId}
                    onTinjau={(id) => router.visit(`/kepsek/persetujuan-pengembalian/${id}`)}
                />
                {detailId && <DetailPengembalian id={detailId} mode="kepsek" onTutup={() => setDetailId(null)} />}
                {riwayatId && <RiwayatAktivitas id={riwayatId} onTutup={() => setRiwayatId(null)} />}
            </div>
        </AppLayout>
    );
}
