import { useMemo, useState } from 'react';
import { Head, router } from '@inertiajs/react';

import { unduhExcel } from '@/features/bersama/excel';
import { KotakCari } from '@/features/input-nilai/Komponen';
import MenuAksi from '@/features/input-nilai/MenuAksi';
import {
    cocok,
    KartuAngka,
    kelasKartu,
    kelasKontrol,
    kelasLabelFilter,
    kelasThead,
    kelasTombolMuat,
    kelasTombolReset,
    KepalaWaka,
    KotakFilter,
    PaginasiWaka,
} from '@/features/waka/Komponen';
import usePagination from '@/hooks/usePagination';
import AppLayout from '@/layouts/AppLayout';

interface JadwalItem {
    id: string;
    hari: string;
    waktu_mulai: string | null;
    waktu_berakhir: string | null;
    nama_mapel: string;
    nama_kelas: string;
    guru_nama: string;
}

const HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const urutanHari = (h: string): number => {
    const i = HARI.indexOf(h);
    return i === -1 ? 99 : i;
};
const jam = (t: string | null): string => (t ? t.slice(0, 5) : '-');
const mulai = (r: { waktu_mulai: string | null }): string => r.waktu_mulai ?? '';

/** Monitoring Jadwal Mengajar Waka — tampilan sama dengan WakakurJadwalPage lama. */
export default function WakaJadwal({ jadwal }: { jadwal: JadwalItem[] }) {
    const [cari, setCari] = useState('');
    const [hari, setHari] = useState('');

    const rows = useMemo(() => [...jadwal].sort((a, b) => urutanHari(a.hari) - urutanHari(b.hari) || mulai(a).localeCompare(mulai(b))), [jadwal]);

    const stats = useMemo(
        () => ({
            guru: new Set(rows.map((r) => r.guru_nama)).size,
            kelas: new Set(rows.map((r) => r.nama_kelas)).size,
            mapel: new Set(rows.map((r) => r.nama_mapel)).size,
        }),
        [rows],
    );

    const kata = cari.trim().toLowerCase();
    const filtered = rows.filter((r) => (!hari || r.hari === hari) && cocok(kata, r.guru_nama, r.nama_kelas, r.nama_mapel, r.hari));
    const pg = usePagination(filtered);

    const perHari = HARI.map((h) => ({
        hari: h,
        jumlah: filtered.filter((r) => r.hari === h).length,
    })).filter((h) => h.jumlah > 0);

    const muat = () => router.reload({ only: ['jadwal'] });

    const ekspor = () =>
        unduhExcel(
            filtered.map((r, i) => ({
                No: i + 1,
                Hari: r.hari,
                'Jam Mulai': jam(r.waktu_mulai),
                'Jam Selesai': jam(r.waktu_berakhir),
                'Mata Pelajaran': r.nama_mapel,
                Kelas: r.nama_kelas,
                Guru: r.guru_nama,
            })),
            'Jadwal Mengajar',
            `monitoring-jadwal-mengajar-${hari ? hari.toLowerCase() : 'semua-hari'}`,
        );

    return (
        <AppLayout>
            <Head title="Monitoring Jadwal" />
            <div className="w-full space-y-6">
                <KepalaWaka judul="MONITORING JADWAL MENGAJAR" sub="Pantau jadwal mengajar guru berdasarkan hari, kelas, dan mata pelajaran">
                    <MenuAksi onExport={ekspor} exportDisabled={filtered.length === 0} />
                </KepalaWaka>

                <div className="flex">
                    <KotakCari
                        nilai={cari}
                        onUbah={(v) => {
                            setCari(v);
                            pg.setPage(1);
                        }}
                        placeholder="Cari guru, kelas, mapel, atau hari..."
                    />
                </div>

                <KartuAngka
                    kolom="grid-cols-2 md:grid-cols-4"
                    items={[
                        {
                            label: 'Total Jadwal',
                            nilai: rows.length,
                            kartu: 'bg-white border border-gray-200',
                            warna: 'text-gray-800',
                        },
                        {
                            label: 'Total Guru',
                            nilai: stats.guru,
                            kartu: 'bg-blue-50 border border-blue-200',
                            warna: 'text-blue-700',
                        },
                        {
                            label: 'Total Kelas',
                            nilai: stats.kelas,
                            kartu: 'bg-green-50 border border-green-200',
                            warna: 'text-green-700',
                        },
                        {
                            label: 'Total Mapel',
                            nilai: stats.mapel,
                            kartu: 'bg-orange-50 border border-orange-200',
                            warna: 'text-orange-700',
                        },
                    ]}
                />

                <KotakFilter judul="Filter Jadwal">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                        <label className="block">
                            <span className={kelasLabelFilter}>Hari</span>
                            <select
                                aria-label="Hari"
                                value={hari}
                                onChange={(e) => {
                                    setHari(e.target.value);
                                    pg.setPage(1);
                                }}
                                className={kelasKontrol}
                            >
                                <option value="">Semua Hari</option>
                                {HARI.map((h) => (
                                    <option key={h} value={h}>
                                        {h}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <div className="flex gap-2 md:col-span-2">
                            <button type="button" onClick={muat} className={kelasTombolMuat}>
                                ↻ Muat
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setHari('');
                                    setCari('');
                                    pg.setPage(1);
                                }}
                                className={kelasTombolReset}
                            >
                                Reset
                            </button>
                        </div>
                    </div>
                </KotakFilter>

                <div className={`${kelasKartu} overflow-hidden`}>
                    <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-4 border-b border-gray-100">
                        <h2 className="font-bold text-gray-800">
                            Tabel Mengajar
                            <span className="ml-2 text-xs font-normal text-gray-400">
                                ({filtered.length} data · halaman {pg.page}/{pg.totalPages})
                            </span>
                        </h2>
                        <p className="text-xs text-gray-400">* Kolom guru menampilkan nama guru, bukan kode guru</p>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className={kelasThead}>
                                <tr>
                                    <th className="px-4 py-3 text-left w-8">No</th>
                                    <th className="px-4 py-3 text-left">Hari</th>
                                    <th className="px-4 py-3 text-left">Waktu</th>
                                    <th className="px-4 py-3 text-left">Mata Pelajaran</th>
                                    <th className="px-4 py-3 text-left">Kelas</th>
                                    <th className="px-4 py-3 text-left">Guru</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {filtered.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="py-16 text-center text-gray-400">
                                            <p className="text-4xl mb-2">📅</p>
                                            <p>{rows.length === 0 ? 'Belum ada jadwal mengajar' : 'Tidak ada jadwal yang cocok dengan filter'}</p>
                                        </td>
                                    </tr>
                                ) : (
                                    pg.items.map((r, i) => (
                                        <tr key={r.id} className="hover:bg-gray-50/70">
                                            <td className="px-4 py-3 text-gray-400">{pg.startIndex + i + 1}</td>
                                            <td className="px-4 py-3">
                                                <span className="px-3 py-1 rounded-full text-xs font-bold border uppercase bg-blue-50 text-blue-700 border-blue-200">
                                                    {r.hari}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-gray-500 font-mono text-xs whitespace-nowrap">
                                                {jam(r.waktu_mulai)} - {jam(r.waktu_berakhir)}
                                            </td>
                                            <td className="px-4 py-3 font-semibold text-gray-800">{r.nama_mapel}</td>
                                            <td className="px-4 py-3 text-gray-600">{r.nama_kelas}</td>
                                            <td className="px-4 py-3 font-semibold text-gray-800">{r.guru_nama}</td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                    <PaginasiWaka pagination={pg} label="jadwal" />
                </div>

                {perHari.length > 0 && (
                    <div className={`${kelasKartu} p-6`}>
                        <p className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-3">Ringkasan Jadwal per Hari</p>
                        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
                            {perHari.map((h) => (
                                <div key={h.hari} className="rounded-xl border border-gray-200 bg-gray-50 p-3 text-center">
                                    <p className="text-xs font-semibold text-gray-500 mb-1">{h.hari}</p>
                                    <p className="text-xl font-bold text-gray-800">{h.jumlah}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
