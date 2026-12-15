import { useEffect, useMemo, useState } from 'react';
import { Head } from '@inertiajs/react';
import toast from 'react-hot-toast';
import * as XLSX from 'xlsx';

import {
    absensiSiswaApi,
    type BarisRekapAbsen,
    type BarisRiwayatAbsen,
    type JadwalAbsen,
    type PengampuAbsen,
    type SiswaAbsen,
    STATUS_ABSEN,
    type StatusAbsen,
} from '@/features/absensi-siswa/api';
import { inputNilaiApi, pesanError } from '@/features/input-nilai/api';
import { KotakCari, Paginasi, PageLoading } from '@/features/input-nilai/Komponen';
import { hariIni } from '@/features/input-nilai/konstanta';
import MenuAksi from '@/features/input-nilai/MenuAksi';
import type { TahunAjaran } from '@/features/input-nilai/tipe';
import usePagination from '@/hooks/usePagination';
import AppLayout from '@/layouts/AppLayout';

/**
 * Absensi Siswa guru mapel, dipindahkan dari halaman lama `guru-mapel/absensi-siswa`.
 * Tab Absensi (input per jadwal dan tanggal), Riwayat, dan Rekap per kelas/mapel.
 * API: `/guru/absensi-siswa/*` (AbsensiSiswaApiController).
 */

const STATUS_COLOR: Record<StatusAbsen, string> = {
    hadir: 'bg-green-500 text-white',
    izin: 'bg-yellow-400 text-white',
    sakit: 'bg-blue-500 text-white',
    alpa: 'bg-red-500 text-white',
    terlambat: 'bg-orange-400 text-white',
};

const STATUS_BADGE: Record<string, string> = {
    hadir: 'bg-green-100 text-green-700',
    izin: 'bg-yellow-100 text-yellow-700',
    sakit: 'bg-blue-100 text-blue-700',
    alpa: 'bg-red-100 text-red-700',
    terlambat: 'bg-orange-100 text-orange-700',
};

const TABS = [
    { key: 'input', label: 'Absensi' },
    { key: 'riwayat', label: 'Riwayat' },
    { key: 'rekap', label: 'Rekap' },
] as const;
type Tab = (typeof TABS)[number]['key'];

interface Isian {
    status: StatusAbsen | '';
    keterangan: string;
}

const kelasLabel = 'block text-xs font-bold text-gray-500 uppercase tracking-widest mb-1.5';
const kelasKontrol =
    'w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500';
const kelasTombolBiru =
    'px-6 py-2.5 bg-[var(--smk-primary)] hover:bg-[var(--smk-primary-dark)] disabled:opacity-60 text-white font-bold text-sm rounded-xl transition-all';

const formatJadwal = (j: JadwalAbsen): string =>
    `${j.hari} • ${j.waktu_mulai || '-'} - ${j.waktu_berakhir || '-'} • ${j.nama_kelas} • ${j.nama_mapel}`;

const formatPengampu = (p: PengampuAbsen): string => `${p.nama_kelas} • ${p.nama_mapel}`;

const cocok = (q: string, ...teks: (string | null)[]): boolean => !q || teks.some((t) => (t ?? '').toLowerCase().includes(q));

function BarisKosong({ kolom, ikon, pesan }: { kolom: number; ikon: string; pesan: string }) {
    return (
        <tr>
            <td colSpan={kolom} className="py-16 text-center text-gray-400">
                <p className="text-4xl mb-2">{ikon}</p>
                <p>{pesan}</p>
            </td>
        </tr>
    );
}

function BarisMemuat({ kolom, label }: { kolom: number; label: string }) {
    return (
        <tr>
            <td colSpan={kolom} className="px-4 md:px-6 py-4">
                <PageLoading label={label} />
            </td>
        </tr>
    );
}

