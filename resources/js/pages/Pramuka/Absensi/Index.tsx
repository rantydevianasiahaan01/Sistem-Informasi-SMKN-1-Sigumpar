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
    labelStatus,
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
import { type BarisAbsensiPramuka, type KelasPramuka, pramukaApi, type SiswaPramuka, STATUS_PRAMUKA } from '@/features/pramuka/api';
import usePagination from '@/hooks/usePagination';
import AppLayout from '@/layouts/AppLayout';

/** Absensi kegiatan pramuka, dipindahkan dari halaman lama `pramuka/absensi/AbsensiPramukaPage`. */

const TABS = [
    { key: 'input', label: 'Absensi' },
    { key: 'riwayat', label: 'Riwayat' },
    { key: 'rekap', label: 'Rekap' },
] as const;
type Tab = (typeof TABS)[number]['key'];

const cocok = (q: string, ...teks: (string | null)[]) => !q || teks.some((t) => (t ?? '').toLowerCase().includes(q));

export default function PramukaAbsensiIndex() {
    const ta = useTahunAjaran();
    const [tab, setTab] = useState<Tab>('input');
    const [cari, setCari] = useState('');

    const [kelasList, setKelasList] = useState<KelasPramuka[]>([]);
    const [kelasId, setKelasId] = useState('');
    const [tanggal, setTanggal] = useState(hariIniLokal());
    const [deskripsi, setDeskripsi] = useState('');
    const [siswaList, setSiswaList] = useState<SiswaPramuka[]>([]);
    const [isian, setIsian] = useState<Record<string, IsianAbsensi>>({});
    const [loadingSiswa, setLoadingSiswa] = useState(false);
    const [saving, setSaving] = useState(false);

    const [riwayatKelas, setRiwayatKelas] = useState('');
    const [riwayatTanggal, setRiwayatTanggal] = useState('');
    const [riwayat, setRiwayat] = useState<BarisAbsensiPramuka[]>([]);
    const [loadingRiwayat, setLoadingRiwayat] = useState(false);

    const [rekapKelas, setRekapKelas] = useState('');
    const [rekapMulai, setRekapMulai] = useState('');
    const [rekapAkhir, setRekapAkhir] = useState('');
    const [rekap, setRekap] = useState<BarisRekap[]>([]);
    const [loadingRekap, setLoadingRekap] = useState(false);

    useEffect(() => {
        if (!ta.siap) return;
        setKelasId('');
        pramukaApi
            .getKelas(ta.tahunAjaranId ? { tahun_ajaran_id: ta.tahunAjaranId } : {})
            .then((res) => setKelasList(res.data))
            .catch((err: unknown) => toast.error(pesanError(err, 'Gagal memuat daftar kelas')));
    }, [ta.siap, ta.tahunAjaranId]);

    useEffect(() => {
        if (!kelasId) {
            setSiswaList([]);
            setIsian({});
            return;
        }
        let batal = false;
        setLoadingSiswa(true);
        pramukaApi
            .getSiswa(kelasId)
            .then((res) => {
                if (batal) return;
                setSiswaList(res.data);
                setIsian(Object.fromEntries(res.data.map((s) => [s.id, { status: '', keterangan: '' }])));
            })
            .catch((err: unknown) => {
                if (batal) return;
                toast.error(pesanError(err, 'Gagal memuat data siswa'));
                setSiswaList([]);
                setIsian({});
            })
            .finally(() => {
                if (!batal) setLoadingSiswa(false);
            });
        return () => {
            batal = true;
        };
    }, [kelasId]);

    const ringkasan = useMemo(() => {
        const d: Record<string, number> = { hadir: 0, izin: 0, sakit: 0, alpa: 0, belum: 0 };
        siswaList.forEach((s) => {
            d[isian[s.id]!.status || 'belum']! += 1;
        });
        return d;
    }, [siswaList, isian]);

    const ubahIsian = (siswaId: string, ubah: Partial<IsianAbsensi>) =>
        setIsian((prev) => ({ ...prev, [siswaId]: { ...prev[siswaId]!, ...ubah } }));

    const muatRiwayat = async (kelas: string, tgl: string) => {
        setLoadingRiwayat(true);
        try {
            const res = await pramukaApi.getAbsensi({
                kelas_id: kelas || undefined,
                tanggal: tgl || undefined,
                tahun_ajaran_id: ta.tahunAjaranId || undefined,
            });
            setRiwayat(res.data);
        } catch (err) {
            toast.error(pesanError(err, 'Gagal memuat riwayat absensi'));
            setRiwayat([]);
        } finally {
            setLoadingRiwayat(false);
        }
    };

    const muatRekap = async (kelas: string, mulai: string, akhir: string) => {
        if (!kelas) {
            toast.error('Pilih kelas terlebih dahulu');
            return;
        }
        setLoadingRekap(true);
        try {
            const res = await pramukaApi.getRekap({ kelas_id: kelas, tanggal_mulai: mulai || undefined, tanggal_akhir: akhir || undefined });
            setRekap(res.data.map((r) => ({ ...r, siswa_id: r.id })));
        } catch (err) {
            toast.error(pesanError(err, 'Gagal memuat rekap absensi'));
            setRekap([]);
        } finally {
            setLoadingRekap(false);
        }
    };

    const handleSimpan = async () => {
        if (siswaList.some((s) => !isian[s.id]!.status)) {
            toast.error('Semua siswa harus diberi status absensi terlebih dahulu');
            return;
        }
        setSaving(true);
        try {
            await pramukaApi.simpanAbsensi({
                kelas_id: kelasId,
                tanggal,
                deskripsi,
                data_absensi: siswaList.map((s) => ({ siswa_id: s.id, status: isian[s.id]!.status, keterangan: isian[s.id]!.keterangan })),
            });
            toast.success('Absensi pramuka berhasil disimpan');
            // Seperti sistem lama: riwayat dan rekap langsung menampilkan tanggal ini.
            setRiwayatKelas(kelasId);
            setRiwayatTanggal(tanggal);
            setRekapKelas(kelasId);
            setRekapMulai(tanggal);
            setRekapAkhir(tanggal);
            await muatRiwayat(kelasId, tanggal);
            await muatRekap(kelasId, tanggal, tanggal);
            setDeskripsi('');
        } catch (err) {
            toast.error(pesanError(err, 'Gagal menyimpan absensi'));
        } finally {
            setSaving(false);
        }
    };

    const q = cari.trim().toLowerCase();
    const filteredSiswa = siswaList.filter((s) => cocok(q, s.nama_lengkap, s.nisn));
    const filteredRiwayat = riwayat.filter((r) => cocok(q, r.nama_lengkap, r.tanggal, r.status, r.keterangan));
    const filteredRekap = rekap.filter((r) => cocok(q, r.nama_lengkap, r.nisn));
    const pgSiswa = usePagination(filteredSiswa);
    const pgRiwayat = usePagination(filteredRiwayat);
    const pgRekap = usePagination(filteredRekap);
    const namaKelas = (id: string) => kelasList.find((k) => k.id === id)?.nama_kelas ?? '-';

    const handleExportExcel = () => {
        if (tab === 'input') {
            unduhExcel(
                filteredSiswa.map((s, i) => ({
                    No: i + 1,
                    'Nama Siswa': s.nama_lengkap,
                    NISN: s.nisn ?? '-',
                    Status: isian[s.id]!.status || '-',
                    Keterangan: isian[s.id]!.keterangan || '-',
                    Tanggal: tanggal,
                })),
                'Absensi Pramuka',
                `absensi-pramuka-${Date.now()}`,
            );
        } else if (tab === 'riwayat') {
            unduhExcel(
                filteredRiwayat.map((r, i) => ({
                    No: i + 1,
                    Tanggal: r.tanggal,
                    'Nama Siswa': r.nama_lengkap,
                    Kelas: r.nama_kelas,
                    Status: labelStatus(r.status),
                    Keterangan: r.keterangan || '-',
                })),
                'Riwayat Pramuka',
                `riwayat-absensi-pramuka-${Date.now()}`,
            );
        } else {
            unduhExcel(barisExcelRekap(filteredRekap, STATUS_PRAMUKA, true), 'Rekap Pramuka', `rekap-absensi-pramuka-${Date.now()}`, [
                ['Rekap Absensi Pramuka'],
                [`Kelas: ${namaKelas(rekapKelas)}`],
                [`Periode: ${rekapMulai || '-'} s/d ${rekapAkhir || '-'}`],
                [],
            ]);
        }
        toast.success(`${tab === 'input' ? 'Absensi' : tab === 'riwayat' ? 'Riwayat' : 'Rekap'} berhasil diexport ke Excel`);
    };
    const exportDisabled = { input: filteredSiswa, riwayat: filteredRiwayat, rekap: filteredRekap }[tab].length === 0;

    const pilihKelas = (nilai: string, onUbah: (v: string) => void, label: string, kosong = '-- Pilih Kelas --') => (
        <label className="block">
            <span className={kelasLabel}>Kelas</span>
            <select value={nilai} onChange={(e) => onUbah(e.target.value)} aria-label={label} className={kelasKontrol}>
                <option value="">{kosong}</option>
                {kelasList.map((k) => (
                    <option key={k.id} value={k.id}>
                        {k.nama_kelas}
                    </option>
                ))}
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
            <Head title="Absensi Pramuka" />
            <div className="w-full">
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 px-4 md:px-6 py-5 mb-6">
                    <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                        <div className="flex items-center gap-3">
                            <div className="w-1 h-7 bg-[var(--smk-primary)] rounded-full" />
                            <div>
                                <h1 className="text-xl font-bold text-gray-800">Absensi Pramuka</h1>
                                <p className="text-sm text-gray-500">Absensi siswa kegiatan pramuka. User pramuka dapat mengakses semua kelas.</p>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-end gap-3">
                            <PilihTahunAjaran nilai={ta.tahunAjaranId} onUbah={ta.setTahunAjaranId} daftar={ta.daftar} />
                            <MenuAksi
                                tambahLabel="Input Absensi"
                                onTambah={() => setTab('input')}
                                onExport={handleExportExcel}
                                exportDisabled={exportDisabled}
                                onImportUnavailable={() => toast.error('Import Excel tidak tersedia. Absensi pramuka diisi secara interaktif per kelas.')}
                            />
                        </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap">
                        {TABS.map((item) => (
                            <button
                                key={item.key}
                                type="button"
                                onClick={() => setTab(item.key)}
                                className={`flex items-center justify-center px-2 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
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
                            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 md:p-5">
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                                    {pilihKelas(kelasId, setKelasId, 'Kelas absensi')}
                                    {inputTanggal(tanggal, setTanggal, 'Tanggal absensi')}
                                    <label className="block">
                                        <span className={kelasLabel}>Deskripsi Kegiatan</span>
                                        <input
                                            type="text"
                                            value={deskripsi}
                                            onChange={(e) => setDeskripsi(e.target.value)}
                                            placeholder="Contoh: Baris-berbaris, P3K..."
                                            className={kelasKontrol}
                                        />
                                    </label>
                                </div>
                            </div>

                            {!loadingSiswa && siswaList.length > 0 && (
                                <RingkasanStatus
                                    items={[
                                        { label: 'Total', nilai: siswaList.length },
                                        { label: 'Belum', nilai: ringkasan.belum!, kelas: 'bg-gray-50 text-gray-600' },
                                        ...STATUS_PRAMUKA.map((s) => ({ label: labelStatus(s), nilai: ringkasan[s]! })),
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
                                <div className="px-4 md:px-6 pt-4">
                                    <KotakCari nilai={cari} onUbah={setCari} />
                                </div>
                                <TabelIsianAbsensi
                                    pg={pgSiswa}
                                    isian={isian}
                                    status={STATUS_PRAMUKA}
                                    onUbah={ubahIsian}
                                    kosong={
                                        loadingSiswa ? (
                                            <BarisMemuat kolom={5} label="Memuat daftar siswa..." />
                                        ) : !kelasId ? (
                                            <BarisKosong kolom={5} ikon="🏫" pesan="Pilih kelas terlebih dahulu." />
                                        ) : filteredSiswa.length === 0 ? (
                                            <BarisKosong kolom={5} ikon="👤" pesan={cari ? 'Tidak ada siswa yang cocok' : 'Tidak ada siswa di kelas ini.'} />
                                        ) : null
                                    }
                                />
                                {siswaList.length > 0 && (
                                    <div className="px-4 md:px-6 py-4 border-t border-gray-100 flex justify-end">
                                        <button type="button" onClick={() => void handleSimpan()} disabled={saving} className={`${kelasTombolBiru} px-10 shadow`}>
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
                                <h2 className="font-bold text-gray-800 mb-3">Riwayat Absensi Pramuka</h2>
                                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                                    {pilihKelas(riwayatKelas, setRiwayatKelas, 'Kelas riwayat', 'Semua Kelas')}
                                    {inputTanggal(riwayatTanggal, setRiwayatTanggal, 'Tanggal riwayat')}
                                    <button
                                        type="button"
                                        onClick={() => void muatRiwayat(riwayatKelas, riwayatTanggal)}
                                        disabled={loadingRiwayat}
                                        className={kelasTombolBiru}
                                    >
                                        {loadingRiwayat ? 'Memuat...' : 'Tampilkan'}
                                    </button>
                                </div>
                            </div>
                            <div className="px-4 md:px-6 pt-4">
                                <KotakCari nilai={cari} onUbah={setCari} placeholder="Cari nama, tanggal, status, atau keterangan..." />
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                        <tr>
                                            <th className="px-5 py-3 text-left">Tanggal</th>
                                            <th className="px-5 py-3 text-left">Nama Siswa</th>
                                            <th className="px-5 py-3 text-left">Kelas</th>
                                            <th className="px-5 py-3 text-center">Status</th>
                                            <th className="px-5 py-3 text-left">Keterangan</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-50">
                                        {loadingRiwayat ? (
                                            <BarisMemuat kolom={5} label="Memuat riwayat absensi..." />
                                        ) : filteredRiwayat.length === 0 ? (
                                            <BarisKosong kolom={5} ikon="📋" pesan={cari ? 'Tidak ada riwayat yang cocok' : 'Pilih filter dan klik Tampilkan.'} />
                                        ) : (
                                            pgRiwayat.items.map((r) => (
                                                <tr key={r.id} className="hover:bg-gray-50/70">
                                                    <td className="px-5 py-3 text-gray-600">
                                                        {r.tanggal}
                                                        {r.deskripsi && <span className="block text-xs text-gray-400">{r.deskripsi}</span>}
                                                    </td>
                                                    <td className="px-5 py-3 font-semibold text-gray-800">{r.nama_lengkap}</td>
                                                    <td className="px-5 py-3 text-gray-500 text-xs">{r.nama_kelas}</td>
                                                    <td className="px-5 py-3 text-center">
                                                        <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${BADGE_STATUS[r.status] ?? 'bg-gray-100 text-gray-600'}`}>
                                                            {labelStatus(r.status)}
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
                                <h2 className="font-bold text-gray-800 mb-3">Rekap Absensi Pramuka</h2>
                                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                                    {pilihKelas(rekapKelas, setRekapKelas, 'Kelas rekap')}
                                    {inputTanggal(rekapMulai, setRekapMulai, 'Tanggal mulai rekap', 'Tanggal Mulai')}
                                    {inputTanggal(rekapAkhir, setRekapAkhir, 'Tanggal akhir rekap', 'Tanggal Akhir')}
                                    <button
                                        type="button"
                                        onClick={() => void muatRekap(rekapKelas, rekapMulai, rekapAkhir)}
                                        disabled={loadingRekap}
                                        className={kelasTombolBiru}
                                    >
                                        {loadingRekap ? 'Memuat...' : 'Tampilkan'}
                                    </button>
                                </div>
                            </div>
                            <div className="px-4 md:px-6 pt-4">
                                <KotakCari nilai={cari} onUbah={setCari} />
                            </div>
                            <TabelRekapAbsensi
                                pg={pgRekap}
                                status={STATUS_PRAMUKA}
                                tampilNisn
                                kosong={
                                    loadingRekap ? (
                                        <BarisMemuat kolom={9} label="Memuat rekap..." />
                                    ) : filteredRekap.length === 0 ? (
                                        <BarisKosong kolom={9} ikon="📊" pesan={cari ? 'Tidak ada data yang cocok' : 'Pilih kelas dan klik Tampilkan.'} />
                                    ) : null
                                }
                            />
                        </div>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
