import { useEffect, useState } from 'react';
import { Head } from '@inertiajs/react';
import toast from 'react-hot-toast';

import {
    barisExcelRekap,
    BarisKosong,
    BarisMemuat,
    kelasKontrol,
    kelasLabel,
    kelasTombolBiru,
    RingkasanStatus,
    TabelRekapAbsensi,
    unduhExcel,
} from '@/features/bersama/Absensi';
import PilihTahunAjaran from '@/features/bersama/PilihTahunAjaran';
import useTahunAjaran from '@/features/bersama/useTahunAjaran';
import { pesanError } from '@/features/input-nilai/api';
import { KotakCari } from '@/features/input-nilai/Komponen';
import MenuAksi from '@/features/input-nilai/MenuAksi';
import { pimpinanApi } from '@/features/pimpinan/api';
import type { BarisRekapPresensi, KelasWali, MapelKelas } from '@/features/wali/api';
import usePagination from '@/hooks/usePagination';
import AppLayout from '@/layouts/AppLayout';

/**
 * Rekap Absensi Siswa untuk Kepala Sekolah (port `RekapAbsensiSiswaPage` lama):
 * pilih kelas (semua kelas), opsional mata pelajaran dan rentang tanggal, lalu Tampilkan.
 */

const STATUS = ['hadir', 'izin', 'sakit', 'alpa', 'terlambat'] as const;
const KOLOM = 3 + STATUS.length + 2;

