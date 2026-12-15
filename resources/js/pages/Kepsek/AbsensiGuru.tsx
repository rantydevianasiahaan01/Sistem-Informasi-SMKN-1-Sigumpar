import { useCallback, useEffect, useState } from 'react';
import { Head } from '@inertiajs/react';
import toast from 'react-hot-toast';

import {
    BarisKosong,
    BarisMemuat,
    kelasKontrol,
    kelasLabel,
    labelStatus,
    RingkasanStatus,
    unduhExcel,
    WARNA_STATUS,
} from '@/features/bersama/Absensi';
import { hariIniLokal } from '@/features/bersama/importExcel';
import PilihTahunAjaran from '@/features/bersama/PilihTahunAjaran';
import PratinjauGambar from '@/features/bersama/PratinjauGambar';
import useTahunAjaran from '@/features/bersama/useTahunAjaran';
import { pesanError } from '@/features/input-nilai/api';
import { KotakCari, Paginasi } from '@/features/input-nilai/Komponen';
import MenuAksi from '@/features/input-nilai/MenuAksi';
import { type AbsensiGuruPimpinan, type FilterAbsensiGuru, pimpinanApi } from '@/features/pimpinan/api';
import usePagination from '@/hooks/usePagination';
import AppLayout from '@/layouts/AppLayout';

/**
 * Rekap Absensi Guru untuk Kepala Sekolah (port `RekapAbsensiGuruPage` lama):
 * per hari atau rentang tanggal, filter status, foto absensi, dan ekspor Excel.
 */

const STATUS = ['hadir', 'terlambat', 'izin', 'sakit', 'alpa'] as const;
const KELAS_KARTU: Record<string, string> = {
    hadir: 'bg-green-50 border-green-200 text-green-700',
    terlambat: 'bg-orange-50 border-orange-200 text-orange-700',
    izin: 'bg-yellow-50 border-yellow-200 text-yellow-700',
    sakit: 'bg-blue-50 border-blue-200 text-blue-700',
    alpa: 'bg-red-50 border-red-200 text-red-700',
};

export const jamWib = (iso: string | null): string =>
    iso ? `${new Date(iso).toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' })} WIB` : '-';

