import { useCallback, useEffect, useState } from 'react';
import { Head } from '@inertiajs/react';
import toast from 'react-hot-toast';
import * as XLSX from 'xlsx';

import { BarisMemuat } from '@/features/bersama/Absensi';
import PilihTahunAjaran from '@/features/bersama/PilihTahunAjaran';
import useTahunAjaran from '@/features/bersama/useTahunAjaran';
import { pesanError } from '@/features/input-nilai/api';
import { KotakCari, Paginasi } from '@/features/input-nilai/Komponen';
import MenuAksi from '@/features/input-nilai/MenuAksi';
import { ASPEK_EVALUASI, type GuruEvaluasi, type HasilEvaluasi, kepsekApi, type MapelDiampu } from '@/features/kepsek/api';
import usePagination from '@/hooks/usePagination';
import AppLayout from '@/layouts/AppLayout';

/**
 * Evaluasi Kinerja Guru (port `EvaluasiKinerjaPage` lama): pilih guru mapel, isi nilai lima kriteria berbobot,
 * simpan, lalu lihat dan ekspor hasil evaluasi per tahun ajaran (sheet Rekap + Detail per Kriteria).
 */

export const hitungTotal = (nilai: Record<string, string>): number =>
    ASPEK_EVALUASI.reduce((total, k) => total + ((Number(nilai[k.id]) || 0) * k.bobot) / 100, 0);

export const predikat = (v: number): string => (v >= 90 ? 'Sangat Baik' : v >= 75 ? 'Baik' : v >= 60 ? 'Cukup' : 'Perlu Peningkatan');
const warnaTeks = (v: number) => (v >= 90 ? 'text-green-600' : v >= 75 ? 'text-blue-600' : v >= 60 ? 'text-yellow-600' : 'text-red-500');
const warnaBadge = (v: number) =>
    v >= 90 ? 'bg-green-100 text-green-700' : v >= 75 ? 'bg-blue-100 text-blue-700' : v >= 60 ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700';

const formatMapel = (m: MapelDiampu[]): string => (m.length ? m.map((x) => `${x.nama_mapel} (${x.nama_kelas})`).join(', ') : '-');
export const tanggalInput = (iso: string | null): string =>
    iso ? new Date(iso).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' }) : '-';
export const jamInput = (iso: string | null): string =>
    iso ? new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Asia/Jakarta' }) : '-';

const kelasLabelBesar = 'block text-xs font-bold text-gray-500 uppercase tracking-widest mb-1.5';

