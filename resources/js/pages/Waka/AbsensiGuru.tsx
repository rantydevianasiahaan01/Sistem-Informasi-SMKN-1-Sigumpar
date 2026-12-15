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
import { type AbsensiGuruWaka, wakaApi } from '@/features/waka/api';
import {
    cocok,
    hariIniWib,
    jamWib,
    KartuAngka,
    kelasKartu,
    kelasKontrol,
    kelasLabelFilter,
    kelasPilihTa,
    kelasThead,
    kelasTombolMuat,
    kelasTombolReset,
    KepalaWaka,
    KotakFilter,
    PaginasiWaka,
} from '@/features/waka/Komponen';
import usePagination from '@/hooks/usePagination';
import AppLayout from '@/layouts/AppLayout';

const STATUS = ['hadir', 'terlambat', 'izin', 'sakit', 'alpa'] as const;

const WARNA_STATUS: Record<string, string> = {
    hadir: 'bg-green-100 text-green-700 border-green-200',
    terlambat: 'bg-yellow-100 text-yellow-700 border-yellow-200',
    izin: 'bg-blue-100 text-blue-700 border-blue-200',
    sakit: 'bg-orange-100 text-orange-700 border-orange-200',
    alpa: 'bg-red-100 text-red-700 border-red-200',
};

