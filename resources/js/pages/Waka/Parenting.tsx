import { useCallback, useEffect, useState } from 'react';
import { Head } from '@inertiajs/react';
import toast from 'react-hot-toast';

import { BarisKosong, BarisMemuat } from '@/features/bersama/Absensi';
import { unduhExcel } from '@/features/bersama/excel';
import PilihTahunAjaran from '@/features/bersama/PilihTahunAjaran';
import PratinjauGambar from '@/features/bersama/PratinjauGambar';
import useTahunAjaran from '@/features/bersama/useTahunAjaran';
import { pesanError } from '@/features/input-nilai/api';
import { KotakCari } from '@/features/input-nilai/Komponen';
import MenuAksi from '@/features/input-nilai/MenuAksi';
import { type KelasWaka, type ParentingWaka, wakaApi } from '@/features/waka/api';
import {
    cocok,
    KartuAngka,
    kelasKartu,
    kelasKontrol,
    kelasPilihTa,
    kelasThead,
    KepalaWaka,
    KotakFilter,
    PaginasiWaka,
} from '@/features/waka/Komponen';
import usePagination from '@/hooks/usePagination';
import AppLayout from '@/layouts/AppLayout';

/** Monitoring Parenting Waka — tampilan sama dengan WakakurParentingPage lama. */
export default function WakaParenting() {
    const ta = useTahunAjaran();
    const [rows, setRows] = useState<ParentingWaka[]>([]);
    const [kelas, setKelas] = useState<KelasWaka[]>([]);
    const [kelasId, setKelasId] = useState('');
    const [loading, setLoading] = useState(true);
    const [cari, setCari] = useState('');
    const [foto, setFoto] = useState<{ src: string; nama: string } | null>(null);

    useEffect(() => {
        if (!ta.siap) return;
        setKelasId('');
        wakaApi
            .getKelas({ tahun_ajaran_id: ta.tahunAjaranId })
            .then((res) => setKelas(res.data))
            .catch(() => setKelas([]));
    }, [ta.siap, ta.tahunAjaranId]);

    const muat = useCallback(async () => {
        setLoading(true);
        try {
            setRows(
                (
                    await wakaApi.getParenting({
                        tahun_ajaran_id: ta.tahunAjaranId,
                        kelas_id: kelasId,
                    })
                ).data,
            );
        } catch (err) {
            toast.error(pesanError(err, 'Gagal memuat data parenting'));
            setRows([]);
        } finally {
            setLoading(false);
        }
    }, [ta.tahunAjaranId, kelasId]);

    useEffect(() => {
        if (ta.siap) void muat();
    }, [ta.siap, muat]);

    const kata = cari.trim().toLowerCase();
    const filtered = rows.filter((r) => cocok(kata, r.agenda, r.ringkasan, r.nama_kelas));
    const pg = usePagination(filtered);

    const ekspor = () =>
        unduhExcel(
            filtered.map((r, i) => ({
                No: i + 1,
                Kelas: r.nama_kelas,
                Tanggal: r.tanggal,
                Agenda: r.agenda,
                'Kehadiran Orangtua': r.kehadiran_ortu,
                Ringkasan: r.ringkasan ?? '-',
            })),
            'Parenting',
            'histori-parenting',
        );

    return (
        <AppLayout>
            <Head title="Monitoring Parenting" />
            {foto && <PratinjauGambar src={foto.src} nama={foto.nama} onClose={() => setFoto(null)} />}
            <div className="w-full space-y-6">
                <KepalaWaka
                    judul="MONITORING PARENTING"
                    sub="Pantau pelaksanaan program parenting yang dilakukan wali kelas. Anda bisa memantau laporan dan dokumentasi foto seluruh kelas di sini."
                >
                    <PilihTahunAjaran
                        nilai={ta.tahunAjaranId}
                        onUbah={ta.setTahunAjaranId}
                        daftar={ta.daftar}
                        label={null}
                        className="min-w-48"
                        kelasPilihan={kelasPilihTa}
                    />
                    <MenuAksi onExport={ekspor} exportDisabled={filtered.length === 0} />
                </KepalaWaka>

                <div className="flex">
                    <KotakCari nilai={cari} onUbah={setCari} placeholder="Cari agenda, ringkasan, atau kelas..." />
                </div>

                <div className="flex items-start gap-3 bg-blue-50 border border-blue-200 rounded-xl px-5 py-3">
                    <span className="text-xl mt-0.5" aria-hidden="true">
                        ℹ️
                    </span>
                    <p className="text-sm text-blue-700">
                        Modul Parenting dikelola oleh Wali Kelas. Wakil Kepala Sekolah dapat memantau laporan dan dokumentasi foto seluruh kelas di
                        sini.
                    </p>
                </div>

                <KartuAngka
                    kolom="grid-cols-3"
                    items={[
                        {
                            label: 'Total Pertemuan',
                            nilai: rows.length,
                            kartu: 'bg-white border border-gray-200',
                            warna: 'text-gray-800',
                        },
                        {
                            label: 'Ada Dokumentasi',
                            nilai: rows.filter((r) => r.foto_url).length,
                            kartu: 'bg-blue-50 border border-blue-200',
                            warna: 'text-blue-700',
                        },
                        {
                            label: 'Total Orang Tua',
                            nilai: rows.reduce((a, r) => a + r.kehadiran_ortu, 0),
                            kartu: 'bg-green-50 border border-green-200',
                            warna: 'text-green-700',
                        },
                    ]}
                />

                <KotakFilter judul="Filter Kelas">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-end">
                        <select aria-label="Kelas" value={kelasId} onChange={(e) => setKelasId(e.target.value)} className={kelasKontrol}>
                            <option value="">Semua Kelas</option>
                            {kelas.map((k) => (
                                <option key={k.id} value={k.id}>
                                    {k.nama_kelas}
                                </option>
                            ))}
                        </select>
                        <button
                            type="button"
                            onClick={() => void muat()}
                            disabled={loading}
                            className="w-full px-4 py-2.5 bg-[var(--smk-primary)] hover:bg-[var(--smk-primary-dark)] disabled:opacity-60 text-white text-sm font-bold rounded-xl"
                        >
                            {loading ? '...' : '↻ Refresh'}
                        </button>
                    </div>
                </KotakFilter>

                <div className={`${kelasKartu} overflow-hidden`}>
                    <div className="px-6 py-4 border-b border-gray-100">
                        <h2 className="font-bold text-gray-800">Histori Parenting</h2>
                        <p className="text-xs text-gray-400 mt-1">Menampilkan {filtered.length} laporan</p>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className={kelasThead}>
                                <tr>
                                    <th className="px-5 py-3 text-left w-12">No</th>
                                    <th className="px-5 py-3 text-left">Foto</th>
                                    <th className="px-5 py-3 text-left">Kelas &amp; Tanggal</th>
                                    <th className="px-5 py-3 text-left">Agenda</th>
                                    <th className="px-5 py-3 text-left">Kehadiran</th>
                                    <th className="px-5 py-3 text-left">Ringkasan</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {loading ? (
                                    <BarisMemuat kolom={6} label="Memuat data parenting..." />
                                ) : filtered.length === 0 ? (
                                    <BarisKosong kolom={6} ikon="👨‍👩‍👧" pesan="Belum ada laporan parenting" />
                                ) : (
                                    pg.items.map((r, i) => (
                                        <tr key={r.id} className="hover:bg-gray-50/70">
                                            <td className="px-5 py-4">
                                                <span className="inline-flex w-7 h-7 items-center justify-center rounded-full bg-blue-50 text-blue-700 text-xs font-bold">
                                                    {pg.startIndex + i + 1}
                                                </span>
                                            </td>
                                            <td className="px-5 py-4">
                                                {r.foto_url ? (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setFoto({
                                                                src: r.foto_url as string,
                                                                nama: `Dokumentasi — ${r.agenda}`,
                                                            })
                                                        }
                                                        aria-label={`Lihat foto ${r.agenda}`}
                                                        className="block w-14 h-14 rounded-lg overflow-hidden border border-gray-200 hover:ring-2 hover:ring-blue-300"
                                                    >
                                                        <img src={r.foto_url} alt={r.agenda} className="w-full h-full object-cover" />
                                                    </button>
                                                ) : (
                                                    <div
                                                        className="w-14 h-14 rounded-lg bg-gray-100 flex items-center justify-center text-xl"
                                                        title="Tidak ada foto"
                                                    >
                                                        📷
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-5 py-4">
                                                <span className="inline-block px-2.5 py-0.5 rounded-md bg-blue-50 text-blue-700 text-xs font-bold">
                                                    {r.nama_kelas}
                                                </span>
                                                <p className="text-xs text-gray-400 mt-1.5">{r.tanggal}</p>
                                            </td>
                                            <td className="px-5 py-4 font-semibold text-gray-800">📌 {r.agenda}</td>
                                            <td className="px-5 py-4">
                                                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-green-50 text-green-700 text-xs font-bold whitespace-nowrap">
                                                    👥 {r.kehadiran_ortu} orang tua
                                                </span>
                                            </td>
                                            <td className="px-5 py-4 text-gray-600 text-xs">{r.ringkasan ?? '-'}</td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                    {!loading && <PaginasiWaka pagination={pg} label="pertemuan" />}
                </div>
            </div>
        </AppLayout>
    );
}
