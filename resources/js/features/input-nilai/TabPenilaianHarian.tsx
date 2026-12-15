import { useMemo, useState, type ReactNode } from 'react';
import toast from 'react-hot-toast';
import * as XLSX from 'xlsx';
import { AlertTriangle, CalendarCheck, Download, Info, Pencil, Plus, Printer, Save, Trash2, Upload } from 'lucide-react';

import usePagination from '@/hooks/usePagination';

import { inputNilaiApi, pesanError } from './api';
import { kelasInputNilai, kelasTombolGaris, kelasTombolUtama } from './gaya';
import { KotakCari, Paginasi, SelSiswa } from './Komponen';
import { bacaInputNilai, JENIS_HARIAN, namaFileAman, saringSiswa, tampil, tanggalPendek } from './konstanta';
import type { PenilaianHarian, SiswaNilai, TabelNilai } from './tipe';

const UKURAN_HALAMAN = 8;

interface Props {
    data: TabelNilai;
    navTab: ReactNode;
    onMuatUlang: () => void;
    onTambah: () => void;
    onUbah: (p: PenilaianHarian) => void;
}

const nilaiAsli = (s: SiswaNilai, pId: string): string => {
    const n = (s.nilai_harian ?? []).find((h) => h.penilaian_harian_id === pId)?.nilai;
    return n === null || n === undefined ? '' : String(n);
};

/**
 * Tab "Penilaian Harian" (Figma Frame 9 dan 9a). Setiap penilaian jadi kolom P1, P2, ...;
 * rata-ratanya masuk komponen Harian (K-01). Nilai kosong = siswa tidak ikut, tidak dihitung (K-02).
 */
