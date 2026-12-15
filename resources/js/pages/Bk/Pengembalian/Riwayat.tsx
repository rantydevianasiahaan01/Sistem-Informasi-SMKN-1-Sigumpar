import { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import { History, Plus } from 'lucide-react';

import { KepalaHalaman } from '@/features/bk/Komponen';
import { kelasTombolUtama } from '@/features/bk/konstanta';
import { DaftarPengembalian, DetailPengembalian, RiwayatAktivitas } from '@/features/bk/Pengembalian';
import { ModalSurat } from '@/features/bk/Surat';
import AppLayout from '@/layouts/AppLayout';

/** Riwayat Pengembalian Siswa ke Orang Tua (Guru BK: ajukan, ubah, cetak, tandai selesai). */
export default function BkPengembalianRiwayat() {
    const [versi, setVersi] = useState(0);
    const [detailId, setDetailId] = useState<string | null>(null);
    const [suratId, setSuratId] = useState<string | null>(null);
    const [riwayatId, setRiwayatId] = useState<string | null>(null);

    const ubah = (id: string) => router.visit(`/bk/pengembalian?id=${id}`);

    return (
        <AppLayout>
            <Head title="Riwayat Pengembalian Siswa" />
            <div className="w-full space-y-5">
                <KepalaHalaman
                    ikon={History}
                    judul="Riwayat Pengembalian Siswa ke Orang Tua"
                    subjudul="Status pengajuan pengembalian beserta keputusan kepala sekolah."
                    catatanRahasia={false}
                    kanan={
                        <button type="button" onClick={() => router.visit('/bk/pengembalian')} className={kelasTombolUtama}>
                            <Plus className="w-4 h-4" /> Ajukan Pengembalian
                        </button>
                    }
                />

                <DaftarPengembalian mode="bk" versi={versi} onLihat={setDetailId} onCetak={setSuratId} onUbah={ubah} onRiwayat={setRiwayatId} />

                {detailId && (
                    <DetailPengembalian
                        id={detailId}
                        onTutup={() => setDetailId(null)}
                        onUbah={ubah}
                        onBerubah={() => setVersi((v) => v + 1)}
                        onCetak={(id) => {
                            setDetailId(null);
                            setSuratId(id);
                        }}
                    />
                )}
                {riwayatId && <RiwayatAktivitas id={riwayatId} onTutup={() => setRiwayatId(null)} />}
                {suratId && <ModalSurat induk={{ pengembalian_id: suratId }} onTutup={() => setSuratId(null)} onTerbit={() => setVersi((v) => v + 1)} />}
            </div>
        </AppLayout>
    );
}
