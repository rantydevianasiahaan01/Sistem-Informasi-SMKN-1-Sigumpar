import { useEffect, useMemo, useState } from 'react';
import { Head } from '@inertiajs/react';
import toast from 'react-hot-toast';

import {
    BADGE_STATUS,
    BarisKosong,
    BarisMemuat,
    type BarisRekap,
    barisExcelRekap,
    type IsianAbsensi,
    kelasKontrol,
    kelasLabel,
    kelasTombolBiru,
    RingkasanStatus,
    TabelIsianAbsensi,
    TabelRekapAbsensi,
    unduhExcel,
} from '@/features/bersama/Absensi';
import { hariIniLokal } from '@/features/bersama/importExcel';
import PilihTahunAjaran from '@/features/bersama/PilihTahunAjaran';
import useTahunAjaran from '@/features/bersama/useTahunAjaran';
import { pesanError } from '@/features/input-nilai/api';
import { KotakCari, Paginasi } from '@/features/input-nilai/Komponen';
import MenuAksi from '@/features/input-nilai/MenuAksi';
import { type BarisPresensi, type KelasWali, type MapelKelas, type SiswaWali, STATUS_PRESENSI, waliApi } from '@/features/wali/api';
import usePagination from '@/hooks/usePagination';
import AppLayout from '@/layouts/AppLayout';

/**
 * Presensi Kelas wali kelas, dipindahkan dari halaman lama `wali-kelas/PresensiKelasPage`.
 * Tab Presensi harian, Riwayat per tanggal, Rekap kehadiran, dan Rekap per mapel (absensi guru mapel).
 * API: `/wali/api/*` (WaliApiController).
 */

const TABS = [
    { key: 'input', label: 'Presensi' },
    { key: 'riwayat', label: 'Riwayat' },
    { key: 'rekap', label: 'Rekap' },
    { key: 'rekap-mapel', label: 'Rekap Mapel' },
] as const;
type Tab = (typeof TABS)[number]['key'];

const cocok = (q: string, ...teks: (string | null)[]) => !q || teks.some((t) => (t ?? '').toLowerCase().includes(q));
const tanggalId = (t: string) => new Date(`${t}T00:00:00`).toLocaleDateString('id-ID');