export default function KepsekAbsensiSiswa() {
    const ta = useTahunAjaran();
    const [kelasList, setKelasList] = useState<KelasWali[]>([]);
    const [kelasId, setKelasId] = useState('');
    const [mapelList, setMapelList] = useState<MapelKelas[]>([]);
    const [mapelId, setMapelId] = useState('');
    const [mulai, setMulai] = useState('');
    const [akhir, setAkhir] = useState('');
    const [cari, setCari] = useState('');
    const [data, setData] = useState<BarisRekapPresensi[] | null>(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (!ta.siap) return;
        setKelasId('');
        setData(null);
        pimpinanApi
            .getKelas(ta.tahunAjaranId ? { tahun_ajaran_id: ta.tahunAjaranId } : undefined)
            .then((res) => setKelasList(res.data))
            .catch((err: unknown) => {
                toast.error(pesanError(err, 'Gagal memuat daftar kelas'));
                setKelasList([]);
            });
    }, [ta.siap, ta.tahunAjaranId]);

    useEffect(() => {
        setMapelId('');
        setMapelList([]);
        if (!kelasId) return;
        pimpinanApi
            .getMapelKelas(kelasId)
            .then((res) => setMapelList(res.data))
            .catch((err: unknown) => toast.error(pesanError(err, 'Gagal memuat mata pelajaran')));
    }, [kelasId]);

    const tampilkan = async () => {
        if (!kelasId) {
            toast.error('Pilih kelas terlebih dahulu');
            return;
        }
        setLoading(true);
        try {
            const res = await pimpinanApi.getRekapMapel({
                kelas_id: kelasId,
                pengampu_id: mapelId || undefined,
                tanggal_mulai: mulai || undefined,
                tanggal_akhir: akhir || undefined,
            });
            setData(res.data);
        } catch (err) {
            toast.error(pesanError(err, 'Gagal memuat rekap absensi'));
            setData([]);
        } finally {
            setLoading(false);
        }
    };

    const q = cari.toLowerCase();
    const filtered = (data ?? []).filter((r) => r.nama_lengkap.toLowerCase().includes(q) || (r.nisn ?? '').includes(cari));
    const pg = usePagination(filtered);
    const total = (s: string) => filtered.reduce((n, r) => n + r[s as (typeof STATUS)[number]], 0);
    // Hanya dipakai setelah Tampilkan, saat kelas terpilih pasti ada di daftar.
    const namaKelas = Object.fromEntries(kelasList.map((k) => [k.id, k.nama_kelas]))[kelasId];
    const mapel = mapelList.find((m) => m.id === mapelId);

    const ekspor = () =>
        unduhExcel(barisExcelRekap(filtered, STATUS, true), 'Rekap Absensi Siswa', `rekap-absensi-siswa-${namaKelas}`);

    const kosong = loading ? (
        <BarisMemuat kolom={KOLOM} label="Memuat rekap..." />
    ) : data === null ? (
        <BarisKosong kolom={KOLOM} ikon="🏫" pesan="Pilih kelas terlebih dahulu." />
    ) : filtered.length === 0 ? (
        <BarisKosong kolom={KOLOM} ikon="🔍" pesan="Tidak ada siswa yang cocok." />
    ) : null;

    return (
        <AppLayout>
            <Head title="Rekap Absensi Siswa" />
            <div className="w-full">
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 px-6 py-5 mb-6 flex flex-wrap justify-between items-start gap-3">
                    <div>
                        <h1 className="text-xl md:text-2xl font-bold text-gray-800">Rekap Absensi Siswa</h1>
                        <p className="text-sm text-gray-500 mt-1">
                            Kepala sekolah dapat melihat rekap absensi siswa per kelas dan opsional per mata pelajaran.
                        </p>
                    </div>
                    <MenuAksi onExport={ekspor} exportDisabled={filtered.length === 0} />
                </div>

                <div className="space-y-6">
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-5">
                        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-3 items-end">
                            <PilihTahunAjaran nilai={ta.tahunAjaranId} onUbah={ta.setTahunAjaranId} daftar={ta.daftar} className="" />
                            <label className="block">
                                <span className={kelasLabel}>Kelas</span>
                                <select value={kelasId} onChange={(e) => setKelasId(e.target.value)} className={kelasKontrol}>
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
                                <select value={mapelId} onChange={(e) => setMapelId(e.target.value)} disabled={!kelasId} className={kelasKontrol}>
                                    <option value="">Semua Mapel</option>
                                    {mapelList.map((m) => (
                                        <option key={m.id} value={m.id}>
                                            {m.nama_mapel}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label className="block">
                                <span className={kelasLabel}>Tanggal Mulai</span>
                                <input type="date" value={mulai} onChange={(e) => setMulai(e.target.value)} className={kelasKontrol} />
                            </label>
                            <label className="block">
                                <span className={kelasLabel}>Tanggal Akhir</span>
                                <input type="date" value={akhir} onChange={(e) => setAkhir(e.target.value)} className={kelasKontrol} />
                            </label>
                            <button type="button" onClick={() => void tampilkan()} disabled={loading} className={kelasTombolBiru}>
                                {loading ? 'Memuat...' : 'Tampilkan'}
                            </button>
                        </div>
                    </div>

                    {data !== null && (
                        <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 text-sm text-blue-800">
                            Filter aktif: <strong>{namaKelas}</strong> · {mapel ? mapel.nama_mapel : 'Semua Mapel'}
                            {mulai || akhir ? ` · ${mulai || '...'} s/d ${akhir || '...'}` : ' · Seluruh tahun ajaran'}
                        </div>
                    )}

                    <RingkasanStatus
                        items={[
                            { label: 'Siswa', nilai: filtered.length },
                            { label: 'Hadir', nilai: total('hadir'), kelas: 'bg-green-50 border-green-200 text-green-700' },
                            { label: 'Izin', nilai: total('izin'), kelas: 'bg-yellow-50 border-yellow-200 text-yellow-700' },
                            { label: 'Sakit', nilai: total('sakit'), kelas: 'bg-blue-50 border-blue-200 text-blue-700' },
                            { label: 'Alpa', nilai: total('alpa'), kelas: 'bg-red-50 border-red-200 text-red-700' },
                            { label: 'Terlambat', nilai: total('terlambat'), kelas: 'bg-orange-50 border-orange-200 text-orange-700' },
                        ]}
                    />

                    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
                            <h2 className="font-bold text-gray-800">Tabel Rekap Absensi</h2>
                            <div className="w-full md:w-72">
                                <KotakCari nilai={cari} onUbah={setCari} placeholder="Cari nama siswa atau NISN..." />
                            </div>
                        </div>
                        <TabelRekapAbsensi pg={pg} status={STATUS} kosong={kosong} tampilNisn />
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