/** Ekspor dua sheet seperti halaman lama: Rekap Evaluasi dan Detail per Kriteria. */
export function eksporEvaluasi(baris: HasilEvaluasi[], sekarang = new Date()): void {
    const diekspor = `Diekspor pada: ${sekarang.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' })} pukul ${sekarang.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`;
    const wb = XLSX.utils.book_new();

    const rekap = XLSX.utils.aoa_to_sheet([
        ['REKAP EVALUASI KINERJA GURU'],
        [diekspor],
        [],
        ['No', 'Nama Guru', 'Mata Pelajaran', 'Semester', ...ASPEK_EVALUASI.map((k) => `${k.label} (${k.bobot}%)`), 'Nilai Akhir', 'Predikat', 'Catatan', 'Evaluator', 'Tanggal Input', 'Jam Input'],
        ...baris.map((e, i) => [
            i + 1,
            e.nama_guru,
            e.mapel ?? '-',
            e.semester,
            ...ASPEK_EVALUASI.map((k) => e.penilaian[k.id]),
            e.skor.toFixed(1),
            e.predikat,
            e.catatan ?? '-',
            e.evaluator_nama ?? '-',
            tanggalInput(e.created_at),
            jamInput(e.created_at),
        ]),
    ]);
    rekap['!cols'] = [5, 25, 35, 12, 28, 28, 28, 28, 18, 12, 18, 35, 22, 20, 14].map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(wb, rekap, 'Rekap Evaluasi');

    const detail: (string | number)[][] = [
        ['DETAIL EVALUASI KINERJA GURU PER KRITERIA'],
        [diekspor],
        [],
        ['No', 'Nama Guru', 'Mata Pelajaran', 'Kriteria', 'Bobot (%)', 'Nilai', 'Kontribusi', 'Tanggal Input', 'Jam Input'],
    ];
    baris.forEach((e, i) => {
        ASPEK_EVALUASI.forEach((k, ki) => {
            const awal = ki === 0;
            detail.push([
                awal ? i + 1 : '',
                awal ? e.nama_guru : '',
                awal ? (e.mapel ?? '-') : '',
                k.label,
                k.bobot,
                e.penilaian[k.id],
                ((e.penilaian[k.id] * k.bobot) / 100).toFixed(2),
                awal ? tanggalInput(e.created_at) : '',
                awal ? jamInput(e.created_at) : '',
            ]);
        });
        detail.push(['', '', '', 'NILAI AKHIR', 100, '', e.skor.toFixed(1), '', ''], []);
    });
    const wsDetail = XLSX.utils.aoa_to_sheet(detail);
    wsDetail['!cols'] = [5, 25, 35, 30, 12, 10, 14, 20, 14].map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(wb, wsDetail, 'Detail per Kriteria');

    const pad = (n: number) => String(n).padStart(2, '0');
    const stempel = `${sekarang.getFullYear()}${pad(sekarang.getMonth() + 1)}${pad(sekarang.getDate())}_${pad(sekarang.getHours())}${pad(sekarang.getMinutes())}`;
    XLSX.writeFile(wb, `Evaluasi_Kinerja_Guru_${stempel}.xlsx`);
}

