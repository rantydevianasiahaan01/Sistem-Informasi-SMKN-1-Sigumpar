import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import * as XLSX from 'xlsx';
import { AlertTriangle, CircleCheck, Download, Eye, Flag, Printer, TrendingUp } from 'lucide-react';

import usePagination from '@/hooks/usePagination';

import { inputNilaiApi, pesanError } from './api';
import { kelasPilihan, kelasTombolGaris, kelasTombolUtama } from './gaya';
import { KartuStat, KotakCari, PageLoading, Paginasi, SelSiswa } from './Komponen';
import {
    hitungStatistik,
    KKM,
    KOMPONEN_NILAI,
    labelSemester,
    namaFileAman,
    saringSiswa,
    SEMESTER,
    tampil,
    waktuLengkap,
} from './konstanta';
import type { Pengampu, RiwayatNilai, TahunAjaran } from './tipe';

const UKURAN_HALAMAN = 8;

interface Props {
    mode: 'riwayat' | 'rekap';
    daftarPengampu: Pengampu[];
    mapelAwal: string;
    semesterAwal: string;
}

/**
 * Tabel "Riwayat Input Nilai" dengan filter Kelas, Mapel, Tahun Ajar, Semester.
 * - mode "riwayat": halaman Riwayat (Figma Frame 4), ada kolom Total Diubah.
 * - mode "rekap": tab Rekap (Figma Frame 5), ada kartu statistik dan distribusi predikat.
 */
