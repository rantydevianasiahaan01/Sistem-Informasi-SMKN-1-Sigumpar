import { useEffect, useState } from 'react';
import { Head } from '@inertiajs/react';
import { Download, Eye } from 'lucide-react';
import toast from 'react-hot-toast';

import { BarisKosong, BarisMemuat, kelasKontrol, kelasLabel, kelasTombolBiru, unduhExcel } from '@/features/bersama/Absensi';
import PilihTahunAjaran from '@/features/bersama/PilihTahunAjaran';
import useTahunAjaran from '@/features/bersama/useTahunAjaran';
import { pesanError } from '@/features/input-nilai/api';
import { KotakCari, Paginasi } from '@/features/input-nilai/Komponen';
import MenuAksi from '@/features/input-nilai/MenuAksi';
import { monitoringVokasiApi, urlBerkasPimpinan } from '@/features/pimpinan/api';
import type { KelasVokasi, NilaiUkk, ProgresUkk, SertifikatUkk, SiswaVokasi, SoalUkk } from '@/features/vokasi/api';
import { denganTa } from '@/features/vokasi/api';
import usePagination from '@/hooks/usePagination';
import AppLayout from '@/layouts/AppLayout';

/**
 * Monitoring UKK Kepala Sekolah (port `UKKKepsekPage` lama, baca saja): rekap progres, nilai,
 * dan sertifikat per siswa kelas, serta bank soal UKK yang disusun Vokasi.
 */

interface DataUkk {
    siswa: SiswaVokasi[];
    progres: ProgresUkk[];
    nilai: NilaiUkk[];
    sertifikat: SertifikatUkk[];
}
type Tab = 'rekap' | 'soal';

const TABS: { key: Tab; label: string }[] = [
    { key: 'rekap', label: 'Rekap Status UKK' },
    { key: 'soal', label: 'Bank Soal UKK' },
];
const kelasTd = 'px-4 py-3';
const lencana = (ok: boolean) => `px-2 py-0.5 rounded-full text-xs font-bold ${ok ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'}`;
const kelasIkon = 'p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-[var(--smk-primary)]';

function TautanBerkas({ jenis, id, nama }: { jenis: 'soal' | 'sertifikat'; id: string; nama: string }) {
    return (
        <>
            <a href={urlBerkasPimpinan(jenis, id)} target="_blank" rel="noreferrer" className={kelasIkon} title={nama} aria-label={`Lihat ${nama}`}>
                <Eye className="w-4 h-4" />
            </a>
            {jenis === 'sertifikat' && (
                <a href={urlBerkasPimpinan(jenis, id, true)} className={kelasIkon} title={nama} aria-label={`Unduh ${nama}`}>
                    <Download className="w-4 h-4" />
                </a>
            )}
        </>
    );
}