const besar = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** Monitoring Absensi Guru Waka — tampilan sama dengan WakakurAbsensiGuruPage lama. */
export default function WakaAbsensiGuru() {
    const ta = useTahunAjaran();
    const [rows, setRows] = useState<AbsensiGuruWaka[]>([]);
    const [loading, setLoading] = useState(true);
    const [tanggal, setTanggal] = useState(hariIniWib);
    const [cari, setCari] = useState('');
    const [mapel, setMapel] = useState('');
    const [status, setStatus] = useState('');
    const [foto, setFoto] = useState<{ src: string; nama: string } | null>(null);

    const muat = useCallback(async () => {
        setLoading(true);
        try {
            setRows(
                (
                    await wakaApi.getAbsensiGuru({
                        tahun_ajaran_id: ta.tahunAjaranId,
                        tanggal,
                    })
                ).data,
            );
        } catch (err) {
            toast.error(pesanError(err, 'Gagal memuat data absensi guru'));
            setRows([]);
        } finally {
            setLoading(false);
        }
    }, [ta.tahunAjaranId, tanggal]);

    useEffect(() => {
        if (ta.siap) void muat();
    }, [ta.siap, muat]);

    const hitung = (s: string): number => rows.filter((r) => r.status.toLowerCase() === s).length;

    const kata = cari.trim().toLowerCase();
    const kataMapel = mapel.trim().toLowerCase();
    const filtered = rows.filter(
        (r) =>
            cocok(kata, r.guru_nama, r.mata_pelajaran) &&
            (!status || r.status.toLowerCase() === status) &&
            (!kataMapel || (r.mata_pelajaran ?? '').toLowerCase().includes(kataMapel)),
    );
    const pg = usePagination(filtered);

    const ekspor = () =>
        unduhExcel(
            filtered.map((r, i) => ({
                No: i + 1,
                'Nama Guru': r.guru_nama,
                'Mata Pelajaran': r.mata_pelajaran ?? '-',
                Tanggal: r.tanggal,
                'Jam Masuk': jamWib(r.jam_masuk),
                Status: r.status,
                Keterangan: r.keterangan ?? '-',
            })),
            'Kehadiran Guru',
            'kehadiran-guru',
        );

    return (
        <AppLayout>
            <Head title="Monitoring Absensi Guru" />
            {foto && <PratinjauGambar src={foto.src} nama={foto.nama} onClose={() => setFoto(null)} />}
            <div className="w-full space-y-6">
                <KepalaWaka judul="MONITORING ABSENSI GURU" sub="Rekap kehadiran guru mapel — termasuk foto bukti absensi">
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
                    <KotakCari
                        nilai={cari}
                        onUbah={(v) => {
                            setCari(v);
                            pg.setPage(1);
                        }}
                        placeholder="Cari nama guru atau mata pelajaran..."
                    />
                </div>

                <KartuAngka
                    kolom="grid-cols-3 md:grid-cols-6"
                    items={[
                        {
                            label: 'Total',
                            nilai: rows.length,
                            kartu: 'bg-white border border-gray-200',
                            warna: 'text-gray-800',
                        },
                        {
                            label: 'Hadir',
                            nilai: hitung('hadir'),
                            kartu: 'bg-green-50 border border-green-200',
                            warna: 'text-green-700',
                        },
                        {
                            label: 'Terlambat',
                            nilai: hitung('terlambat'),
                            kartu: 'bg-yellow-50 border border-yellow-200',
                            warna: 'text-yellow-700',
                        },
                        {
                            label: 'Izin',
                            nilai: hitung('izin'),
                            kartu: 'bg-blue-50 border border-blue-200',
                            warna: 'text-blue-700',
                        },
                        {
                            label: 'Sakit',
                            nilai: hitung('sakit'),
                            kartu: 'bg-orange-50 border border-orange-200',
                            warna: 'text-orange-700',
                        },
                        {
                            label: 'Alpa',
                            nilai: hitung('alpa'),
                            kartu: 'bg-red-50 border border-red-200',
                            warna: 'text-red-700',
                        },
                    ]}
                />

                <KotakFilter judul="Filter Absensi">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                        <label className="block">
                            <span className={kelasLabelFilter}>Tanggal</span>
                            <input
                                type="date"
                                aria-label="Tanggal"
                                value={tanggal}
                                onChange={(e) => setTanggal(e.target.value)}
                                className={kelasKontrol}
                            />
                        </label>
                        <label className="block">
                            <span className={kelasLabelFilter}>Mata Pelajaran</span>
                            <input
                                type="text"
                                aria-label="Mata Pelajaran"
                                value={mapel}
                                onChange={(e) => setMapel(e.target.value)}
                                placeholder="Cari mapel..."
                                className={kelasKontrol}
                            />
                        </label>
                        <label className="block">
                            <span className={kelasLabelFilter}>Status</span>
                            <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className={kelasKontrol}>
                                <option value="">Semua Status</option>
                                {STATUS.map((s) => (
                                    <option key={s} value={s}>
                                        {besar(s)}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <div className="flex gap-2">
                            <button type="button" onClick={() => void muat()} disabled={loading} className={kelasTombolMuat}>
                                {loading ? '...' : '↻ Muat'}
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setTanggal(hariIniWib());
                                    setCari('');
                                    setStatus('');
                                    setMapel('');
                                }}
                                className={kelasTombolReset}
                            >
                                Reset
                            </button>
                        </div>
                    </div>
                </KotakFilter>

                <div className={`${kelasKartu} overflow-hidden`}>
                    <div className="px-6 py-4 border-b border-gray-100">
                        <h2 className="font-bold text-gray-800">Data Kehadiran Guru</h2>
                        <p className="text-xs text-gray-400 mt-1">
                            Menampilkan {filtered.length} data · halaman {pg.page}/{pg.totalPages}
                            <span className="mx-2">•</span>* Klik &quot;Foto Bukti&quot; untuk preview foto absensi
                        </p>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className={kelasThead}>
                                <tr>
                                    <th className="px-4 py-3 text-left w-8">No</th>
                                    <th className="px-4 py-3 text-left">Nama Guru</th>
                                    <th className="px-4 py-3 text-left">Mata Pelajaran</th>
                                    <th className="px-4 py-3 text-left">Tanggal</th>
                                    <th className="px-4 py-3 text-left">Jam Masuk</th>
                                    <th className="px-4 py-3 text-left">Status</th>
                                    <th className="px-4 py-3 text-left">Keterangan</th>
                                    <th className="px-4 py-3 text-center">Foto Bukti</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {loading ? (
                                    <BarisMemuat kolom={8} label="Memuat data absensi..." />
                                ) : filtered.length === 0 ? (
                                    <BarisKosong kolom={8} ikon="📋" pesan="Belum ada data absensi untuk filter ini" />
                                ) : (
                                    pg.items.map((r, i) => (
                                        <tr key={r.id} className="hover:bg-gray-50/70">
                                            <td className="px-4 py-3 text-gray-400">{pg.startIndex + i + 1}</td>
                                            <td className="px-4 py-3 font-semibold text-gray-800">{r.guru_nama}</td>
                                            <td className="px-4 py-3 text-gray-600">{r.mata_pelajaran ?? '-'}</td>
                                            <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{r.tanggal}</td>
                                            <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{jamWib(r.jam_masuk)}</td>
                                            <td className="px-4 py-3">
                                                <span
                                                    className={`px-3 py-1 rounded-full text-xs font-bold border capitalize ${
                                                        WARNA_STATUS[r.status.toLowerCase()] ?? 'bg-gray-100 text-gray-600 border-gray-200'
                                                    }`}
                                                >
                                                    {r.status}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-gray-500">{r.keterangan ?? '-'}</td>
                                            <td className="px-4 py-3 text-center">
                                                {r.foto_url ? (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setFoto({
                                                                src: r.foto_url as string,
                                                                nama: `Foto Bukti — ${r.guru_nama}`,
                                                            })
                                                        }
                                                        className="px-3 py-1.5 rounded-lg text-xs font-semibold border bg-blue-50 hover:bg-blue-100 text-blue-600 border-blue-200 whitespace-nowrap"
                                                    >
                                                        📷 Foto Bukti
                                                    </button>
                                                ) : (
                                                    <span className="text-xs text-gray-300">Tidak ada foto</span>
                                                )}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                    {!loading && <PaginasiWaka pagination={pg} label="data" />}
                </div>
            </div>
        </AppLayout>
    );
}