export default function TabPenilaianHarian({ data, navTab, onMuatUlang, onTambah, onUbah }: Props) {
    const { pengampu, bobot, penilaian_harian: semuaPenilaian } = data;
    const [jenis, setJenis] = useState('');
    const [cari, setCari] = useState('');
    const [draf, setDraf] = useState<Record<string, string>>({}); // kunci "penilaianId:siswaId" -> teks
    const [menyimpan, setMenyimpan] = useState(false);
    const [menghapus, setMenghapus] = useState<string | null>(null);

    const penilaian = useMemo(
        () => (jenis ? semuaPenilaian.filter((p) => p.jenis === jenis) : semuaPenilaian),
        [semuaPenilaian, jenis],
    );

    const siswa = useMemo(() => saringSiswa(data.siswa, cari), [data.siswa, cari]);
    const pg = usePagination(siswa, UKURAN_HALAMAN);

    const nilaiSel = (s: SiswaNilai, pId: string): string => draf[`${pId}:${s.siswa_id}`] ?? nilaiAsli(s, pId);

    const ubahSel = (s: SiswaNilai, pId: string, teks: string) => {
        const kunci = `${pId}:${s.siswa_id}`;
        setDraf((lama) => {
            const baru = { ...lama };
            if (teks === nilaiAsli(s, pId)) delete baru[kunci];
            else baru[kunci] = teks;
            return baru;
        });
    };

    const jumlahBelumDisimpan = Object.keys(draf).length;

    const simpan = async () => {
        const perPenilaian = new Map<string, { siswa_id: string; nilai: number | null }[]>();
        for (const [kunci, teks] of Object.entries(draf)) {
            const [pId = '', siswaId = ''] = kunci.split(':');
            const n = bacaInputNilai(teks);
            if (n === undefined) {
                const kode = semuaPenilaian.find((p) => p.id === pId)?.kode;
                const nama = data.siswa.find((s) => s.siswa_id === siswaId)?.nama_lengkap;
                toast.error(`Nilai ${kode} ${nama} harus angka 0–100`);
                return;
            }
            perPenilaian.set(pId, [...(perPenilaian.get(pId) ?? []), { siswa_id: siswaId, nilai: n }]);
        }

        setMenyimpan(true);
        try {
            // Satu permintaan per kolom P yang berubah
            for (const [pId, nilai] of perPenilaian) {
                await inputNilaiApi.simpanHarian(pId, { nilai });
            }
            toast.success(`Nilai harian disimpan (${jumlahBelumDisimpan} nilai)`);
            setDraf({});
        } catch (err) {
            toast.error(pesanError(err, 'Gagal menyimpan nilai harian'));
        } finally {
            setMenyimpan(false);
            onMuatUlang();
        }
    };

    const perluSimpanDulu = (): boolean => {
        // Menyimpan perubahan memuat ulang tabel, jadi nilai yang belum disimpan akan hilang.
        if (jumlahBelumDisimpan > 0) {
            toast.error('Simpan atau batalkan nilai yang belum disimpan dulu');
            return true;
        }
        return false;
    };

    const ubahKolom = (p: PenilaianHarian) => {
        if (!perluSimpanDulu()) onUbah(p);
    };

    const hapusKolom = async (p: PenilaianHarian) => {
        if (perluSimpanDulu()) return;
        if (!window.confirm(`Hapus ${p.kode} (${p.judul}) beserta semua nilainya?`)) return;
        setMenghapus(p.id);
        try {
            const res = await inputNilaiApi.hapusHarian(p.id);
            toast.success(res.message);
            onMuatUlang();
        } catch (err) {
            toast.error(pesanError(err, 'Gagal menghapus penilaian'));
        } finally {
            setMenghapus(null);
        }
    };

    const unduh = () => {
        const baris = data.siswa.map((s, i) => {
            const r: Record<string, string | number> = { No: i + 1, 'Nama Siswa': s.nama_lengkap, NISN: s.nisn ?? '' };
            semuaPenilaian.forEach((p) => {
                const n = nilaiAsli(s, p.id);
                r[`${p.kode} ${p.judul}`] = n === '' ? '' : Number(n);
            });
            r['Rata-rata Harian'] = s.rata_harian ?? '';
            return r;
        });
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(baris), 'Penilaian Harian');
        XLSX.writeFile(
            wb,
            `Penilaian_Harian_${namaFileAman(pengampu.nama_kelas)}_${namaFileAman(pengampu.nama_mapel)}_${data.semester}.xlsx`,
        );
    };

    const jumlahKolom = 3 + penilaian.length + 2;

    return (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="px-4 md:px-6 pt-5 flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h2 className="text-base font-bold text-gray-900">Daftar Nilai</h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                        {pengampu.nama_kelas} · {pengampu.nama_mapel} · {pengampu.jumlah_siswa} siswa
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <button
                        type="button"
                        onClick={() => toast('Impor Excel untuk penilaian harian belum tersedia. Isi nilai lewat tabel.')}
                        className={kelasTombolGaris}
                    >
                        <Upload className="w-4 h-4" /> Impor Excel
                    </button>
                    <button
                        type="button"
                        onClick={unduh}
                        disabled={semuaPenilaian.length === 0}
                        className={kelasTombolGaris}
                    >
                        <Download className="w-4 h-4" /> Unduh
                    </button>
                    <button type="button" onClick={() => window.print()} className={kelasTombolGaris}>
                        <Printer className="w-4 h-4" /> Cetak
                    </button>
                </div>
            </div>

            {navTab}

            <div className="px-4 md:px-6 py-3 bg-gray-50 border-y border-gray-100 flex flex-wrap items-center justify-between gap-3 text-xs text-gray-700">
                <p className="flex items-center gap-2">
                    <Info className="w-4 h-4" />
                    <span>
                        <span className="font-semibold">Penilaian harian bersifat opsional.</span> Rata-ratanya masuk ke komponen
                        Harian ({bobot.bobot_harian}%).
                    </span>
                </p>
                {semuaPenilaian.length > 0 && (
                    <button type="button" onClick={onTambah} className={kelasTombolGaris}>
                        <Plus className="w-4 h-4" /> Tambah Penilaian Harian
                    </button>
                )}
            </div>

            {semuaPenilaian.length === 0 ? (
                <div className="py-16 px-6 text-center">
                    <div className="w-14 h-14 mx-auto rounded-2xl bg-blue-50 text-[var(--smk-primary)] flex items-center justify-center mb-4">
                        <CalendarCheck className="w-7 h-7" />
                    </div>
                    <h3 className="font-bold text-gray-900">Belum ada penilaian harian</h3>
                    <p className="text-sm text-gray-500 mt-1 max-w-md mx-auto">
                        Tambahkan kuis, tugas harian, ulangan harian, atau penilaian lisan. Selama belum ada, kolom Harian di
                        Nilai Akademik bertanda – dan tidak ikut dihitung.
                    </p>
                    <button type="button" onClick={onTambah} className={`${kelasTombolUtama} mt-5`}>
                        <Plus className="w-4 h-4" /> Tambah Penilaian Harian
                    </button>
                </div>
            ) : (
                <>
                    <div className="px-4 md:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
                        <select
                            value={jenis}
                            onChange={(e) => setJenis(e.target.value)}
                            aria-label="Saring jenis penilaian"
                            className="w-48 px-3 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-400"
                        >
                            <option value="">Semua jenis</option>
                            {JENIS_HARIAN.map((j) => (
                                <option key={j.value} value={j.value}>
                                    {j.label}
                                </option>
                            ))}
                        </select>
                        <div className="w-full sm:w-96">
                            <KotakCari nilai={cari} onUbah={setCari} />
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="bg-gray-50 text-[11px] font-semibold text-gray-600 uppercase tracking-wide">
                                    <th className="px-4 py-3 text-left w-12">No</th>
                                    <th className="px-4 py-3 text-left min-w-[200px]">Nama Siswa</th>
                                    {penilaian.map((p) => (
                                        <th key={p.id} className="px-2 py-3 text-center group" title={`${p.judul} (${p.tanggal})`}>
                                            <div className="flex items-center justify-center gap-1">
                                                {p.kode}
                                                <button
                                                    type="button"
                                                    onClick={() => ubahKolom(p)}
                                                    className="text-gray-400 hover:text-blue-600"
                                                    aria-label={`Ubah ${p.kode}`}
                                                    title={`Ubah judul, jenis, atau tanggal ${p.kode}`}
                                                >
                                                    <Pencil className="w-3.5 h-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => void hapusKolom(p)}
                                                    disabled={menghapus === p.id}
                                                    className="opacity-0 group-hover:opacity-100 focus:opacity-100 text-gray-400 hover:text-red-600"
                                                    aria-label={`Hapus ${p.kode}`}
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                            <div className="font-normal normal-case text-gray-500 max-w-[120px] mx-auto truncate">
                                                {p.judul}
                                            </div>
                                            <div className="font-normal normal-case text-gray-400">{tanggalPendek(p.tanggal)}</div>
                                        </th>
                                    ))}
                                    <th className="px-2 py-3 text-center">
                                        <button
                                            type="button"
                                            onClick={onTambah}
                                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-dashed border-blue-400 text-blue-700 normal-case font-semibold hover:bg-blue-50"
                                        >
                                            <Plus className="w-3.5 h-3.5" /> Tambah
                                        </button>
                                    </th>
                                    <th className="px-4 py-3 text-right">
                                        Rata-rata
                                        <div className="font-normal normal-case text-gray-400">→ Harian</div>
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {pg.items.length === 0 ? (
                                    <tr>
                                        <td colSpan={jumlahKolom} className="py-14 text-center text-gray-400">
                                            {data.siswa.length === 0 ? 'Belum ada siswa aktif di kelas ini' : 'Tidak ada siswa yang cocok'}
                                        </td>
                                    </tr>
                                ) : (
                                    pg.items.map((s, i) => {
                                        const diisi = (s.nilai_harian ?? []).filter((h) => h.nilai !== null).length;
                                        return (
                                            <tr key={s.siswa_id} className="hover:bg-gray-50/70">
                                                <td className="px-4 py-3 text-gray-500">{pg.startIndex + i + 1}</td>
                                                <td className="px-4 py-3">
                                                    <SelSiswa nama={s.nama_lengkap} nisn={s.nisn} />
                                                </td>
                                                {penilaian.map((p) => {
                                                    const teks = nilaiSel(s, p.id);
                                                    const berubah = `${p.id}:${s.siswa_id}` in draf;
                                                    return (
                                                        <td key={p.id} className="px-2 py-3 text-center">
                                                            <input
                                                                type="number"
                                                                min="0"
                                                                max="100"
                                                                step="any"
                                                                value={teks}
                                                                onChange={(e) => ubahSel(s, p.id, e.target.value)}
                                                                aria-label={`${p.kode} ${s.nama_lengkap}`}
                                                                className={`${kelasInputNilai(bacaInputNilai(teks) === undefined)} ${
                                                                    berubah ? 'bg-blue-50 border-blue-300' : ''
                                                                }`}
                                                            />
                                                        </td>
                                                    );
                                                })}
                                                <td />
                                                <td className="px-4 py-3 text-right">
                                                    <div className="font-bold text-gray-900">{tampil(s.rata_harian)}</div>
                                                    <div className="text-[10px] text-gray-400">
                                                        {diisi}/{semuaPenilaian.length} penilaian
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>

                    <div className="px-4 md:px-6 py-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
                        <Paginasi pagination={pg} />
                        <div className="flex flex-wrap items-center gap-3">
                            {jumlahBelumDisimpan > 0 && (
                                <span className="inline-flex items-center gap-1.5 text-xs text-gray-700 border border-gray-200 rounded-full px-3 py-1.5">
                                    <AlertTriangle className="w-3.5 h-3.5" /> {jumlahBelumDisimpan} nilai belum disimpan
                                </span>
                            )}
                            <button
                                type="button"
                                onClick={() => setDraf({})}
                                disabled={jumlahBelumDisimpan === 0}
                                className={kelasTombolGaris}
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                onClick={() => void simpan()}
                                disabled={menyimpan || jumlahBelumDisimpan === 0}
                                className={kelasTombolUtama}
                            >
                                <Save className="w-4 h-4" />
                                {menyimpan ? 'Menyimpan...' : `Simpan Nilai Harian (${jumlahBelumDisimpan})`}
                            </button>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
