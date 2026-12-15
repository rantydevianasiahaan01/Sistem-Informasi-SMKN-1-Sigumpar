import { useEffect, useState } from 'react';
import { Head } from '@inertiajs/react';
import toast from 'react-hot-toast';

import { BarisKosong, BarisMemuat, kelasKontrol, kelasLabel, kelasTombolBiru, unduhExcel } from '@/features/bersama/Absensi';
import PilihTahunAjaran from '@/features/bersama/PilihTahunAjaran';
import useTahunAjaran from '@/features/bersama/useTahunAjaran';
import { pesanError } from '@/features/input-nilai/api';
import { KotakCari, Paginasi } from '@/features/input-nilai/Komponen';
import { labelSemester, predikatNilai } from '@/features/input-nilai/konstanta';
import MenuAksi from '@/features/input-nilai/MenuAksi';
import type { ApiRekapKelas, BarisRekapNilai, KelasWali, MapelKelas } from '@/features/wali/api';
import usePagination from '@/hooks/usePagination';
import AppLayout from '@/layouts/AppLayout';

/**
 * Rekap Nilai Final wali kelas, dipindahkan dari halaman lama `wali-kelas/RekapNilaiPage`.
 * Menampilkan nilai yang sudah diinput guru mapel (komponen kosong = "–", bukan 0).
 */

const KKM = 75;

const adaNilai = (v: number | null): v is number => v !== null;
const formatNilai = (v: number | null) => (adaNilai(v) ? v.toFixed(2) : '–');
const kelasPredikat = (n: number) =>
    n >= 90
        ? 'bg-green-100 text-green-700'
        : n >= 80
          ? 'bg-blue-100 text-blue-700'
          : n >= 70
            ? 'bg-yellow-100 text-yellow-700'
            : n >= 60
              ? 'bg-orange-100 text-orange-700'
              : 'bg-red-100 text-red-700';
const teksPerilaku = (r: BarisRekapNilai) =>
    r.predikat_perilaku ? (adaNilai(r.nilai_perilaku) ? `${r.predikat_perilaku} (${r.nilai_perilaku})` : r.predikat_perilaku) : '–';

const KOMPONEN = [
    ['rata_harian', 'Harian'],
    ['tugas', 'Tugas'],
    ['kuis', 'Kuis'],
    ['uts', 'UTS'],
    ['uas', 'UAS'],
    ['praktik', 'Praktik'],
] as const;