export default function KepsekAbsensiGuru() {
    const hariIni = hariIniLokal();
    const ta = useTahunAjaran();
    const [rows, setRows] = useState<AbsensiGuruPimpinan[]>([]);
    const [loading, setLoading] = useState(true);
    const [mode, setMode] = useState<'harian' | 'range'>('harian');
    const [tanggal, setTanggal] = useState(hariIni);
    const [mulai, setMulai] = useState(hariIni);
    const [akhir, setAkhir] = useState(hariIni);
    const [status, setStatus] = useState('');
    const [cari, setCari] = useState('');
    const [foto, setFoto] = useState<string | null>(null);

    const muat = useCallback(async () => {
        if (!ta.siap) return;
        const params: FilterAbsensiGuru = mode === 'harian' ? { tanggal } : { tanggal_mulai: mulai, tanggal_akhir: akhir };
        if (status) params.status = status;
        if (ta.tahunAjaranId) params.tahun_ajaran_id = ta.tahunAjaranId;
        setLoading(true);
        try {
            setRows((await pimpinanApi.getAbsensiGuru(params)).data);
        } catch (err) {
            toast.error(pesanError(err, 'Gagal memuat data absensi guru'));
            setRows([]);
        } finally {
            setLoading(false);
        }
    }, [ta.siap, ta.tahunAjaranId, mode, tanggal, mulai, akhir, status]);

    useEffect(() => {
        void muat();
    }, [muat]);

    const q = cari.toLowerCase();
    const filtered = rows.filter((r) => r.nama_guru.toLowerCase().includes(q) || (r.mata_pelajaran ?? '').toLowerCase().includes(q));
    const pg = usePagination(filtered);

    const ekspor = () =>
        unduhExcel(
            filtered.map((r, i) => ({
                No: i + 1,
                'Nama Guru': r.nama_guru,
                'Mata Pelajaran': r.mata_pelajaran ?? '-',
                Tanggal: r.tanggal,
                'Jam Masuk': jamWib(r.jam_masuk),
                Status: r.status,
                Keterangan: r.keterangan ?? '-',
            })),
            'Rekap Absensi Guru',
            `rekap-absensi-guru-${mode === 'harian' ? tanggal : `${mulai}_sd_${akhir}`}`,
        );

    const reset = () => {
        setMode('harian');
        setTanggal(hariIni);
        setMulai(hariIni);
        setAkhir(hariIni);
        setStatus('');
        setCari('');
    };

    return (
        <AppLayout>
            <Head title="Rekap Absensi Guru" />
            <div className="w-full">
                {foto && <PratinjauGambar src={foto} nama="Foto Absensi Guru" onClose={() => setFoto(null)} />}

                <div className="bg-white rounded-xl shadow-sm border border-gray-200 px-6 py-5 mb-6 flex flex-wrap justify-between items-start gap-3">
                    <div>
                        <h1 className="text-xl md:text-2xl font-bold text-gray-800">REKAP ABSENSI GURU</h1>
                        <p className="text-sm text-gray-500 mt-1">
                            Kepala sekolah dapat melihat rekap absensi guru per hari atau berdasarkan range waktu.
                        </p>
                    </div>
                    <MenuAksi onExport={ekspor} exportDisabled={filtered.length === 0} />
                </div>

                <div className="space-y-6">
                    <RingkasanStatus
                        items={[
                            { label: 'Total', nilai: filtered.length },
                            ...STATUS.map((st) => ({
                                label: labelStatus(st),
                                nilai: filtered.filter((r) => r.status === st).length,
                                kelas: KELAS_KARTU[st],
                            })),
                        ]}
                    />

                    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-5">
                        <div className="grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
                            <label className="block">
                                <span className={kelasLabel}>Mode Filter</span>
                                <select value={mode} onChange={(e) => setMode(e.target.value as 'harian' | 'range')} className={kelasKontrol}>
                                    <option value="harian">Per Hari</option>
                                    <option value="range">Range Tanggal</option>
                                </select>
                            </label>
                            {mode === 'harian' ? (
                                <label className="block">
                                    <span className={kelasLabel}>Tanggal</span>
                                    <input type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} className={kelasKontrol} />
                                </label>
                            ) : (
                                <>
                                    <label className="block">
                                        <span className={kelasLabel}>Tanggal Mulai</span>
                                        <input type="date" value={mulai} onChange={(e) => setMulai(e.target.value)} className={kelasKontrol} />
                                    </label>
                                    <label className="block">
                                        <span className={kelasLabel}>Tanggal Akhir</span>
                                        <input type="date" value={akhir} onChange={(e) => setAkhir(e.target.value)} className={kelasKontrol} />
                                    </label>
                                </>
                            )}
                            <label className="block">
                                <span className={kelasLabel}>Status</span>
                                <select value={status} onChange={(e) => setStatus(e.target.value)} className={kelasKontrol}>
                                    <option value="">Semua</option>
                                    {STATUS.map((st) => (
                                        <option key={st} value={st}>
                                            {labelStatus(st)}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <div className="flex gap-2 md:col-span-2">
                                <button
                                    type="button"
                                    onClick={() => void muat()}
                                    disabled={loading}
                                    className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-sm font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-60"
                                >
                                    {loading ? '...' : 'Refresh'}
                                </button>
                                <PilihTahunAjaran nilai={ta.tahunAjaranId} onUbah={ta.setTahunAjaranId} daftar={ta.daftar} className="flex-1" />
                            </div>
                            <div className="md:col-span-6 flex justify-end">
                                <button
                                    type="button"
                                    onClick={reset}
                                    className="px-4 py-2 border border-gray-200 rounded-lg text-sm font-semibold text-gray-500 hover:bg-gray-50"
                                >
                                    Reset Filter
                                </button>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-100 flex flex-col gap-1">
                            <h2 className="font-bold text-gray-800">
                                Data Kehadiran Guru
                                <span className="ml-2 text-xs font-normal text-gray-400">({filtered.length} data)</span>
                            </h2>
                            <p className="text-xs text-gray-400">Jam ditampilkan dalam zona waktu WIB / Asia Jakarta</p>
                        </div>
                        <div className="px-6 pt-4">
                            <KotakCari nilai={cari} onUbah={setCari} placeholder="Cari nama guru atau mata pelajaran..." />
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                    <tr>
                                        {['No', 'Foto', 'Nama Guru', 'Mata Pelajaran', 'Tanggal', 'Jam Masuk', 'Status', 'Keterangan'].map((h) => (
                                            <th key={h} className="px-5 py-3 text-left">
                                                {h}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                    {loading ? (
                                        <BarisMemuat kolom={8} label="Memuat data..." />
                                    ) : filtered.length === 0 ? (
                                        <BarisKosong kolom={8} ikon="📋" pesan="Belum ada data absensi" />
                                    ) : (
                                        pg.items.map((r, i) => (
                                            <tr key={r.id} className="hover:bg-gray-50/70">
                                                <td className="px-5 py-3 text-gray-400">{pg.startIndex + i + 1}</td>
                                                <td className="px-5 py-3">
                                                    {r.foto_url ? (
                                                        <button
                                                            type="button"
                                                            onClick={() => setFoto(r.foto_url)}
                                                            aria-label={`Foto absensi ${r.nama_guru}`}
                                                        >
                                                            <img
                                                                src={r.foto_url}
                                                                alt="Foto Absensi"
                                                                className="w-12 h-12 object-cover rounded-lg border border-gray-200 hover:opacity-80"
                                                            />
                                                        </button>
                                                    ) : (
                                                        <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center text-gray-300">
                                                            📷
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="px-5 py-3 font-semibold text-gray-800">{r.nama_guru}</td>
                                                <td className="px-5 py-3 text-gray-500">{r.mata_pelajaran ?? '-'}</td>
                                                <td className="px-5 py-3 text-gray-500">{r.tanggal}</td>
                                                <td className="px-5 py-3 text-gray-500 font-mono text-xs">{jamWib(r.jam_masuk)}</td>
                                                <td className="px-5 py-3">
                                                    <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${WARNA_STATUS[r.status]}`}>
                                                        {r.status}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-3 text-gray-500 max-w-xs truncate">{r.keterangan ?? '-'}</td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                            <div className="px-4 md:px-6 py-3">
                                <Paginasi pagination={pg} label="baris" />
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