export default function TampilanRiwayat({ mode, daftarPengampu, mapelAwal, semesterAwal }: Props) {
    const pengampuAwal = daftarPengampu.find((p) => p.mapel_id === mapelAwal);
    const [daftarTahunAjaran, setDaftarTahunAjaran] = useState<TahunAjaran[]>([]);
    const [taPilih, setTaPilih] = useState(daftarPengampu[0]?.tahun_ajaran_id ?? '');
    const [pengampuTa, setPengampuTa] = useState<Pengampu[]>(daftarPengampu);
    const [kelasId, setKelasId] = useState(pengampuAwal?.kelas_id ?? '');
    const [mapelId, setMapelId] = useState(pengampuAwal?.mapel_id ?? '');
    const [semester, setSemester] = useState(semesterAwal);
    const [hasil, setHasil] = useState<RiwayatNilai | null>(null);
    const [memuat, setMemuat] = useState(Boolean(pengampuAwal));
    const [cari, setCari] = useState('');
    const [status, setStatus] = useState('');

    const daftarKelas = useMemo(() => {
        const peta = new Map<string, string>();
        pengampuTa.forEach((p) => peta.set(p.kelas_id, p.nama_kelas));
        return [...peta].map(([id, nama]) => ({ id, nama }));
    }, [pengampuTa]);
    const daftarMapel = pengampuTa.filter((p) => p.kelas_id === kelasId);

    const muatRiwayat = async (mId: string, smt: string) => {
        setMemuat(true);
        try {
            setHasil((await inputNilaiApi.getRiwayat(mId, { semester: smt })).data);
        } catch (err) {
            toast.error(pesanError(err, 'Gagal memuat riwayat nilai'));
            setHasil(null);
        } finally {
            setMemuat(false);
        }
    };

    // Saat dibuka: muat daftar tahun ajaran, dan riwayat pengampu yang sudah dipilih (bila ada).
    useEffect(() => {
        inputNilaiApi
            .getTahunAjaran()
            .then((res) => setDaftarTahunAjaran(res.data))
            .catch((err: unknown) => toast.error(pesanError(err, 'Gagal memuat tahun ajaran')));
        if (pengampuAwal) void muatRiwayat(pengampuAwal.mapel_id, semesterAwal);
        // Hanya saat pertama dibuka
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Pengampu terikat ke satu tahun ajaran: ganti tahun = muat ulang daftar kelas dan mapel.
    const gantiTahunAjaran = async (taId: string) => {
        setTaPilih(taId);
        setKelasId('');
        setMapelId('');
        try {
            setPengampuTa((await inputNilaiApi.getPengampu({ tahun_ajaran_id: taId })).data);
        } catch (err) {
            toast.error(pesanError(err, 'Gagal memuat mapel dan kelas'));
            setPengampuTa([]);
        }
    };

    const tampilkan = () => {
        if (!mapelId) {
            toast.error('Pilih kelas dan mapel terlebih dahulu');
            return;
        }
        void muatRiwayat(mapelId, semester);
    };

    const siswa = useMemo(() => {
        let list = saringSiswa(hasil?.siswa ?? [], cari);
        if (status === 'dinilai') list = list.filter((s) => s.nilai_akhir !== null);
        if (status === 'belum') list = list.filter((s) => s.nilai_akhir === null);
        if (status === 'diubah') list = list.filter((s) => (s.jumlah_perubahan ?? 0) > 0);
        return list;
    }, [hasil, cari, status]);
    const pg = usePagination(siswa, UKURAN_HALAMAN);
    const stat = useMemo(() => hitungStatistik(hasil?.siswa, hasil?.pengampu.kkm ?? KKM), [hasil]);

    const p = hasil?.pengampu;
    const subjudul = hasil
        ? `${hasil.pengampu.nama_kelas} · ${hasil.pengampu.nama_mapel} · Semester ${labelSemester(hasil.semester)} ${hasil.pengampu.tahun_ajaran}`
        : 'Pilih kelas dan mapel, lalu klik Tampilkan';

    const ekspor = () => {
        if (!hasil || hasil.siswa.length === 0) {
            toast.error('Tidak ada data untuk diekspor');
            return;
        }
        const baris = hasil.siswa.map((s, i) => {
            const r: Record<string, string | number> = { No: i + 1, 'Nama Siswa': s.nama_lengkap, NISN: s.nisn ?? '' };
            r.Harian = s.rata_harian ?? '';
            KOMPONEN_NILAI.forEach((k) => {
                r[k.label] = s[k.key] ?? '';
            });
            r.Perilaku = s.predikat_perilaku ?? '';
            r['Nilai Akhir'] = s.nilai_akhir ?? '';
            if (mode === 'riwayat') r['Total Diubah'] = s.jumlah_perubahan ?? 0;
            r['Terakhir Diubah'] = s.terakhir_diubah ? waktuLengkap(s.terakhir_diubah) : '';
            return r;
        });
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(baris), mode === 'riwayat' ? 'Riwayat Nilai' : 'Rekap Nilai');
        XLSX.writeFile(
            wb,
            `${mode === 'riwayat' ? 'Riwayat' : 'Rekap'}_Nilai_${namaFileAman(hasil.pengampu.nama_kelas)}_${namaFileAman(
                hasil.pengampu.nama_mapel,
            )}_${namaFileAman(hasil.pengampu.tahun_ajaran)}_${hasil.semester}.xlsx`,
        );
    };

    const jumlahKolom = 2 + KOMPONEN_NILAI.length + 2 + (mode === 'riwayat' ? 1 : 0);
    const maksDistribusi = Math.max(1, ...Object.values(stat.distribusi));

    return (
        <div className="space-y-4">
            <div className="bg-white rounded-2xl shadow-sm border border-gray-200 px-4 md:px-6 py-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_auto] gap-3 items-end">
                    <label className="block">
                        <span className="block text-xs font-semibold text-gray-700 uppercase mb-1.5">Kelas</span>
                        <select
                            value={kelasId}
                            onChange={(e) => {
                                setKelasId(e.target.value);
                                setMapelId('');
                            }}
                            aria-label="Kelas"
                            className={kelasPilihan}
                        >
                            <option value="">-- Pilih kelas --</option>
                            {daftarKelas.map((k) => (
                                <option key={k.id} value={k.id}>
                                    {k.nama}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label className="block">
                        <span className="block text-xs font-semibold text-gray-700 uppercase mb-1.5">Mapel</span>
                        <select
                            value={mapelId}
                            onChange={(e) => setMapelId(e.target.value)}
                            disabled={!kelasId}
                            aria-label="Mapel"
                            className={kelasPilihan}
                        >
                            <option value="">-- Pilih mapel --</option>
                            {daftarMapel.map((m) => (
                                <option key={m.mapel_id} value={m.mapel_id}>
                                    {m.nama_mapel}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label className="block">
                        <span className="block text-xs font-semibold text-gray-700 uppercase mb-1.5">Tahun Ajar</span>
                        <select
                            value={taPilih}
                            onChange={(e) => void gantiTahunAjaran(e.target.value)}
                            aria-label="Tahun Ajar"
                            className={kelasPilihan}
                        >
                            {daftarTahunAjaran.map((t) => (
                                <option key={t.id} value={t.id}>
                                    {t.label}
                                    {t.is_active ? ' (aktif)' : ''}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label className="block">
                        <span className="block text-xs font-semibold text-gray-700 uppercase mb-1.5">Semester</span>
                        <select value={semester} onChange={(e) => setSemester(e.target.value)} aria-label="Semester" className={kelasPilihan}>
                            {SEMESTER.map((s) => (
                                <option key={s.value} value={s.value}>
                                    {s.label}
                                </option>
                            ))}
                        </select>
                    </label>
                    <button type="button" onClick={tampilkan} disabled={memuat} className={kelasTombolUtama}>
                        <Eye className="w-4 h-4" /> Tampilkan
                    </button>
                </div>
            </div>

            {mode === 'rekap' && p && (
                <div className="grid grid-cols-1 lg:grid-cols-[1fr_1fr_1.2fr] gap-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:col-span-2 gap-4">
                        <KartuStat ikon={TrendingUp} label="Rata-rata Kelas" nilai={tampil(stat.rataRata)} warna="text-[var(--smk-primary)]" />
                        <KartuStat
                            ikon={CircleCheck}
                            label="Ketuntasan"
                            nilai={stat.persenTuntas === null ? '–' : `${stat.persenTuntas}%`}
                        />
                        <KartuStat ikon={Flag} label="Nilai Tertinggi" nilai={tampil(stat.tertinggi)} />
                        <KartuStat ikon={AlertTriangle} label="Nilai Terendah" nilai={tampil(stat.terendah)} />
                    </div>
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm px-4 py-3">
                        <h3 className="text-sm font-bold text-gray-900 mb-2">Distribusi Predikat</h3>
                        <div className="space-y-2">
                            {Object.entries(stat.distribusi).map(([predikat, jumlah]) => (
                                <div key={predikat} className="flex items-center gap-3 text-xs">
                                    <span className="w-3 font-bold text-gray-700">{predikat}</span>
                                    <span className="flex-1 h-2 rounded-full bg-gray-100 overflow-hidden">
                                        <span
                                            className="block h-full rounded-full bg-[var(--smk-primary)]"
                                            style={{ width: `${(jumlah / maksDistribusi) * 100}%` }}
                                        />
                                    </span>
                                    <span className="w-14 text-right text-gray-500">{jumlah} siswa</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="px-4 md:px-6 pt-5 flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <h2 className="text-base font-bold text-gray-900">Riwayat Input Nilai</h2>
                        <p className="text-xs text-gray-500 mt-0.5">{subjudul}</p>
                    </div>
                    <div className="flex gap-2">
                        <button type="button" onClick={ekspor} className={kelasTombolGaris}>
                            <Download className="w-4 h-4" /> Ekspor Excel
                        </button>
                        <button type="button" onClick={() => window.print()} className={kelasTombolGaris}>
                            <Printer className="w-4 h-4" /> Cetak
                        </button>
                    </div>
                </div>

                <div className="px-4 md:px-6 py-4 flex flex-wrap gap-3">
                    <KotakCari nilai={cari} onUbah={setCari} />
                    <select
                        value={status}
                        onChange={(e) => setStatus(e.target.value)}
                        aria-label="Saring status"
                        className="w-44 px-3 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-400"
                    >
                        <option value="">Semua status</option>
                        <option value="dinilai">Sudah dinilai</option>
                        <option value="belum">Belum dinilai</option>
                        {mode === 'riwayat' && <option value="diubah">Pernah diubah</option>}
                    </select>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="bg-gray-50 text-[11px] font-semibold text-gray-600 uppercase tracking-wide">
                                <th className="px-4 py-3 text-left w-12">No</th>
                                <th className="px-4 py-3 text-left min-w-[200px]">Nama Siswa</th>
                                {KOMPONEN_NILAI.map((k) => (
                                    <th key={k.key} className="px-3 py-3 text-center">
                                        {k.label}
                                    </th>
                                ))}
                                <th className="px-3 py-3 text-center">Akhir</th>
                                {mode === 'riwayat' && <th className="px-3 py-3 text-left">Total Diubah</th>}
                                <th className="px-3 py-3 text-left">Terakhir Diubah</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {memuat ? (
                                <tr>
                                    <td colSpan={jumlahKolom}>
                                        <PageLoading label="Memuat riwayat nilai..." />
                                    </td>
                                </tr>
                            ) : pg.items.length === 0 ? (
                                <tr>
                                    <td colSpan={jumlahKolom} className="py-14 text-center text-gray-400">
                                        {!hasil ? 'Pilih kelas dan mapel, lalu klik Tampilkan' : 'Tidak ada siswa yang cocok'}
                                    </td>
                                </tr>
                            ) : (
                                pg.items.map((s, i) => (
                                    <tr key={s.siswa_id} className="hover:bg-gray-50/70">
                                        <td className="px-4 py-3 text-gray-500">{pg.startIndex + i + 1}</td>
                                        <td className="px-4 py-3">
                                            <SelSiswa nama={s.nama_lengkap} nisn={s.nisn} />
                                        </td>
                                        {KOMPONEN_NILAI.map((k) => (
                                            <td key={k.key} className="px-3 py-3 text-center text-gray-800">
                                                {tampil(s[k.key])}
                                            </td>
                                        ))}
                                        <td className="px-3 py-3 text-center font-bold text-gray-900">{tampil(s.nilai_akhir)}</td>
                                        {mode === 'riwayat' && (
                                            <td className="px-3 py-3 text-xs text-gray-700">
                                                {s.jumlah_perubahan ? `Diubah ${s.jumlah_perubahan} kali` : 'Belum diisi'}
                                            </td>
                                        )}
                                        <td className="px-3 py-3 text-xs text-gray-700 whitespace-nowrap">
                                            {waktuLengkap(s.terakhir_diubah)}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="px-4 md:px-6 py-4 border-t border-gray-100">
                    <Paginasi pagination={pg} />
                </div>
            </div>
        </div>
    );
}