export default function WaliAbsensiSiswaIndex() {
    const [tab, setTab] = useState<Tab>('input');
    const ta = useTahunAjaran();

    const [kelasList, setKelasList] = useState<KelasWali[]>([]);
    const [kelasId, setKelasId] = useState('');
    const [tanggal, setTanggal] = useState(hariIniLokal());
    const [siswaList, setSiswaList] = useState<SiswaWali[]>([]);
    const [isian, setIsian] = useState<Record<string, IsianAbsensi>>({});
    const [loadingSiswa, setLoadingSiswa] = useState(false);
    const [saving, setSaving] = useState(false);

    const [riwayatKelasId, setRiwayatKelasId] = useState('');
    const [riwayatTanggal, setRiwayatTanggal] = useState(hariIniLokal());
    const [riwayat, setRiwayat] = useState<BarisPresensi[]>([]);
    const [loadingRiwayat, setLoadingRiwayat] = useState(false);
    const [riwayatCari, setRiwayatCari] = useState('');

    const [rekapKelasId, setRekapKelasId] = useState('');
    const [rekapMulai, setRekapMulai] = useState('');
    const [rekapAkhir, setRekapAkhir] = useState('');
    const [rekap, setRekap] = useState<BarisRekap[]>([]);
    const [loadingRekap, setLoadingRekap] = useState(false);
    const [rekapCari, setRekapCari] = useState('');

    const [rmKelasId, setRmKelasId] = useState('');
    const [rmMapelId, setRmMapelId] = useState('');
    const [rmMapel, setRmMapel] = useState<MapelKelas[]>([]);
    const [rmMulai, setRmMulai] = useState('');
    const [rmAkhir, setRmAkhir] = useState('');
    const [rmCari, setRmCari] = useState('');
    const [rmData, setRmData] = useState<BarisRekap[] | null>(null);
    const [rmLoading, setRmLoading] = useState(false);

    const namaKelas = (id: string) => kelasList.find((k) => k.id === id)?.nama_kelas ?? '-';

    // Kelas wali pada tahun ajaran terpilih
    useEffect(() => {
        if (!ta.siap) return;
        waliApi
            .getKelas(ta.tahunAjaranId ? { tahun_ajaran_id: ta.tahunAjaranId } : {})
            .then((res) => {
                setKelasList(res.data);
                const satu = res.data.length === 1 ? res.data[0]!.id : '';
                setKelasId(satu);
                setRiwayatKelasId(satu);
                setRekapKelasId(satu);
                setRmKelasId(satu);
            })
            .catch((err: unknown) => toast.error(pesanError(err, 'Gagal memuat kelas')));
    }, [ta.siap, ta.tahunAjaranId]);

    // Siswa + presensi yang sudah tercatat
    useEffect(() => {
        if (!kelasId || !tanggal) {
            setSiswaList([]);
            setIsian({});
            return;
        }
        let batal = false;
        setLoadingSiswa(true);
        Promise.all([waliApi.getSiswa(kelasId), waliApi.getPresensi({ kelas_id: kelasId, tanggal })])
            .then(([siswaRes, presensiRes]) => {
                if (batal) return;
                const peta: Record<string, IsianAbsensi> = {};
                siswaRes.data.forEach((s) => {
                    peta[s.id] = { status: '', keterangan: '' };
                });
                presensiRes.data.forEach((p) => {
                    if (peta[p.siswa_id]) peta[p.siswa_id] = { status: p.status, keterangan: p.keterangan ?? '' };
                });
                setSiswaList(siswaRes.data);
                setIsian(peta);
            })
            .catch((err: unknown) => {
                if (batal) return;
                toast.error(pesanError(err, 'Gagal memuat data presensi'));
                setSiswaList([]);
                setIsian({});
            })
            .finally(() => {
                if (!batal) setLoadingSiswa(false);
            });
        return () => {
            batal = true;
        };
    }, [kelasId, tanggal]);

    // Mapel kelas untuk Rekap Mapel
    useEffect(() => {
        setRmMapelId('');
        setRmData(null);
        if (!rmKelasId) {
            setRmMapel([]);
            return;
        }
        waliApi
            .getMapelKelas(rmKelasId)
            .then((res) => setRmMapel(res.data))
            .catch((err: unknown) => toast.error(pesanError(err, 'Gagal memuat data kelas')));
    }, [rmKelasId]);

    const stats = useMemo(() => {
        const hasil: Record<string, number> = { hadir: 0, izin: 0, sakit: 0, alpa: 0, terlambat: 0 };
        Object.values(isian).forEach((i) => {
            if (i.status) hasil[i.status]! += 1;
        });
        return hasil;
    }, [isian]);

    const ubahIsian = (siswaId: string, ubah: Partial<IsianAbsensi>) =>
        setIsian((prev) => ({ ...prev, [siswaId]: { ...prev[siswaId]!, ...ubah } }));

    const handleSimpan = async () => {
        const belum = siswaList.filter((s) => !isian[s.id]!.status).length;
        if (belum > 0) {
            toast.error(`Masih ada ${belum} siswa yang belum diisi status presensinya`);
            return;
        }
        setSaving(true);
        try {
            await waliApi.simpanPresensi({
                kelas_id: kelasId,
                tanggal,
                data_absensi: siswaList.map((s) => ({ siswa_id: s.id, status: isian[s.id]!.status, keterangan: isian[s.id]!.keterangan })),
            });
            toast.success('Presensi kelas berhasil disimpan');
        } catch (err) {
            toast.error(pesanError(err, 'Gagal menyimpan presensi'));
        } finally {
            setSaving(false);
        }
    };

    const handleLoadRiwayat = async () => {
        if (!riwayatKelasId) {
            toast.error('Pilih kelas terlebih dahulu');
            return;
        }
        if (!riwayatTanggal) {
            toast.error('Pilih tanggal riwayat terlebih dahulu');
            return;
        }
        setLoadingRiwayat(true);
        try {
            const res = await waliApi.getPresensi({ kelas_id: riwayatKelasId, tanggal: riwayatTanggal });
            setRiwayat(res.data);
            if (res.data.length === 0) toast('Belum ada data presensi pada tanggal tersebut');
        } catch (err) {
            toast.error(pesanError(err, 'Gagal memuat riwayat'));
            setRiwayat([]);
        } finally {
            setLoadingRiwayat(false);
        }
    };

    const handleLoadRekap = async () => {
        if (!rekapKelasId) {
            toast.error('Pilih kelas terlebih dahulu');
            return;
        }
        setLoadingRekap(true);
        try {
            const res = await waliApi.getRekapPresensi({
                kelas_id: rekapKelasId,
                tanggal_mulai: rekapMulai || undefined,
                tanggal_akhir: rekapAkhir || undefined,
            });
            setRekap(res.data);
        } catch (err) {
            toast.error(pesanError(err, 'Gagal memuat rekap'));
            setRekap([]);
        } finally {
            setLoadingRekap(false);
        }
    };

    const handleLoadRm = async () => {
        setRmLoading(true);
        try {
            const res = await waliApi.getRekapMapel({
                kelas_id: rmKelasId,
                pengampu_id: rmMapelId || undefined,
                tanggal_mulai: rmMulai || undefined,
                tanggal_akhir: rmAkhir || undefined,
            });
            setRmData(res.data);
        } catch (err) {
            toast.error(pesanError(err, 'Gagal memuat rekap absensi'));
            setRmData([]);
        } finally {
            setRmLoading(false);
        }
    };

    const qRiwayat = riwayatCari.trim().toLowerCase();
    const filteredRiwayat = riwayat.filter((r) => cocok(qRiwayat, r.nama_lengkap, r.status, r.keterangan));
    const qRekap = rekapCari.trim().toLowerCase();
    const filteredRekap = rekap.filter((r) => cocok(qRekap, r.nama_lengkap));
    const qRm = rmCari.trim().toLowerCase();
    const filteredRm = (rmData ?? []).filter((r) => cocok(qRm, r.nama_lengkap, r.nisn));
    const rmSummary = useMemo(() => {
        const t: Record<string, number> = { total: 0, hadir: 0, izin: 0, sakit: 0, alpa: 0, terlambat: 0 };
        filteredRm.forEach((r) => {
            Object.keys(t).forEach((k) => {
                t[k]! += Number(r[k]);
            });
        });
        return t;
    }, [filteredRm]);

    const pgSiswa = usePagination(siswaList);
    const pgRiwayat = usePagination(filteredRiwayat);
    const pgRekap = usePagination(filteredRekap);
    const pgRm = usePagination(filteredRm);

    const handleExportExcel = () => {
        if (tab === 'riwayat') {
            unduhExcel(
                filteredRiwayat.map((r, i) => ({
                    No: i + 1,
                    Tanggal: tanggalId(r.tanggal),
                    'Nama Siswa': r.nama_lengkap,
                    Status: r.status,
                    Keterangan: r.keterangan || '-',
                })),
                'Riwayat Presensi',
                'riwayat-presensi-kelas',
            );
        } else if (tab === 'rekap') {
            unduhExcel(barisExcelRekap(filteredRekap, STATUS_PRESENSI), 'Rekap Presensi', 'rekap-presensi-kelas');
        } else if (tab === 'rekap-mapel') {
            unduhExcel(barisExcelRekap(filteredRm, STATUS_PRESENSI, true), 'Rekap Mapel', 'rekap-absensi-mapel');
        } else {
            unduhExcel(
                siswaList.map((s, i) => ({
                    No: i + 1,
                    'Nama Siswa': s.nama_lengkap,
                    NISN: s.nisn ?? '-',
                    Status: isian[s.id]!.status || '-',
                    Keterangan: isian[s.id]!.keterangan || '-',
                })),
                'Presensi',
                'presensi-kelas',
            );
        }
    };

    const exportDisabled = { input: siswaList, riwayat: filteredRiwayat, rekap: filteredRekap, 'rekap-mapel': filteredRm }[tab].length === 0;

    const opsiKelas = kelasList.map((k) => (
        <option key={k.id} value={k.id}>
            {k.nama_kelas}
        </option>
    ));
    const pilihKelas = (nilai: string, onUbah: (v: string) => void, label: string) => (
        <label className="block">
            <span className={kelasLabel}>Kelas</span>
            <select value={nilai} onChange={(e) => onUbah(e.target.value)} aria-label={label} className={kelasKontrol}>
                <option value="">-- Pilih Kelas --</option>
                {opsiKelas}
            </select>
        </label>
    );
    const inputTanggal = (nilai: string, onUbah: (v: string) => void, label: string, teks = 'Tanggal') => (
        <label className="block">
            <span className={kelasLabel}>{teks}</span>
            <input type="date" value={nilai} onChange={(e) => onUbah(e.target.value)} aria-label={label} className={kelasKontrol} />
        </label>
    );

    return (
        <AppLayout>
            <Head title="Presensi Kelas" />
            <div className="w-full">
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 px-4 md:px-6 py-5 mb-6">
                    <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                        <div className="flex items-center gap-3">
                            <div className="w-1 h-7 bg-[var(--smk-primary)] rounded-full" />
                            <div>
                                <h1 className="text-xl font-bold text-gray-800">Presensi Kelas</h1>
                                <p className="text-sm text-gray-500">Presensi harian siswa oleh wali-kelas.</p>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-end gap-2">
                            <PilihTahunAjaran nilai={ta.tahunAjaranId} onUbah={ta.setTahunAjaranId} daftar={ta.daftar} />
                            <MenuAksi
                                tambahLabel="Tambah Data"
                                onTambah={() => {
                                    setTab('input');
                                    setTimeout(() => document.getElementById('form-aksi')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
                                }}
                                onExport={handleExportExcel}
                                exportDisabled={exportDisabled}
                                onImportUnavailable={() =>
                                    toast('Import Excel belum tersedia untuk presensi kompleks. Gunakan form input per tanggal.', { icon: 'ℹ️' })
                                }
                            />
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                        {TABS.map((item) => (
                            <button
                                key={item.key}
                                type="button"
                                onClick={() => setTab(item.key)}
                                className={`flex items-center justify-center gap-1.5 px-2 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                                    tab === item.key ? 'bg-[var(--smk-primary)] text-white shadow-sm' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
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
                                    {pilihKelas(kelasId, setKelasId, 'Kelas presensi')}
                                    {inputTanggal(tanggal, setTanggal, 'Tanggal presensi')}
                                    <div className="text-sm text-gray-500">
                                        Status awal dikosongkan. Wali-kelas wajib memilih status tiap siswa sebelum menyimpan.
                                    </div>
                                </div>
                            </div>

                            {kelasId && (
                                <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4 text-sm text-blue-700">
                                    <b>Kelas dipilih:</b> {namaKelas(kelasId)} • {tanggal}
                                </div>
                            )}

                            {!loadingSiswa && siswaList.length > 0 && (
                                <RingkasanStatus
                                    items={[
                                        { label: 'Total', nilai: siswaList.length },
                                        ...STATUS_PRESENSI.map((s) => ({ label: s.charAt(0).toUpperCase() + s.slice(1), nilai: stats[s]! })),
                                    ]}
                                />
                            )}

                            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                                <div className="px-4 md:px-6 py-4 border-b border-gray-100">
                                    <h2 className="font-bold text-gray-800">Daftar Siswa</h2>
                                    <p className="text-xs text-gray-400">
                                        {namaKelas(kelasId)} • {tanggal}
                                    </p>
                                </div>
                                <TabelIsianAbsensi
                                    pg={pgSiswa}
                                    isian={isian}
                                    status={STATUS_PRESENSI}
                                    onUbah={ubahIsian}
                                    kosong={
                                        loadingSiswa ? (
                                            <BarisMemuat kolom={5} label="Memuat siswa..." />
                                        ) : !kelasId ? (
                                            <BarisKosong kolom={5} ikon="🏫" pesan="Pilih kelas terlebih dahulu." />
                                        ) : siswaList.length === 0 ? (
                                            <BarisKosong kolom={5} ikon="👤" pesan="Tidak ada siswa pada kelas ini." />
                                        ) : null
                                    }
                                />
                                {siswaList.length > 0 && (
                                    <div className="px-4 md:px-6 py-4 border-t border-gray-100 flex justify-end">
                                        <button
                                            type="button"
                                            onClick={() => void handleSimpan()}
                                            disabled={saving}
                                            className={`${kelasTombolBiru} px-10 shadow`}
                                        >
                                            {saving ? 'Menyimpan...' : 'Simpan Presensi'}
                                        </button>
                                    </div>
                                )}
                            </div>
                        </>
                    )}

                    {tab === 'riwayat' && (
                        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                            <div className="px-4 md:px-6 py-4 border-b border-gray-100">
                                <h2 className="font-bold text-gray-800 mb-3">Riwayat Presensi</h2>
                                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                                    {pilihKelas(riwayatKelasId, setRiwayatKelasId, 'Kelas riwayat')}
                                    {inputTanggal(riwayatTanggal, setRiwayatTanggal, 'Tanggal riwayat')}
                                    <button type="button" onClick={() => void handleLoadRiwayat()} disabled={loadingRiwayat} className={kelasTombolBiru}>
                                        {loadingRiwayat ? 'Memuat...' : 'Tampilkan'}
                                    </button>
                                </div>
                                <div className="mt-4">
                                    <KotakCari nilai={riwayatCari} onUbah={setRiwayatCari} placeholder="Cari siswa, status, atau keterangan..." />
                                </div>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                        <tr>
                                            <th className="px-5 py-3 text-left">No</th>
                                            <th className="px-5 py-3 text-left">Tanggal</th>
                                            <th className="px-5 py-3 text-left">Nama Siswa</th>
                                            <th className="px-5 py-3 text-center">Status</th>
                                            <th className="px-5 py-3 text-left">Keterangan</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-50">
                                        {loadingRiwayat ? (
                                            <BarisMemuat kolom={5} label="Memuat data..." />
                                        ) : filteredRiwayat.length === 0 ? (
                                            <BarisKosong kolom={5} ikon="📋" pesan={riwayatCari ? 'Tidak ada data yang cocok' : 'Pilih kelas dan klik Tampilkan.'} />
                                        ) : (
                                            pgRiwayat.items.map((r, i) => (
                                                <tr key={r.id} className="hover:bg-gray-50/70">
                                                    <td className="px-5 py-3 text-gray-400">{pgRiwayat.startIndex + i + 1}</td>
                                                    <td className="px-5 py-3 text-gray-600">{tanggalId(r.tanggal)}</td>
                                                    <td className="px-5 py-3 font-semibold text-gray-800">{r.nama_lengkap}</td>
                                                    <td className="px-5 py-3 text-center">
                                                        <span className={`px-3 py-1 rounded-full text-xs font-bold capitalize ${BADGE_STATUS[r.status] ?? 'bg-gray-100 text-gray-600'}`}>
                                                            {r.status}
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-3 text-gray-500 text-xs">{r.keterangan || '-'}</td>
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
                                <h2 className="font-bold text-gray-800 mb-3">Rekap Kehadiran Siswa</h2>
                                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                                    {pilihKelas(rekapKelasId, setRekapKelasId, 'Kelas rekap')}
                                    {inputTanggal(rekapMulai, setRekapMulai, 'Tanggal mulai rekap', 'Tanggal Mulai')}
                                    {inputTanggal(rekapAkhir, setRekapAkhir, 'Tanggal akhir rekap', 'Tanggal Akhir')}
                                    <div className="flex gap-2">
                                        <button type="button" onClick={() => void handleLoadRekap()} disabled={loadingRekap} className={kelasTombolBiru}>
                                            {loadingRekap ? 'Memuat...' : 'Tampilkan'}
                                        </button>
                                    </div>
                                </div>
                                <div className="mt-4">
                                    <KotakCari nilai={rekapCari} onUbah={setRekapCari} placeholder="Cari nama siswa..." />
                                </div>
                            </div>
                            <TabelRekapAbsensi
                                pg={pgRekap}
                                status={STATUS_PRESENSI}
                                kosong={
                                    loadingRekap ? (
                                        <BarisMemuat kolom={9} label="Memuat data..." />
                                    ) : filteredRekap.length === 0 ? (
                                        <BarisKosong kolom={9} ikon="📊" pesan={rekapCari ? 'Tidak ada data yang cocok' : 'Pilih kelas dan klik Tampilkan.'} />
                                    ) : null
                                }
                            />
                        </div>
                    )}

                    {tab === 'rekap-mapel' && (
                        <>
                            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 md:p-5">
                                <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
                                    {pilihKelas(rmKelasId, setRmKelasId, 'Kelas rekap mapel')}
                                    <label className="block">
                                        <span className={kelasLabel}>Mata Pelajaran</span>
                                        <select
                                            value={rmMapelId}
                                            onChange={(e) => setRmMapelId(e.target.value)}
                                            disabled={!rmKelasId}
                                            aria-label="Mata Pelajaran"
                                            className={kelasKontrol}
                                        >
                                            <option value="">Semua Mapel</option>
                                            {rmMapel.map((m) => (
                                                <option key={m.id} value={m.id}>
                                                    {m.nama_mapel}
                                                    {m.nama_guru ? ` — ${m.nama_guru}` : ''}
                                                </option>
                                            ))}
                                        </select>
                                    </label>
                                    {inputTanggal(rmMulai, setRmMulai, 'Tanggal mulai rekap mapel', 'Tanggal Mulai')}
                                    {inputTanggal(rmAkhir, setRmAkhir, 'Tanggal akhir rekap mapel', 'Tanggal Akhir')}
                                    <div className="md:order-last md:col-span-5">
                                        <KotakCari nilai={rmCari} onUbah={setRmCari} />
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => void handleLoadRm()}
                                        disabled={rmLoading || !rmKelasId}
                                        className={`order-last md:order-none ${kelasTombolBiru}`}
                                    >
                                        {rmLoading ? 'Memuat...' : 'Tampilkan'}
                                    </button>
                                </div>
                            </div>

                            <RingkasanStatus
                                items={[
                                    { label: 'Total', nilai: rmSummary.total!, kelas: 'bg-white text-gray-800' },
                                    { label: 'Hadir', nilai: rmSummary.hadir!, kelas: 'bg-white text-green-600' },
                                    { label: 'Izin', nilai: rmSummary.izin!, kelas: 'bg-white text-yellow-600' },
                                    { label: 'Sakit', nilai: rmSummary.sakit!, kelas: 'bg-white text-blue-600' },
                                    { label: 'Alpa', nilai: rmSummary.alpa!, kelas: 'bg-white text-red-600' },
                                    { label: 'Terlambat', nilai: rmSummary.terlambat!, kelas: 'bg-white text-orange-500' },
                                ]}
                            />

                            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                                <div className="px-4 md:px-6 py-4 border-b border-gray-100">
                                    <h2 className="font-bold text-gray-800">Tabel Rekap Absensi per Mapel</h2>
                                    <p className="text-xs text-gray-400 mt-1">
                                        Jika mapel tidak dipilih, data menampilkan akumulasi seluruh mata pelajaran.
                                    </p>
                                </div>
                                <TabelRekapAbsensi
                                    pg={pgRm}
                                    status={STATUS_PRESENSI}
                                    tampilNisn
                                    kosong={
                                        rmLoading ? (
                                            <BarisMemuat kolom={10} label="Memuat data..." />
                                        ) : !rmKelasId ? (
                                            <BarisKosong kolom={10} ikon="🏫" pesan="Pilih kelas terlebih dahulu." />
                                        ) : filteredRm.length === 0 ? (
                                            <BarisKosong
                                                kolom={10}
                                                ikon="👤"
                                                pesan={rmData === null ? 'Klik Tampilkan untuk memuat rekap.' : 'Tidak ada siswa ditemukan.'}
                                            />
                                        ) : null
                                    }
                                />
                            </div>
                        </>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