export default function KepsekEvaluasiKinerja() {
    const ta = useTahunAjaran();
    const [guruList, setGuruList] = useState<GuruEvaluasi[]>([]);
    const [loadingGuru, setLoadingGuru] = useState(true);
    const [guruId, setGuruId] = useState('');
    const [nilai, setNilai] = useState<Record<string, string>>({});
    const [catatan, setCatatan] = useState('');
    const [saving, setSaving] = useState(false);
    const [hasil, setHasil] = useState<HasilEvaluasi[]>([]);
    const [loadingHasil, setLoadingHasil] = useState(true);
    const [cari, setCari] = useState('');

    const muatHasil = useCallback(async () => {
        setLoadingHasil(true);
        try {
            setHasil((await kepsekApi.getEvaluasi(ta.tahunAjaranId)).data);
        } catch (err) {
            toast.error(pesanError(err, 'Gagal mengambil hasil evaluasi'));
            setHasil([]);
        } finally {
            setLoadingHasil(false);
        }
    }, [ta.tahunAjaranId]);

    useEffect(() => {
        if (!ta.siap) return;
        setGuruId('');
        setLoadingGuru(true);
        kepsekApi
            .getGuruEvaluasi(ta.tahunAjaranId)
            .then((res) => setGuruList(res.data))
            .catch((err: unknown) => {
                toast.error(pesanError(err, 'Gagal mengambil data guru-mapel'));
                setGuruList([]);
            })
            .finally(() => setLoadingGuru(false));
        void muatHasil();
    }, [ta.siap, ta.tahunAjaranId, muatHasil]);

    const guru = guruList.find((g) => g.id === guruId);
    const total = hitungTotal(nilai);

    const simpan = async (guru: GuruEvaluasi) => {
        // Kosong dianggap 0 (Number(undefined) = NaN, tidak melanggar batas).
        const salah = ASPEK_EVALUASI.find((k) => Number(nilai[k.id]) < 0 || Number(nilai[k.id]) > 100);
        if (salah) {
            toast.error(`Nilai ${salah.label} harus antara 0 sampai 100`);
            return;
        }
        setSaving(true);
        try {
            await kepsekApi.simpanEvaluasi({ guru_id: guru.id, tahun_ajaran_id: ta.tahunAjaranId, penilaian: nilai, catatan });
            toast.success('Evaluasi kinerja berhasil disimpan');
            setNilai({});
            setCatatan('');
            setGuruId('');
            await muatHasil();
        } catch (err) {
            toast.error(pesanError(err, 'Gagal menyimpan evaluasi kinerja'));
        } finally {
            setSaving(false);
        }
    };

    const q = cari.trim().toLowerCase();
    const tampil = hasil.filter((e) => !q || [e.nama_guru, e.mapel, e.predikat, e.catatan].some((v) => (v ?? '').toLowerCase().includes(q)));
    const pg = usePagination(tampil);

    const keForm = () => {
        const el = document.getElementById('form-aksi');
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el?.focus();
    };

    return (
        <AppLayout>
            <Head title="Evaluasi Kinerja Guru" />
            <div className="w-full">
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 px-6 py-5 mb-6 flex flex-wrap justify-between items-start gap-3">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-800">EVALUASI KINERJA GURU</h1>
                        <p className="text-sm text-gray-500 mt-0.5">Lakukan penilaian kinerja guru-mapel berdasarkan kriteria yang telah ditetapkan</p>
                    </div>
                    <MenuAksi
                        tambahLabel="Input Evaluasi"
                        onTambah={keForm}
                        onExport={() => {
                            eksporEvaluasi(tampil);
                            toast.success('Data berhasil diekspor ke Excel');
                        }}
                        exportDisabled={tampil.length === 0 || loadingHasil}
                        onImportUnavailable={() =>
                            toast.error('Import Excel tidak tersedia. Evaluasi memerlukan pemilihan guru dan nilai per kriteria.')
                        }
                    />
                </div>

                <div className="space-y-6">
                    <div id="form-aksi" tabIndex={-1} className="bg-white rounded-2xl shadow-sm border border-gray-200 p-5 space-y-4">
                        <div>
                            <label htmlFor="pilih-guru" className={kelasLabelBesar}>
                                Pilih Guru Mapel
                            </label>
                            <select
                                id="pilih-guru"
                                value={guruId}
                                onChange={(e) => setGuruId(e.target.value)}
                                disabled={loadingGuru}
                                className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                            >
                                <option value="">{loadingGuru ? 'Memuat guru-mapel...' : '-- Pilih Guru --'}</option>
                                {guruList.map((g) => (
                                    <option key={g.id} value={g.id}>
                                        {g.nama_lengkap}
                                        {g.email ? ` — ${g.email}` : ''}
                                    </option>
                                ))}
                            </select>
                            {!loadingGuru && guruList.length === 0 && (
                                <p className="text-xs text-red-500 mt-2">Belum ada guru yang mengampu mata pelajaran pada tahun ajaran ini.</p>
                            )}
                            {guru && (
                                <div className="mt-3 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3">
                                    <p className="text-xs font-bold text-blue-700 uppercase tracking-widest mb-2">Mata Pelajaran yang Diampu</p>
                                    <div className="flex flex-wrap gap-2">
                                        {guru.mapel.map((m) => (
                                            <span
                                                key={`${m.nama_mapel}-${m.nama_kelas}`}
                                                className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-white px-3 py-1.5 text-xs font-bold text-blue-700"
                                            >
                                                <span>{m.nama_mapel}</span>
                                                <span className="text-blue-300">•</span>
                                                <span className="font-semibold text-blue-500">{m.nama_kelas}</span>
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        {guru && (
                            <>
                                <div className="bg-blue-50 border border-blue-100 rounded-xl px-4 py-3">
                                    <p className="text-sm font-bold text-gray-800">{guru.nama_lengkap}</p>
                                    <p className="text-xs text-gray-500">Mapel: {formatMapel(guru.mapel)}</p>
                                    {guru.email && <p className="text-xs text-gray-500">Email: {guru.email}</p>}
                                </div>

                                <h3 className="font-bold text-gray-700">Penilaian Kriteria</h3>
                                <div className="space-y-3">
                                    {ASPEK_EVALUASI.map((k) => (
                                        <div key={k.id} className="flex items-center justify-between border border-gray-100 rounded-xl px-4 py-3">
                                            <div>
                                                <p className="text-sm font-medium text-gray-700">{k.label}</p>
                                                <p className="text-xs text-gray-400">Bobot: {k.bobot}%</p>
                                            </div>
                                            <input
                                                type="number"
                                                min="0"
                                                max="100"
                                                aria-label={k.label}
                                                value={nilai[k.id] ?? ''}
                                                onChange={(e) => setNilai((prev) => ({ ...prev, [k.id]: e.target.value }))}
                                                placeholder="0-100"
                                                className="w-24 text-center border border-gray-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                            />
                                        </div>
                                    ))}
                                </div>

                                <div className="flex items-center justify-between p-4 bg-blue-50 rounded-xl border border-blue-100">
                                    <span className="font-bold text-gray-700">Nilai Akhir</span>
                                    <span className={`text-2xl font-bold ${warnaTeks(total)}`} data-testid="nilai-akhir">
                                        {total.toFixed(1)} <span className="text-sm font-semibold">({predikat(total)})</span>
                                    </span>
                                </div>

                                <label className="block">
                                    <span className={kelasLabelBesar}>Catatan / Rekomendasi</span>
                                    <textarea
                                        value={catatan}
                                        onChange={(e) => setCatatan(e.target.value)}
                                        rows={3}
                                        placeholder="Catatan evaluasi dan rekomendasi pengembangan..."
                                        className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                                    />
                                </label>

                                <div className="flex justify-end">
                                    <button
                                        type="button"
                                        onClick={() => void simpan(guru)}
                                        disabled={saving}
                                        className="px-8 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold text-sm rounded-xl shadow-sm"
                                    >
                                        {saving ? 'Menyimpan...' : 'Simpan Evaluasi'}
                                    </button>
                                </div>
                            </>
                        )}
                    </div>

                    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
                            <h2 className="font-bold text-gray-800">Hasil Evaluasi</h2>
                            <PilihTahunAjaran nilai={ta.tahunAjaranId} onUbah={ta.setTahunAjaranId} daftar={ta.daftar} className="min-w-40" />
                        </div>
                        <div className="px-6 pt-4">
                            <KotakCari nilai={cari} onUbah={setCari} placeholder="Cari nama guru, mapel, predikat, atau catatan..." />
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                    <tr>
                                        <th className="px-5 py-3 text-left">Guru</th>
                                        <th className="px-5 py-3 text-left">Mapel</th>
                                        <th className="px-5 py-3 text-center">Nilai</th>
                                        <th className="px-5 py-3 text-center">Predikat</th>
                                        <th className="px-5 py-3 text-center">Tanggal Input</th>
                                        <th className="px-5 py-3 text-center">Jam Input</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                    {loadingHasil ? (
                                        <BarisMemuat kolom={6} label="Memuat hasil evaluasi..." />
                                    ) : tampil.length === 0 ? (
                                        <tr>
                                            <td colSpan={6} className="py-16 text-center text-gray-400">
                                                {cari ? 'Tidak ada evaluasi yang cocok' : 'Belum ada data evaluasi kinerja guru.'}
                                            </td>
                                        </tr>
                                    ) : (
                                        pg.items.map((e) => (
                                            <tr key={e.id} className="hover:bg-gray-50/70">
                                                <td className="px-5 py-3 font-semibold text-gray-800">{e.nama_guru}</td>
                                                <td className="px-5 py-3 text-gray-600">{e.mapel ?? '-'}</td>
                                                <td className="px-5 py-3 text-center">
                                                    <span className={`font-bold text-lg ${warnaTeks(e.skor)}`}>{e.skor.toFixed(1)}</span>
                                                </td>
                                                <td className="px-5 py-3 text-center">
                                                    <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${warnaBadge(e.skor)}`}>{e.predikat}</span>
                                                </td>
                                                <td className="px-5 py-3 text-center text-gray-500 text-xs">{tanggalInput(e.created_at)}</td>
                                                <td className="px-5 py-3 text-center text-gray-500 text-xs font-mono">{jamInput(e.created_at)}</td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                        <div className="px-4 md:px-6 py-3">
                            <Paginasi pagination={pg} label="guru" />
                        </div>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