/** Isi halaman Rekap Nilai Final; `api` menentukan kelas mana yang bisa dipilih (wali: kelasnya, pimpinan: semua). */
export default function HalamanRekapNilai({ api }: { api: Pick<ApiRekapKelas, 'getKelas' | 'getMapelKelas' | 'getRekapNilai'> }) {
    const ta = useTahunAjaran();
    const [kelasList, setKelasList] = useState<KelasWali[]>([]);
    const [mapelList, setMapelList] = useState<MapelKelas[]>([]);
    const [kelasId, setKelasId] = useState('');
    const [mapelId, setMapelId] = useState('');
    const [rows, setRows] = useState<BarisRekapNilai[]>([]);
    const [loading, setLoading] = useState(false);
    const [cari, setCari] = useState('');

    useEffect(() => {
        if (!ta.siap) return;
        api.getKelas(ta.tahunAjaranId ? { tahun_ajaran_id: ta.tahunAjaranId } : {})
            .then((res) => {
                setKelasList(res.data);
                setKelasId(res.data.length === 1 ? res.data[0]!.id : '');
            })
            .catch((err: unknown) => toast.error(pesanError(err, 'Gagal memuat kelas')));
    }, [api, ta.siap, ta.tahunAjaranId]);

    const muat = async (kelas: string, mapel: string) => {
        setLoading(true);
        try {
            const res = await api.getRekapNilai({
                kelas_id: kelas,
                pengampu_id: mapel || undefined,
            });
            setRows(res.data);
            if (res.data.length === 0)
                toast('Belum ada nilai untuk filter yang dipilih', {
                    icon: 'ℹ️',
                });
        } catch (err) {
            toast.error(pesanError(err, 'Gagal memuat rekap nilai final'));
            setRows([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        setMapelId('');
        setRows([]);
        if (!kelasId) {
            setMapelList([]);
            return;
        }
        api.getMapelKelas(kelasId)
            .then((res) => setMapelList(res.data))
            .catch((err: unknown) => toast.error(pesanError(err, 'Gagal memuat mapel')));
        void muat(kelasId, '');
    }, [api, kelasId]);

    const q = cari.trim().toLowerCase();
    const filtered = rows.filter((r) => !q || [r.nama_siswa, r.nisn ?? '', r.nama_mapel].some((t) => t.toLowerCase().includes(q)));
    const akhir = filtered.map((r) => r.nilai_akhir).filter(adaNilai);
    const statistik = {
        total: filtered.length,
        rata: akhir.length ? akhir.reduce((a, b) => a + b, 0) / akhir.length : null,
        tertinggi: akhir.length ? Math.max(...akhir) : null,
        tuntas: akhir.filter((n) => n >= KKM).length,
        belum: akhir.filter((n) => n < KKM).length,
    };
    const pg = usePagination(filtered);

    const ekspor = () =>
        unduhExcel(
            filtered.map((r, i) => ({
                No: i + 1,
                NISN: r.nisn ?? '-',
                Nama: r.nama_siswa,
                Kelas: kelasList.find((k) => k.id === kelasId)!.nama_kelas,
                Mapel: r.nama_mapel,
                Semester: labelSemester(r.semester),
                ...Object.fromEntries(KOMPONEN.map(([k, label]) => [label, r[k] ?? ''])),
                Perilaku: r.predikat_perilaku ? teksPerilaku(r) : '',
                'Nilai Akhir': r.nilai_akhir ?? '',
                Predikat: adaNilai(r.nilai_akhir) ? predikatNilai(r.nilai_akhir) : '',
            })),
            'Rekap Nilai Final',
            'rekap-nilai-final',
        );

    const namaKelas = kelasList.find((k) => k.id === kelasId)?.nama_kelas;
    const kartu = [
        ['Total Data', String(statistik.total), 'text-gray-800'],
        ['Rata-rata', formatNilai(statistik.rata), 'text-blue-600'],
        ['Tertinggi', formatNilai(statistik.tertinggi), 'text-green-600'],
        ['Tuntas', String(statistik.tuntas), 'text-emerald-600'],
        ['Belum Tuntas', String(statistik.belum), 'text-red-600'],
    ] as const;

    return (
        <AppLayout>
            <Head title="Rekap Nilai Final" />
            <div className="w-full">
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 px-4 md:px-6 py-5 mb-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h1 className="text-2xl font-bold text-gray-800 tracking-tight">REKAP NILAI FINAL</h1>
                            <p className="text-sm text-gray-500 mt-0.5">Rekap nilai siswa berdasarkan nilai yang sudah diinput oleh guru-mapel</p>
                        </div>
                        <MenuAksi onExport={ekspor} exportDisabled={filtered.length === 0} />
                    </div>
                </div>

                <div className="space-y-6">
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-4 md:p-5">
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                            <PilihTahunAjaran nilai={ta.tahunAjaranId} onUbah={ta.setTahunAjaranId} daftar={ta.daftar} className="" />
                            <label className="block">
                                <span className={kelasLabel}>Kelas</span>
                                <select value={kelasId} onChange={(e) => setKelasId(e.target.value)} aria-label="Kelas" className={kelasKontrol}>
                                    <option value="">-- Pilih Kelas --</option>
                                    {kelasList.map((k) => (
                                        <option key={k.id} value={k.id}>
                                            {k.nama_kelas}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label className="block">
                                <span className={kelasLabel}>Mata Pelajaran</span>
                                <select
                                    value={mapelId}
                                    onChange={(e) => {
                                        setMapelId(e.target.value);
                                        if (kelasId) void muat(kelasId, e.target.value);
                                    }}
                                    aria-label="Mata Pelajaran"
                                    className={kelasKontrol}
                                >
                                    <option value="">Semua Mapel</option>
                                    {mapelList.map((m) => (
                                        <option key={m.id} value={m.id}>
                                            {m.nama_mapel}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <div className="flex items-end">
                                <button
                                    type="button"
                                    onClick={() => void muat(kelasId, mapelId)}
                                    disabled={!kelasId || loading}
                                    className={`w-full ${kelasTombolBiru}`}
                                >
                                    {loading ? 'Memuat...' : 'Tampilkan'}
                                </button>
                            </div>
                        </div>
                        <p className="mt-4 text-xs text-gray-500">
                            Rekap ini mengambil nilai yang sudah disimpan oleh guru-mapel untuk tahun ajaran {ta.label || 'yang dipilih'}. Semester
                            ditampilkan per baris.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                        {kartu.map(([label, nilai, warna]) => (
                            <div key={label} className="bg-white rounded-2xl border border-gray-200 shadow-sm p-4">
                                <p className="text-xs text-gray-400 font-semibold uppercase">{label}</p>
                                <p className={`text-2xl font-bold mt-1 ${warna}`}>{nilai}</p>
                            </div>
                        ))}
                    </div>

                    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                        <div className="px-4 md:px-6 py-4 border-b border-gray-100">
                            <h2 className="font-bold text-gray-800 text-sm uppercase tracking-wide">Tabel Rekap Nilai</h2>
                            <p className="text-xs text-gray-400 mt-1">{namaKelas ? `Kelas ${namaKelas}` : 'Pilih kelas untuk menampilkan data'}</p>
                        </div>
                        <div className="px-4 md:px-6 pt-4">
                            <KotakCari nilai={cari} onUbah={setCari} placeholder="Cari nama, NISN, atau mapel..." />
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-gray-50 border-b border-gray-100 text-xs font-bold text-gray-500 uppercase">
                                    <tr>
                                        <th className="px-4 py-3 text-left">No</th>
                                        <th className="px-4 py-3 text-left">NISN</th>
                                        <th className="px-4 py-3 text-left">Nama Siswa</th>
                                        <th className="px-4 py-3 text-left">Mapel</th>
                                        {KOMPONEN.map(([k, label]) => (
                                            <th key={k} className="px-4 py-3 text-center">
                                                {label}
                                            </th>
                                        ))}
                                        <th className="px-4 py-3 text-center">Perilaku</th>
                                        <th className="px-4 py-3 text-center">Akhir</th>
                                        <th className="px-4 py-3 text-center">Predikat</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                    {loading ? (
                                        <BarisMemuat kolom={13} label="Memuat data..." />
                                    ) : filtered.length === 0 ? (
                                        <BarisKosong
                                            kolom={13}
                                            ikon="📊"
                                            pesan={
                                                !kelasId
                                                    ? 'Pilih kelas untuk menampilkan data'
                                                    : cari
                                                      ? 'Tidak ada data yang cocok'
                                                      : 'Belum ada nilai'
                                            }
                                        />
                                    ) : (
                                        pg.items.map((r, i) => (
                                            <tr key={r.id} className="hover:bg-gray-50/70">
                                                <td className="px-4 py-3 text-gray-400">{pg.startIndex + i + 1}</td>
                                                <td className="px-4 py-3 text-gray-500 text-xs">{r.nisn ?? '-'}</td>
                                                <td className="px-4 py-3 font-semibold text-gray-800">{r.nama_siswa}</td>
                                                <td className="px-4 py-3 text-gray-600">
                                                    {r.nama_mapel}
                                                    <span className="block text-xs text-gray-400">Semester {labelSemester(r.semester)}</span>
                                                </td>
                                                {KOMPONEN.map(([k]) => (
                                                    <td key={k} className="px-4 py-3 text-center text-gray-700">
                                                        {formatNilai(r[k])}
                                                    </td>
                                                ))}
                                                <td className="px-4 py-3 text-center text-gray-700">{teksPerilaku(r)}</td>
                                                <td className="px-4 py-3 text-center font-bold text-gray-800">{formatNilai(r.nilai_akhir)}</td>
                                                <td className="px-4 py-3 text-center">
                                                    {adaNilai(r.nilai_akhir) ? (
                                                        <span className={`px-2 py-1 rounded-full text-xs font-bold ${kelasPredikat(r.nilai_akhir)}`}>
                                                            {predikatNilai(r.nilai_akhir)}
                                                        </span>
                                                    ) : (
                                                        '–'
                                                    )}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                        <div className="px-4 md:px-6 py-3">
                            <Paginasi pagination={pg} label="baris" />
                        </div>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