function unduh(rows: Record<string, string | number>[], sheet: string, nama: string, judul?: string[][]) {
    const ws = judul ? XLSX.utils.aoa_to_sheet(judul) : XLSX.utils.json_to_sheet(rows);
    if (judul) XLSX.utils.sheet_add_json(ws, rows, { origin: `A${judul.length + 1}` });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, sheet);
    XLSX.writeFile(wb, `${nama}-${Date.now()}.xlsx`);
}

export default function AbsensiSiswaIndex() {
    const [tab, setTab] = useState<Tab>('input');

    const [daftarTahunAjaran, setDaftarTahunAjaran] = useState<TahunAjaran[]>([]);
    const [tahunAjaranId, setTahunAjaranId] = useState('');
    const [jadwalList, setJadwalList] = useState<JadwalAbsen[]>([]);
    const [pengampuList, setPengampuList] = useState<PengampuAbsen[]>([]);

    const [jadwalId, setJadwalId] = useState('');
    const [tanggal, setTanggal] = useState(hariIni());
    const [siswaList, setSiswaList] = useState<SiswaAbsen[]>([]);
    const [absensi, setAbsensi] = useState<Record<string, Isian>>({});
    const [loadingSiswa, setLoadingSiswa] = useState(false);
    const [saving, setSaving] = useState(false);

    const [riwayatJadwalId, setRiwayatJadwalId] = useState('');
    const [riwayatTanggal, setRiwayatTanggal] = useState('');
    const [riwayatData, setRiwayatData] = useState<BarisRiwayatAbsen[]>([]);
    const [loadingRiwayat, setLoadingRiwayat] = useState(false);

    const [rekapPengampuId, setRekapPengampuId] = useState('');
    const [rekapMulai, setRekapMulai] = useState('');
    const [rekapAkhir, setRekapAkhir] = useState('');
    const [rekapData, setRekapData] = useState<BarisRekapAbsen[]>([]);
    const [loadingRekap, setLoadingRekap] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');

    const selectedJadwal = jadwalList.find((j) => j.id === jadwalId);

    const stats = useMemo(() => {
        const hasil: Record<StatusAbsen, number> = { hadir: 0, izin: 0, sakit: 0, alpa: 0, terlambat: 0 };
        Object.values(absensi).forEach((item) => {
            if (item.status) hasil[item.status] += 1;
        });
        return hasil;
    }, [absensi]);

    // Daftar tahun ajaran (pilihan awal = tahun aktif).
    useEffect(() => {
        inputNilaiApi
            .getTahunAjaran()
            .then((res) => {
                setDaftarTahunAjaran(res.data);
                setTahunAjaranId(res.data.find((t) => t.is_active)?.id ?? res.data[0]?.id ?? '');
            })
            .catch((err: unknown) => toast.error(pesanError(err, 'Gagal memuat tahun ajaran')));
    }, []);

    // Jadwal dan kelas/mapel milik guru pada tahun ajaran terpilih.
    useEffect(() => {
        if (!tahunAjaranId) return;
        const params = { tahun_ajaran_id: tahunAjaranId };
        Promise.all([absensiSiswaApi.getJadwal(params), absensiSiswaApi.getPengampu(params)])
            .then(([jadwalRes, pengampuRes]) => {
                const jadwalRows = jadwalRes.data;
                const pengampuRows = pengampuRes.data;
                setJadwalList(jadwalRows);
                setPengampuList(pengampuRows);
                const satuJadwal = jadwalRows.length === 1 ? jadwalRows[0]!.id : '';
                setJadwalId(satuJadwal);
                setRiwayatJadwalId(satuJadwal);
                setRekapPengampuId(pengampuRows.length === 1 ? pengampuRows[0]!.id : '');
                setRiwayatData([]);
                setRekapData([]);
            })
            .catch((err: unknown) => toast.error(pesanError(err, 'Gagal memuat data guru-mapel')));
    }, [tahunAjaranId]);

    // Siswa jadwal + absensi yang sudah tercatat di tanggal itu.
    useEffect(() => {
        if (!jadwalId || !tanggal) {
            setSiswaList([]);
            setAbsensi({});
            return;
        }
        let batal = false;
        setLoadingSiswa(true);
        (async () => {
            try {
                const siswaRes = await absensiSiswaApi.getSiswa(jadwalId);
                const absenRes = await absensiSiswaApi.getAbsensi({ jadwal_id: jadwalId, tanggal });
                if (batal) return;
                const peta: Record<string, Isian> = {};
                siswaRes.data.siswa.forEach((s) => {
                    peta[s.id] = { status: '', keterangan: '' };
                });
                absenRes.data.forEach((a) => {
                    if (peta[a.siswa_id]) {
                        peta[a.siswa_id] = { status: a.status as StatusAbsen, keterangan: a.keterangan ?? '' };
                    }
                });
                setSiswaList(siswaRes.data.siswa);
                setAbsensi(peta);
            } catch (err) {
                if (batal) return;
                toast.error(pesanError(err, 'Gagal memuat data siswa'));
                setSiswaList([]);
                setAbsensi({});
            } finally {
                if (!batal) setLoadingSiswa(false);
            }
        })();
        return () => {
            batal = true;
        };
    }, [jadwalId, tanggal]);

    const ubahIsian = (siswaId: string, ubah: Partial<Isian>) =>
        setAbsensi((prev) => ({ ...prev, [siswaId]: { ...prev[siswaId]!, ...ubah } }));

    const tandaiSemua = (status: StatusAbsen) => {
        const next: Record<string, Isian> = {};
        siswaList.forEach((s) => {
            next[s.id] = { status, keterangan: absensi[s.id]!.keterangan };
        });
        setAbsensi(next);
    };

    // Tombol Simpan hanya tampil bila jadwal, tanggal, dan siswa sudah ada.
    const handleSimpan = async () => {
        const belumDiisi = siswaList.filter((s) => !absensi[s.id]?.status).length;
        if (belumDiisi > 0) {
            toast.error(`Masih ada ${belumDiisi} siswa yang belum diisi status absensinya`);
            return;
        }

        setSaving(true);
        try {
            await absensiSiswaApi.simpan({
                jadwal_id: jadwalId,
                tanggal,
                data_absensi: siswaList.map((s) => ({
                    siswa_id: s.id,
                    status: absensi[s.id]!.status as StatusAbsen,
                    keterangan: absensi[s.id]!.keterangan,
                })),
            });
            toast.success('Absensi berhasil disimpan');
        } catch (err) {
            toast.error(pesanError(err, 'Gagal menyimpan absensi'));
        } finally {
            setSaving(false);
        }
    };

    const handleLoadRiwayat = async () => {
        if (!riwayatJadwalId) {
            toast.error('Pilih jadwal mapel terlebih dahulu');
            return;
        }
        setLoadingRiwayat(true);
        try {
            const res = await absensiSiswaApi.getAbsensi({ jadwal_id: riwayatJadwalId, tanggal: riwayatTanggal || undefined });
            setRiwayatData(res.data);
        } catch (err) {
            toast.error(pesanError(err, 'Gagal memuat riwayat absensi'));
            setRiwayatData([]);
        } finally {
            setLoadingRiwayat(false);
        }
    };

    const handleLoadRekap = async () => {
        if (!rekapPengampuId) {
            toast.error('Pilih kelas/mapel terlebih dahulu');
            return;
        }
        setLoadingRekap(true);
        try {
            const res = await absensiSiswaApi.getRekap({
                pengampu_id: rekapPengampuId,
                tanggal_mulai: rekapMulai || undefined,
                tanggal_akhir: rekapAkhir || undefined,
            });
            setRekapData(res.data.siswa);
        } catch (err) {
            toast.error(pesanError(err, 'Gagal memuat rekap absensi'));
            setRekapData([]);
        } finally {
            setLoadingRekap(false);
        }
    };

    const q = searchQuery.trim().toLowerCase();
    const filteredSiswa = siswaList.filter((s) => cocok(q, s.nama_lengkap, s.nisn));
    const filteredRiwayat = riwayatData.filter((r) =>
        cocok(q, r.nama_lengkap, r.tanggal, r.status, r.nama_kelas, r.nama_mapel, r.keterangan),
    );
    const filteredRekap = rekapData.filter((s) => cocok(q, s.nama_lengkap, s.nisn));

    const pgSiswa = usePagination(filteredSiswa);
    const pgRiwayat = usePagination(filteredRiwayat);
    const pgRekap = usePagination(filteredRekap);

    // Menu Export nonaktif bila tab yang terbuka tidak punya data (exportDisabled).
    const handleExportExcel = () => {
        if (tab === 'input') {
            const rows = filteredSiswa.map((s, i) => ({
                No: i + 1,
                'Nama Siswa': s.nama_lengkap,
                NISN: s.nisn ?? '-',
                Status: absensi[s.id]!.status || '-',
                Keterangan: absensi[s.id]!.keterangan || '-',
                Tanggal: tanggal,
            }));
            unduh(rows, 'Absensi Siswa', 'absensi-siswa');
            toast.success('Absensi berhasil diexport ke Excel');
            return;
        }

        if (tab === 'riwayat') {
            const rows = filteredRiwayat.map((r, i) => ({
                No: i + 1,
                Tanggal: r.tanggal,
                'Nama Siswa': r.nama_lengkap,
                Kelas: r.nama_kelas,
                Mapel: r.nama_mapel,
                Status: r.status,
                Keterangan: r.keterangan || '-',
            }));
            unduh(rows, 'Riwayat Absensi', 'riwayat-absensi-siswa');
            toast.success('Riwayat berhasil diexport ke Excel');
            return;
        }

        const terpilih = pengampuList.find((p) => p.id === rekapPengampuId);
        const rows = filteredRekap.map((s, i) => ({
            No: i + 1,
            'Nama Siswa': s.nama_lengkap,
            NISN: s.nisn ?? '-',
            Hadir: s.hadir,
            Izin: s.izin,
            Sakit: s.sakit,
            Alpa: s.alpa,
            Terlambat: s.terlambat,
            Total: s.total,
            'Persentase Hadir': `${s.persen_hadir}%`,
        }));
        unduh(rows, 'Rekap Absensi', 'rekap-absensi-guru-mapel', [
            ['Rekap Absensi Siswa Guru Mapel'],
            [`Kelas/Mapel: ${terpilih ? formatPengampu(terpilih) : '-'}`],
            [`Periode: ${rekapMulai || '-'} s/d ${rekapAkhir || '-'}`],
            [],
        ]);
        toast.success('Rekap berhasil diexport ke Excel');
    };

    const scrollToForm = () => {
        const el = document.getElementById('form-aksi');
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };

    const exportDisabled =
        tab === 'input' ? filteredSiswa.length === 0 : tab === 'riwayat' ? filteredRiwayat.length === 0 : filteredRekap.length === 0;

    const opsiJadwal = jadwalList.map((j) => (
        <option key={j.id} value={j.id}>
            {formatJadwal(j)}
        </option>
    ));

    return (
        <AppLayout>
            <Head title="Absensi Siswa" />
            <div className="w-full">
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 px-4 md:px-6 py-5 mb-6">
                    <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                        <div className="flex items-center gap-3">
                            <div className="w-1 h-7 bg-[var(--smk-primary)] rounded-full" />
                            <div>
                                <h1 className="text-xl font-bold text-gray-800">Absensi Siswa</h1>
                                <p className="text-sm text-gray-500">
                                    Absensi siswa berdasarkan jadwal mapel yang di-assign kepada guru-mapel.
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-end gap-3">
                            <label className="block min-w-44">
                                <span className={kelasLabel}>Tahun Ajaran</span>
                                <select
                                    value={tahunAjaranId}
                                    onChange={(e) => setTahunAjaranId(e.target.value)}
                                    disabled={daftarTahunAjaran.length === 0}
                                    aria-label="Tahun Ajaran"
                                    className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
                                >
                                    {daftarTahunAjaran.map((t) => (
                                        <option key={t.id} value={t.id}>
                                            {t.label}
                                            {t.is_active ? ' (aktif)' : ''}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <MenuAksi
                                tambahLabel="Input Absensi"
                                onTambah={() => {
                                    setTab('input');
                                    setTimeout(scrollToForm, 50);
                                }}
                                onExport={handleExportExcel}
                                exportDisabled={exportDisabled}
                                onImportUnavailable={() =>
                                    toast.error('Import Excel tidak tersedia. Absensi siswa diisi secara interaktif per jadwal.')
                                }
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap">
                        {TABS.map((item) => (
                            <button
                                key={item.key}
                                type="button"
                                onClick={() => setTab(item.key)}
                                className={`flex items-center justify-center gap-1.5 px-2 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                                    tab === item.key
                                        ? 'bg-[var(--smk-primary)] text-white shadow-sm'
                                        : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                                }`}
                            >
                                {item.label}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="space-y-6">
                    {tab === 'input' && (
                        <>
                            <div id="form-aksi" className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 md:p-5">
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                                    <label className="block md:col-span-2">
                                        <span className={kelasLabel}>Jadwal Mapel</span>
                                        <select
                                            value={jadwalId}
                                            onChange={(e) => setJadwalId(e.target.value)}
                                            aria-label="Jadwal Mapel"
                                            className={kelasKontrol}
                                        >
                                            <option value="">-- Pilih Jadwal Mapel --</option>
                                            {opsiJadwal}
                                        </select>
                                    </label>
                                    <label className="block">
                                        <span className={kelasLabel}>Tanggal</span>
                                        <input
                                            type="date"
                                            value={tanggal}
                                            onChange={(e) => setTanggal(e.target.value)}
                                            aria-label="Tanggal"
                                            className={kelasKontrol}
                                        />
                                    </label>
                                </div>
                            </div>

                            {selectedJadwal && (
                                <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4 text-sm text-blue-700">
                                    <b>Jadwal dipilih:</b> {formatJadwal(selectedJadwal)}
                                </div>
                            )}

                            {!loadingSiswa && siswaList.length > 0 && (
                                <div className="flex flex-nowrap gap-3 overflow-x-auto pb-1 md:grid md:grid-cols-6 md:overflow-x-visible md:pb-0 [&>*]:min-w-[110px] [&>*]:flex-[1_0_110px]">
                                    <div className="rounded-xl p-3 text-center bg-white border border-gray-200 text-gray-800">
                                        <p className="text-xs font-semibold opacity-70 mb-1">Total</p>
                                        <p className="text-2xl font-bold">{siswaList.length}</p>
                                    </div>
                                    {STATUS_ABSEN.map((status) => (
                                        <div key={status} className="rounded-xl p-3 text-center bg-white border border-gray-200 text-gray-800">
                                            <p className="text-xs font-semibold opacity-70 mb-1 capitalize">{status}</p>
                                            <p className="text-2xl font-bold" data-testid={`jumlah-${status}`}>
                                                {stats[status]}
                                            </p>
                                        </div>
                                    ))}
                                </div>
                            )}

                            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 px-4 md:px-6 py-4 border-b border-gray-100">
                                    <div>
                                        <h2 className="font-bold text-gray-800">Daftar Siswa</h2>
                                        <p className="text-xs text-gray-400">{tanggal}</p>
                                    </div>
                                    <div className="flex gap-2 flex-wrap">
                                        <button
                                            type="button"
                                            onClick={() => tandaiSemua('hadir')}
                                            className={`px-3 py-1.5 rounded-lg text-xs font-bold ${STATUS_COLOR.hadir} opacity-80 hover:opacity-100 transition-opacity`}
                                        >
                                            Semua hadir
                                        </button>
                                    </div>
                                </div>

                                <div className="px-4 md:px-6 pt-4">
                                    <KotakCari nilai={searchQuery} onUbah={setSearchQuery} />
                                </div>

                                <div className="overflow-x-auto">
                                    <table className="w-full text-sm">
                                        <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                            <tr>
                                                <th className="px-5 py-3 text-left">No</th>
                                                <th className="px-5 py-3 text-left">Nama Siswa</th>
                                                <th className="px-5 py-3 text-left">NISN</th>
                                                <th className="px-5 py-3 text-center">Status</th>
                                                <th className="px-5 py-3 text-left">Keterangan</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-50">
                                            {loadingSiswa ? (
                                                <BarisMemuat kolom={5} label="Memuat siswa..." />
                                            ) : !jadwalId ? (
                                                <BarisKosong kolom={5} ikon="📅" pesan="Pilih jadwal mapel terlebih dahulu." />
                                            ) : filteredSiswa.length === 0 ? (
                                                <BarisKosong
                                                    kolom={5}
                                                    ikon="👤"
                                                    pesan={searchQuery ? 'Tidak ada siswa yang cocok' : 'Tidak ada siswa pada kelas jadwal ini.'}
                                                />
                                            ) : (
                                                pgSiswa.items.map((siswa, index) => (
                                                    <tr key={siswa.id} className="hover:bg-gray-50/70">
                                                        <td className="px-5 py-3 text-gray-400">{pgSiswa.startIndex + index + 1}</td>
                                                        <td className="px-5 py-3 font-semibold text-gray-800">{siswa.nama_lengkap}</td>
                                                        <td className="px-5 py-3 text-gray-500 text-xs">{siswa.nisn ?? '-'}</td>
                                                        <td className="px-5 py-3">
                                                            <div
                                                                className="flex flex-nowrap justify-start gap-1.5 overflow-x-auto"
                                                                role="group"
                                                                aria-label={`Status ${siswa.nama_lengkap}`}
                                                            >
                                                                {STATUS_ABSEN.map((status) => {
                                                                    const aktif = absensi[siswa.id]?.status === status;
                                                                    return (
                                                                        <button
                                                                            key={status}
                                                                            type="button"
                                                                            aria-pressed={aktif}
                                                                            onClick={() => ubahIsian(siswa.id, { status })}
                                                                            className={`shrink-0 whitespace-nowrap px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                                                                                aktif
                                                                                    ? `${STATUS_COLOR[status]} ring-2 ring-offset-1 ring-current shadow`
                                                                                    : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                                                                            }`}
                                                                        >
                                                                            {status}
                                                                        </button>
                                                                    );
                                                                })}
                                                            </div>
                                                        </td>
                                                        <td className="px-5 py-3">
                                                            <input
                                                                type="text"
                                                                value={absensi[siswa.id]!.keterangan}
                                                                onChange={(e) => ubahIsian(siswa.id, { keterangan: e.target.value })}
                                                                placeholder="Opsional"
                                                                aria-label={`Keterangan ${siswa.nama_lengkap}`}
                                                                className="w-full min-w-[180px] border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                            />
                                                        </td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                                <div className="px-4 md:px-6 py-3">
                                    <Paginasi pagination={pgSiswa} label="siswa" />
                                </div>

                                {siswaList.length > 0 && (
                                    <div className="px-4 md:px-6 py-4 border-t border-gray-100 flex justify-end">
                                        <button
                                            type="button"
                                            onClick={handleSimpan}
                                            disabled={saving}
                                            className="px-10 py-2.5 bg-[var(--smk-primary)] hover:bg-[var(--smk-primary-dark)] disabled:opacity-60 text-white font-bold text-sm rounded-xl shadow transition-all"
                                        >
                                            {saving ? 'Menyimpan...' : 'Simpan Absensi'}
                                        </button>
                                    </div>
                                )}
                            </div>
                        </>
                    )}

                    {tab === 'riwayat' && (
                        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                            <div className="px-4 md:px-6 py-4 border-b border-gray-100">
                                <h2 className="font-bold text-gray-800 mb-3">Riwayat Absensi</h2>
                                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                                    <label className="block md:col-span-2">
                                        <span className={kelasLabel}>Jadwal Mapel</span>
                                        <select
                                            value={riwayatJadwalId}
                                            onChange={(e) => setRiwayatJadwalId(e.target.value)}
                                            aria-label="Jadwal riwayat"
                                            className={kelasKontrol}
                                        >
                                            <option value="">-- Pilih Jadwal --</option>
                                            {opsiJadwal}
                                        </select>
                                    </label>
                                    <label className="block">
                                        <span className={kelasLabel}>Tanggal</span>
                                        <input
                                            type="date"
                                            value={riwayatTanggal}
                                            onChange={(e) => setRiwayatTanggal(e.target.value)}
                                            aria-label="Tanggal riwayat"
                                            className={kelasKontrol}
                                        />
                                    </label>
                                    <button type="button" onClick={handleLoadRiwayat} disabled={loadingRiwayat} className={kelasTombolBiru}>
                                        {loadingRiwayat ? 'Memuat...' : 'Tampilkan'}
                                    </button>
                                </div>
                            </div>

                            <div className="px-4 md:px-6 pt-4">
                                <KotakCari
                                    nilai={searchQuery}
                                    onUbah={setSearchQuery}
                                    placeholder="Cari nama, tanggal, status, kelas, atau mapel..."
                                />
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                        <tr>
                                            <th className="px-5 py-3 text-left">No</th>
                                            <th className="px-5 py-3 text-left">Tanggal</th>
                                            <th className="px-5 py-3 text-left">Nama Siswa</th>
                                            <th className="px-5 py-3 text-left">Kelas</th>
                                            <th className="px-5 py-3 text-left">Mapel</th>
                                            <th className="px-5 py-3 text-center">Status</th>
                                            <th className="px-5 py-3 text-left">Keterangan</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-50">
                                        {loadingRiwayat ? (
                                            <BarisMemuat kolom={7} label="Memuat data..." />
                                        ) : filteredRiwayat.length === 0 ? (
                                            <BarisKosong
                                                kolom={7}
                                                ikon="📋"
                                                pesan={searchQuery ? 'Tidak ada riwayat yang cocok' : 'Pilih filter dan klik Tampilkan.'}
                                            />
                                        ) : (
                                            pgRiwayat.items.map((item, index) => (
                                                <tr key={item.id} className="hover:bg-gray-50/70">
                                                    <td className="px-5 py-3 text-gray-400">{pgRiwayat.startIndex + index + 1}</td>
                                                    <td className="px-5 py-3 text-gray-600">{item.tanggal}</td>
                                                    <td className="px-5 py-3 font-semibold text-gray-800">{item.nama_lengkap}</td>
                                                    <td className="px-5 py-3 text-gray-500 text-xs">{item.nama_kelas}</td>
                                                    <td className="px-5 py-3 text-gray-500 text-xs">{item.nama_mapel}</td>
                                                    <td className="px-5 py-3 text-center">
                                                        <span
                                                            className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                                                                STATUS_BADGE[item.status] ?? 'bg-gray-100 text-gray-600'
                                                            }`}
                                                        >
                                                            {item.status}
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-3 text-gray-500 text-xs">{item.keterangan || '-'}</td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                            <div className="px-4 md:px-6 py-3">
                                <Paginasi pagination={pgRiwayat} label="baris riwayat" />
                            </div>
                        </div>
                    )}

                    {tab === 'rekap' && (
                        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                            <div className="px-4 md:px-6 py-4 border-b border-gray-100">
                                <h2 className="font-bold text-gray-800 mb-3">Rekap Absensi Per Kelas/Mapel</h2>
                                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                                    <label className="block">
                                        <span className={kelasLabel}>Kelas / Mapel</span>
                                        <select
                                            value={rekapPengampuId}
                                            onChange={(e) => setRekapPengampuId(e.target.value)}
                                            aria-label="Kelas / Mapel"
                                            className={kelasKontrol}
                                        >
                                            <option value="">-- Pilih Kelas / Mapel --</option>
                                            {pengampuList.map((p) => (
                                                <option key={p.id} value={p.id}>
                                                    {formatPengampu(p)}
                                                </option>
                                            ))}
                                        </select>
                                    </label>
                                    <label className="block">
                                        <span className={kelasLabel}>Tanggal Mulai</span>
                                        <input
                                            type="date"
                                            value={rekapMulai}
                                            onChange={(e) => setRekapMulai(e.target.value)}
                                            aria-label="Tanggal Mulai"
                                            className={kelasKontrol}
                                        />
                                    </label>
                                    <label className="block">
                                        <span className={kelasLabel}>Tanggal Akhir</span>
                                        <input
                                            type="date"
                                            value={rekapAkhir}
                                            onChange={(e) => setRekapAkhir(e.target.value)}
                                            aria-label="Tanggal Akhir"
                                            className={kelasKontrol}
                                        />
                                    </label>
                                    <div className="flex gap-2">
                                        <button type="button" onClick={handleLoadRekap} disabled={loadingRekap} className={kelasTombolBiru}>
                                            {loadingRekap ? 'Memuat...' : 'Tampilkan'}
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <div className="px-4 md:px-6 pt-4">
                                <KotakCari nilai={searchQuery} onUbah={setSearchQuery} />
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                        <tr>
                                            <th className="px-5 py-3 text-left">No</th>
                                            <th className="px-5 py-3 text-left">Nama Siswa</th>
                                            <th className="px-5 py-3 text-center">Hadir</th>
                                            <th className="px-5 py-3 text-center">Izin</th>
                                            <th className="px-5 py-3 text-center">Sakit</th>
                                            <th className="px-5 py-3 text-center">Alpa</th>
                                            <th className="px-5 py-3 text-center">Terlambat</th>
                                            <th className="px-5 py-3 text-center">Total</th>
                                            <th className="px-5 py-3 text-center">% Hadir</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-50">
                                        {loadingRekap ? (
                                            <BarisMemuat kolom={9} label="Memuat data..." />
                                        ) : filteredRekap.length === 0 ? (
                                            <BarisKosong
                                                kolom={9}
                                                ikon="📊"
                                                pesan={searchQuery ? 'Tidak ada data yang cocok' : 'Pilih kelas/mapel dan klik Tampilkan.'}
                                            />
                                        ) : (
                                            pgRekap.items.map((s, index) => (
                                                <tr key={s.id} className="hover:bg-gray-50/70">
                                                    <td className="px-5 py-3 text-gray-400">{pgRekap.startIndex + index + 1}</td>
                                                    <td className="px-5 py-3 font-semibold text-gray-800">{s.nama_lengkap}</td>
                                                    <td className="px-5 py-3 text-center text-green-600 font-bold">{s.hadir}</td>
                                                    <td className="px-5 py-3 text-center text-yellow-600 font-bold">{s.izin}</td>
                                                    <td className="px-5 py-3 text-center text-blue-600 font-bold">{s.sakit}</td>
                                                    <td className="px-5 py-3 text-center text-red-600 font-bold">{s.alpa}</td>
                                                    <td className="px-5 py-3 text-center text-orange-500 font-bold">{s.terlambat}</td>
                                                    <td className="px-5 py-3 text-center text-gray-600 font-bold">{s.total}</td>
                                                    <td className="px-5 py-3 text-center">
                                                        <span
                                                            className={`text-xs font-bold px-2 py-1 rounded-full ${
                                                                s.persen_hadir >= 75 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                                                            }`}
                                                        >
                                                            {s.persen_hadir}%
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                            <div className="px-4 md:px-6 py-3">
                                <Paginasi pagination={pgRekap} label="siswa" />
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
