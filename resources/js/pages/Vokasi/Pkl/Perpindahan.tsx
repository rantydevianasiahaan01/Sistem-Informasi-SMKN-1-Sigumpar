import { useCallback, useEffect, useState } from 'react';
import { Head } from '@inertiajs/react';
import { ArrowRight, History, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';

import { unduhExcel } from '@/features/bersama/excel';
import useTahunAjaran from '@/features/bersama/useTahunAjaran';
import { pesanError } from '@/features/input-nilai/api';
import { PageLoading, Paginasi } from '@/features/input-nilai/Komponen';
import MenuAksi from '@/features/input-nilai/MenuAksi';
import { denganTa, type LokasiPkl, type PerpindahanPkl, vokasiApi } from '@/features/vokasi/api';
import CatatPerpindahan from '@/features/vokasi/CatatPerpindahan';
import { KepalaVokasi, kelasKartu, TombolTab, useKelasVokasi } from '@/features/vokasi/Komponen';
import { labelPenyetuju, tanggalPendek } from '@/features/vokasi/pkl';
import RiwayatLokasiSiswa, { type SiswaRiwayat } from '@/features/vokasi/RiwayatLokasiSiswa';
import usePagination from '@/hooks/usePagination';
import AppLayout from '@/layouts/AppLayout';

/**
 * Perpindahan & Riwayat Lokasi PKL, dipindahkan dari halaman lama `vokasi/perpindahan-pkl/PerpindahanPKLPage`.
 *
 * Query: ?lokasi=<id> membuka form dengan siswa dari lokasi itu (tombol "Pindah" di Lokasi PKL);
 * ?tab=riwayat&siswa=<siswa_id> membuka riwayat siswa (tombol "Riwayat").
 */
export default function VokasiPklPerpindahan() {
    const [params] = useState(() => new URLSearchParams(window.location.search));
    const ta = useTahunAjaran();
    const kelasList = useKelasVokasi(ta.tahunAjaranId, ta.siap);
    const [tab, setTab] = useState(params.get('tab') === 'riwayat' ? 'riwayat' : 'catat');
    const [lokasi, setLokasi] = useState<LokasiPkl[] | null>(null);
    const [perpindahan, setPerpindahan] = useState<PerpindahanPkl[]>([]);
    const [versi, setVersi] = useState(0);
    const [siswaRiwayat, setSiswaRiwayat] = useState<SiswaRiwayat | null>(null);

    const muat = useCallback(async () => {
        if (!ta.siap) return;
        try {
            const p = denganTa(ta.tahunAjaranId);
            const [lok, pin] = await Promise.all([vokasiApi.getLokasi(p), vokasiApi.getPerpindahan(p)]);
            setLokasi(lok.data);
            setPerpindahan(pin.data);
        } catch (err) {
            toast.error(pesanError(err, 'Gagal memuat data PKL'));
            setLokasi([]);
        }
    }, [ta.tahunAjaranId, ta.siap]);

    useEffect(() => {
        void muat();
    }, [muat, versi]);

    // Dibuka dari tombol Riwayat di halaman Lokasi PKL
    useEffect(() => {
        const l = lokasi?.find((x) => x.siswa_id === params.get('siswa'));
        if (l && params.get('tab') === 'riwayat') setSiswaRiwayat((s) => s ?? l);
    }, [lokasi, params]);

    const pg = usePagination(perpindahan, 5);

    const lihatRiwayat = (p: PerpindahanPkl) => {
        setSiswaRiwayat(p);
        setTab('riwayat');
    };

    const taAktif = ta.daftar.find((t) => t.id === ta.tahunAjaranId);

    return (
        <AppLayout>
            <Head title="Perpindahan & Riwayat Lokasi PKL" />
            <div className="w-full space-y-5">
                <div className="space-y-4">
                    <KepalaVokasi judul="Perpindahan & Riwayat Lokasi PKL" sub="Catat perpindahan lokasi PKL siswa dan telusuri riwayat penempatan secara kronologis.">
                        <MenuAksi
                            tambahLabel="Catat Perpindahan"
                            onTambah={() => setTab('catat')}
                            onExport={() =>
                                unduhExcel(
                                    perpindahan.map((p, i) => ({
                                        No: i + 1,
                                        Siswa: p.nama_siswa,
                                        NISN: p.nisn ?? '',
                                        'Lokasi Asal': p.nama_perusahaan_asal,
                                        'Lokasi Tujuan': p.nama_perusahaan_tujuan,
                                        'Tanggal Pindah': p.tanggal_pindah,
                                        'Disetujui Oleh': labelPenyetuju(p.disetujui_oleh),
                                        Alasan: p.alasan,
                                    })),
                                    'Perpindahan PKL',
                                    'Perpindahan_Lokasi_PKL',
                                )
                            }
                            exportDisabled={!perpindahan.length}
                            onImportUnavailable={() => toast('Perpindahan dicatat lewat form, tidak lewat impor Excel.')}
                        />
                    </KepalaVokasi>
                    <div className="flex gap-2">
                        <TombolTab aktif={tab === 'catat'} onKlik={() => setTab('catat')}>
                            Catat Perpindahan Lokasi
                        </TombolTab>
                        <TombolTab aktif={tab === 'riwayat'} onKlik={() => setTab('riwayat')}>
                            Riwayat Lokasi Siswa
                        </TombolTab>
                    </div>
                </div>

                {lokasi === null ? (
                    <div className={kelasKartu}>
                        <PageLoading label="Memuat data PKL..." />
                    </div>
                ) : tab === 'catat' ? (
                    <>
                        <CatatPerpindahan
                            key={`catat-${versi}`}
                            kelasList={kelasList}
                            lokasiList={lokasi}
                            lokasiAwal={versi === 0 ? params.get('lokasi') : null}
                            onTersimpan={() => setVersi((v) => v + 1)}
                        />
                        <div className={`${kelasKartu} overflow-hidden`}>
                            <div className="px-5 md:px-6 py-4 flex flex-wrap items-start justify-between gap-3">
                                <div>
                                    <h2 className="text-base font-bold text-gray-900">Perpindahan Terbaru</h2>
                                    <p className="text-xs text-gray-500">
                                        Catatan perpindahan yang tersimpan{taAktif ? ` pada Tahun Ajaran ${taAktif.label}` : ''}.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setVersi((v) => v + 1)}
                                    className="inline-flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold text-gray-700 bg-white border border-gray-200 hover:bg-gray-50"
                                >
                                    <RefreshCw className="w-4 h-4" /> Refresh
                                </button>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className="bg-gray-50 text-[11px] font-bold text-gray-600 uppercase tracking-wide">
                                            <th className="px-5 py-3 text-left w-12">No</th>
                                            <th className="px-5 py-3 text-left">Siswa</th>
                                            <th className="px-5 py-3 text-left">Perpindahan (Asal → Tujuan)</th>
                                            <th className="px-5 py-3 text-left">Tanggal Pindah</th>
                                            <th className="px-5 py-3 text-left">Disetujui Oleh</th>
                                            <th className="px-5 py-3 text-center">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {pg.items.length === 0 ? (
                                            <tr>
                                                <td colSpan={6} className="py-12 text-center text-sm text-gray-400">
                                                    Belum ada perpindahan lokasi yang tercatat.
                                                </td>
                                            </tr>
                                        ) : (
                                            pg.items.map((p, i) => (
                                                <tr key={p.id} className="hover:bg-gray-50/70">
                                                    <td className="px-5 py-3 text-gray-500">{pg.startIndex + i + 1}</td>
                                                    <td className="px-5 py-3">
                                                        <div className="font-semibold text-gray-900 uppercase">{p.nama_siswa}</div>
                                                        <div className="text-xs text-gray-400">
                                                            {p.nisn ?? '–'} · {p.nama_kelas ?? '–'}
                                                        </div>
                                                    </td>
                                                    <td className="px-5 py-3">
                                                        <span className="inline-flex flex-wrap items-center gap-1.5">
                                                            {p.nama_perusahaan_asal} <ArrowRight className="w-3.5 h-3.5 text-amber-600" />
                                                            <b className="text-[var(--smk-primary)]">{p.nama_perusahaan_tujuan}</b>
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-3 whitespace-nowrap">{tanggalPendek(p.tanggal_pindah)}</td>
                                                    <td className="px-5 py-3">{labelPenyetuju(p.disetujui_oleh)}</td>
                                                    <td className="px-5 py-3 text-center">
                                                        <button
                                                            type="button"
                                                            onClick={() => lihatRiwayat(p)}
                                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[var(--smk-primary)] bg-blue-50 hover:bg-blue-100"
                                                        >
                                                            <History className="w-3.5 h-3.5" /> Lihat Riwayat
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                            <div className="px-5 py-3 border-t border-gray-100">
                                <Paginasi pagination={pg} label="perpindahan" />
                            </div>
                        </div>
                    </>
                ) : (
                    <RiwayatLokasiSiswa
                        key={siswaRiwayat ? `riwayat-${siswaRiwayat.siswa_id}` : 'riwayat'}
                        kelasList={kelasList}
                        daftarTahunAjaran={ta.daftar}
                        tahunAjaranId={ta.tahunAjaranId}
                        siswaAwal={siswaRiwayat}
                    />
                )}
            </div>
        </AppLayout>
    );
}