export default function KepsekUkk() {
    const ta = useTahunAjaran();
    const [tab, setTab] = useState<Tab>('rekap');
    const [kelasList, setKelasList] = useState<KelasVokasi[]>([]);
    const [kelasId, setKelasId] = useState('');
    const [data, setData] = useState<DataUkk | null>(null);
    const [loading, setLoading] = useState(false);
    const [soal, setSoal] = useState<SoalUkk[]>([]);
    const [loadingSoal, setLoadingSoal] = useState(true);
    const [cari, setCari] = useState('');

    useEffect(() => {
        if (!ta.siap) return;
        const params = denganTa(ta.tahunAjaranId);
        setKelasId('');
        setData(null);
        setLoadingSoal(true);
        monitoringVokasiApi
            .getKelas(params)
            .then((res) => setKelasList(res.data))
            .catch((err: unknown) => {
                toast.error(pesanError(err, 'Gagal memuat daftar kelas'));
                setKelasList([]);
            });
        monitoringVokasiApi
            .getSoalUkk(params)
            .then((res) => setSoal(res.data))
            .catch((err: unknown) => {
                toast.error(pesanError(err, 'Gagal memuat bank soal UKK'));
                setSoal([]);
            })
            .finally(() => setLoadingSoal(false));
    }, [ta.siap, ta.tahunAjaranId]);

    const tampilkan = async () => {
        setLoading(true);
        const params = denganTa(ta.tahunAjaranId, { kelas_id: kelasId });
        try {
            const [siswa, progres, nilai, sertifikat] = await Promise.all([
                monitoringVokasiApi.getSiswa(kelasId),
                monitoringVokasiApi.getProgresUkk(params),
                monitoringVokasiApi.getNilaiUkk(params),
                monitoringVokasiApi.getSertifikat(params),
            ]);
            setData({ siswa: siswa.data, progres: progres.data, nilai: nilai.data, sertifikat: sertifikat.data });
        } catch (err) {
            toast.error(pesanError(err, 'Gagal memuat data UKK'));
        } finally {
            setLoading(false);
        }
    };

    const isi: DataUkk = data ?? { siswa: [], progres: [], nilai: [], sertifikat: [] };
    const namaKelas = Object.fromEntries(kelasList.map((k) => [k.id, k.nama_kelas]))[kelasId];
    const progresPerSiswa = isi.progres.reduce<Record<string, number>>((acc, p) => ({ ...acc, [p.siswa_id]: (acc[p.siswa_id] ?? 0) + 1 }), {});
    const nilaiSiswa = Object.fromEntries(isi.nilai.map((n) => [n.siswa_id, n]));
    const sertifikatSiswa = Object.fromEntries(isi.sertifikat.map((s) => [s.siswa_id, s]));
    const rekap = (s: SiswaVokasi) => {
        const jumlah = progresPerSiswa[s.id] ?? 0;
        const nilai = nilaiSiswa[s.id];
        const sertifikat = sertifikatSiswa[s.id];
        return { jumlah, nilai, sertifikat, lengkap: jumlah > 0 && Boolean(nilai) && Boolean(sertifikat) };
    };

    const q = cari.trim().toLowerCase();
    const cocok = (...nilai: (string | null)[]) => !q || nilai.some((v) => (v ?? '').toLowerCase().includes(q));
    const siswa = isi.siswa.filter((s) => cocok(s.nama_lengkap, s.nisn));
    const soalTampil = soal.filter((s) => cocok(s.judul_tugas, s.instruksi, s.nama_kelas));
    const pgSiswa = usePagination(siswa);
    const pgSoal = usePagination(soalTampil);

    const bersertifikat = isi.siswa.filter((s) => sertifikatSiswa[s.id]).length;
    const STATISTIK = [
        { label: 'Total Siswa', nilai: isi.siswa.length, warna: 'text-gray-800' },
        { label: 'Sudah Ada Progres', nilai: Object.keys(progresPerSiswa).length, warna: 'text-amber-600' },
        { label: 'Sudah Dinilai', nilai: isi.siswa.filter((s) => nilaiSiswa[s.id]).length, warna: 'text-blue-600' },
        { label: 'Sudah Bersertifikat', nilai: bersertifikat, warna: 'text-green-600' },
        { label: 'Belum Bersertifikat', nilai: isi.siswa.length - bersertifikat, warna: 'text-red-500' },
    ];

    const ekspor = () =>
        unduhExcel(
            siswa.map((s, i) => {
                const r = rekap(s);
                return {
                    No: i + 1,
                    'Nama Siswa': s.nama_lengkap,
                    NISN: s.nisn ?? '-',
                    'Progres UKK': r.jumlah > 0 ? `${r.jumlah} tahap` : 'Belum',
                    'Nilai UKK': r.nilai ? r.nilai.nilai_akhir.toFixed(1) : 'Belum',
                    Sertifikat: r.sertifikat ? 'Sudah' : 'Belum',
                    'Nomor Sertifikat': r.sertifikat?.nomor_sertifikat ?? '-',
                    Status: r.lengkap ? 'Lengkap' : 'Belum lengkap',
                };
            }),
            'Rekap UKK',
            `rekap-ukk-${namaKelas}`.replace(/\s+/g, '-'),
        );

    const kosongRekap = loading ? (
        <BarisMemuat kolom={9} label="Memuat data..." />
    ) : data === null ? (
        <BarisKosong kolom={9} ikon="🏫" pesan="Pilih kelas lalu klik Tampilkan Data" />
    ) : siswa.length === 0 ? (
        <BarisKosong kolom={9} ikon="📈" pesan="Belum ada data siswa pada kelas ini" />
    ) : null;

    return (
        <AppLayout>
            <Head title="Monitoring UKK" />
            <div className="w-full">
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 px-4 md:px-6 py-5 mb-6">
                    <div className="flex flex-wrap justify-between items-start gap-3 mb-4">
                        <div>
                            <h1 className="text-2xl font-bold text-gray-800">MONITORING UKK</h1>
                            <p className="text-sm text-gray-500 mt-0.5">
                                Terintegrasi dengan data Tata Usaha (siswa &amp; kelas) dan bank soal serta sertifikat dari Vokasi
                            </p>
                        </div>
                        <MenuAksi onExport={ekspor} exportDisabled={siswa.length === 0} />
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                        {TABS.map((t) => (
                            <button
                                key={t.key}
                                type="button"
                                onClick={() => setTab(t.key)}
                                className={`px-2 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap ${
                                    tab === t.key ? 'bg-blue-600 text-white shadow-sm' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                                }`}
                            >
                                {t.label}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="space-y-6">
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-4 md:p-5">
                        <div className="flex flex-col sm:flex-row gap-4 sm:items-end">
                            <PilihTahunAjaran nilai={ta.tahunAjaranId} onUbah={ta.setTahunAjaranId} daftar={ta.daftar} className="flex-1" />
                            {tab === 'rekap' && (
                                <>
                                    <label className="block flex-1">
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
                                    <button type="button" onClick={() => void tampilkan()} disabled={loading || !kelasId} className={kelasTombolBiru}>
                                        {loading ? 'Memuat...' : 'Tampilkan Data'}
                                    </button>
                                </>
                            )}
                        </div>
                    </div>

                    {tab === 'rekap' ? (
                        <>
                            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
                                {STATISTIK.map((s) => (
                                    <div key={s.label} className="bg-white rounded-2xl border border-gray-200 shadow-sm p-4 text-center">
                                        <p className={`text-2xl font-bold ${s.warna}`} data-testid={`stat-${s.label}`}>
                                            {s.nilai}
                                        </p>
                                        <p className="text-xs text-gray-400 mt-0.5">{s.label}</p>
                                    </div>
                                ))}
                            </div>

                            <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                                <div className="px-4 md:px-6 py-4 border-b border-gray-100">
                                    <h2 className="font-bold text-gray-800">Rekap Status UKK{data ? ` — ${namaKelas}` : ''}</h2>
                                    <p className="text-xs text-gray-400 mt-0.5">Semua siswa dari Tata Usaha beserta progres, nilai, dan sertifikat UKK-nya</p>
                                </div>
                                <div className="px-4 md:px-6 pt-4">
                                    <KotakCari nilai={cari} onUbah={setCari} placeholder="Cari nama siswa atau NISN..." />
                                </div>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-sm min-w-[1040px]">
                                        <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                            <tr>
                                                {['No', 'Nama Siswa', 'NISN', 'Progres UKK', 'Nilai UKK', 'Sertifikat', 'Nomor Sertifikat', 'Berkas', 'Status Lengkap'].map(
                                                    (k) => (
                                                        <th key={k} className="px-4 py-3 text-left">
                                                            {k}
                                                        </th>
                                                    ),
                                                )}
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-50">
                                            {kosongRekap ??
                                                pgSiswa.items.map((s, i) => {
                                                    const r = rekap(s);
                                                    return (
                                                        <tr key={s.id} className="hover:bg-gray-50/70">
                                                            <td className={`${kelasTd} text-gray-400`}>{pgSiswa.startIndex + i + 1}</td>
                                                            <td className={`${kelasTd} font-semibold text-gray-800`}>{s.nama_lengkap}</td>
                                                            <td className={`${kelasTd} text-xs text-gray-500`}>{s.nisn ?? '—'}</td>
                                                            <td className={kelasTd}>
                                                                <span className={lencana(r.jumlah > 0)}>{r.jumlah > 0 ? `✓ ${r.jumlah} Tahap` : '✗ Belum'}</span>
                                                            </td>
                                                            <td className={kelasTd}>
                                                                <span className={lencana(Boolean(r.nilai))}>
                                                                    {r.nilai ? `✓ ${r.nilai.nilai_akhir.toFixed(1)}` : '✗ Belum'}
                                                                </span>
                                                            </td>
                                                            <td className={kelasTd}>
                                                                <span className={lencana(Boolean(r.sertifikat))}>{r.sertifikat ? '✓ Sudah' : '✗ Belum'}</span>
                                                            </td>
                                                            <td className={`${kelasTd} text-xs text-gray-600`}>{r.sertifikat?.nomor_sertifikat ?? '—'}</td>
                                                            <td className={kelasTd}>
                                                                {r.sertifikat?.ada_file ? (
                                                                    <div className="flex gap-1">
                                                                        <TautanBerkas
                                                                            jenis="sertifikat"
                                                                            id={r.sertifikat.id}
                                                                            nama={r.sertifikat.file_nama ?? r.sertifikat.nomor_sertifikat}
                                                                        />
                                                                    </div>
                                                                ) : (
                                                                    <span className="text-xs text-gray-400">—</span>
                                                                )}
                                                            </td>
                                                            <td className={kelasTd}>
                                                                <span
                                                                    className={`px-3 py-1 rounded-full text-xs font-bold ${r.lengkap ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-500'}`}
                                                                >
                                                                    {r.lengkap ? '✓ Lengkap' : 'Belum Lengkap'}
                                                                </span>
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                        </tbody>
                                    </table>
                                </div>
                                <div className="px-4 md:px-6 py-3">
                                    <Paginasi pagination={pgSiswa} label="siswa" />
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                            <div className="px-4 md:px-6 py-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <h2 className="font-bold text-gray-800">Bank Soal UKK</h2>
                                    <p className="text-xs text-gray-400 mt-0.5">Panduan tugas UKK yang sudah disusun Vokasi untuk setiap kelas</p>
                                </div>
                                <span className="text-xs font-semibold text-gray-400 bg-gray-100 px-3 py-1 rounded-full">{soal.length} SOAL</span>
                            </div>
                            <div className="px-4 md:px-6 pt-4">
                                <KotakCari nilai={cari} onUbah={setCari} placeholder="Cari judul tugas, instruksi, atau kelas..." />
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm min-w-[720px]">
                                    <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                        <tr>
                                            {['Tahun', 'Kelas', 'Judul Tugas', 'Instruksi Singkat', 'Dokumen'].map((k) => (
                                                <th key={k} className="px-4 py-3 text-left">
                                                    {k}
                                                </th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-50">
                                        {loadingSoal ? (
                                            <BarisMemuat kolom={5} label="Memuat data..." />
                                        ) : soalTampil.length === 0 ? (
                                            <BarisKosong kolom={5} ikon="📋" pesan="Belum ada soal UKK yang disusun" />
                                        ) : (
                                            pgSoal.items.map((s) => (
                                                <tr key={s.id} className="hover:bg-gray-50/70">
                                                    <td className={`${kelasTd} whitespace-nowrap`}>{s.tahun_ajaran}</td>
                                                    <td className={`${kelasTd} font-semibold text-gray-800`}>{s.nama_kelas}</td>
                                                    <td className={`${kelasTd} text-blue-600 font-medium`}>{s.judul_tugas}</td>
                                                    <td className={`${kelasTd} max-w-sm truncate text-gray-500`}>{s.instruksi}</td>
                                                    <td className={kelasTd}>
                                                        <div className="flex items-center gap-2">
                                                            {s.ada_file && <TautanBerkas jenis="soal" id={s.id} nama={s.file_nama ?? s.judul_tugas} />}
                                                            {s.lampiran && (
                                                                <a
                                                                    href={s.lampiran}
                                                                    target="_blank"
                                                                    rel="noreferrer"
                                                                    className="px-3 py-1.5 bg-gray-100 text-gray-600 hover:bg-gray-200 rounded-lg text-xs font-semibold"
                                                                >
                                                                    Buka Link
                                                                </a>
                                                            )}
                                                            {!s.ada_file && !s.lampiran && <span className="text-xs text-gray-400">—</span>}
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                            <div className="px-4 md:px-6 py-3">
                                <Paginasi pagination={pgSoal} label="soal" />
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
