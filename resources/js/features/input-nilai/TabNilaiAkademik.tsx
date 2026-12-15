import { useMemo, useState, type ReactNode } from 'react';
import toast from 'react-hot-toast';
import { AlertTriangle, History, Info, Save, Scale, Settings } from 'lucide-react';

import usePagination from '@/hooks/usePagination';

import { inputNilaiApi, pesanError } from './api';
import { kelasInputNilai, kelasTombolGaris, kelasTombolUtama } from './gaya';
import { KotakCari, Paginasi, SelSiswa } from './Komponen';
import { bacaInputNilai, KOMPONEN_BOBOT, KOMPONEN_NILAI, PREDIKAT_PERILAKU, saringSiswa, tampil } from './konstanta';
import type { SiswaNilai, TabelNilai } from './tipe';

const UKURAN_HALAMAN = 8;

type KunciSel = 'tugas' | 'kuis' | 'uts' | 'uas' | 'praktik' | 'predikat_perilaku';

interface Props {
    data: TabelNilai;
    navTab: ReactNode;
    onMuatUlang: () => void;
    onBukaRiwayat: () => void;
    onBukaKonversi: () => void;
}

const teksAsli = (s: SiswaNilai, kunci: KunciSel): string => {
    const asli = s[kunci];
    return asli === null || asli === undefined ? '' : String(asli);
};

/**
 * Tab "Nilai Akademik" (Figma Frame 2). Kolom Harian hanya-baca (rata-rata dari tab Penilaian
 * Harian), komponen lain diisi di tabel, Perilaku dipilih A–E, Nilai Akhir dihitung server (K-02).
 * Draf perubahan disimpan per siswa; komponen dipasang ulang setiap data dimuat ulang.
 */
export default function TabNilaiAkademik({ data, navTab, onMuatUlang, onBukaRiwayat, onBukaKonversi }: Props) {
    const { pengampu, bobot, semester } = data;
    const [modeUbah, setModeUbah] = useState(false);
    const [draf, setDraf] = useState<Record<string, Partial<Record<KunciSel, string>>>>({});
    const [cari, setCari] = useState('');
    const [menyimpan, setMenyimpan] = useState(false);

    const siswa = useMemo(() => saringSiswa(data.siswa, cari), [data.siswa, cari]);
    const pg = usePagination(siswa, UKURAN_HALAMAN);

    // Nilai yang tampil di kotak: draf bila ada, kalau tidak nilai tersimpan
    const nilaiSel = (s: SiswaNilai, kunci: KunciSel): string => draf[s.siswa_id]?.[kunci] ?? teksAsli(s, kunci);

    const ubahSel = (s: SiswaNilai, kunci: KunciSel, teks: string) => {
        setDraf((lama) => {
            const baris = { ...lama[s.siswa_id], [kunci]: teks };
            if (teks === teksAsli(s, kunci)) delete baris[kunci];
            const baru = { ...lama };
            if (Object.keys(baris).length) baru[s.siswa_id] = baris;
            else delete baru[s.siswa_id];
            return baru;
        });
    };

    const jumlahBelumDisimpan = Object.values(draf).reduce((j, b) => j + Object.keys(b).length, 0);
    const jumlahSiswaBerubah = Object.keys(draf).length;

    const batal = () => {
        setDraf({});
        setModeUbah(false);
    };

    const simpan = async () => {
        const nilai: Record<string, string | number | null>[] = [];
        for (const [siswaId, baris] of Object.entries(draf)) {
            const kirim: Record<string, string | number | null> = { siswa_id: siswaId };
            for (const [kunci, teks] of Object.entries(baris) as [KunciSel, string][]) {
                if (kunci === 'predikat_perilaku') {
                    kirim[kunci] = teks || null;
                    continue;
                }
                const n = bacaInputNilai(teks);
                if (n === undefined) {
                    const nama = data.siswa.find((s) => s.siswa_id === siswaId)?.nama_lengkap;
                    toast.error(`Nilai ${kunci.toUpperCase()} ${nama} harus angka 0–100`);
                    return;
                }
                kirim[kunci] = n;
            }
            nilai.push(kirim);
        }

        setMenyimpan(true);
        try {
            const res = await inputNilaiApi.simpanNilai(pengampu.mapel_id, { semester, nilai });
            toast.success(res.message);
            batal();
            onMuatUlang();
        } catch (err) {
            toast.error(pesanError(err, 'Gagal menyimpan nilai'));
        } finally {
            setMenyimpan(false);
        }
    };

    const jumlahKolom = 4 + KOMPONEN_NILAI.length + 1;

    return (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="px-4 md:px-6 pt-5 flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h2 className="text-base font-bold text-gray-900">Daftar Nilai</h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                        {pengampu.nama_kelas} · {pengampu.nama_mapel} · {pengampu.jumlah_siswa} siswa
                    </p>
                </div>
                <div className="flex flex-col items-end gap-2">
                    <button type="button" onClick={onBukaRiwayat} className={kelasTombolGaris}>
                        <History className="w-4 h-4" /> Riwayat
                    </button>
                    {!modeUbah && (
                        <button type="button" onClick={() => setModeUbah(true)} className={kelasTombolGaris}>
                            Ubah data
                        </button>
                    )}
                </div>
            </div>

            {navTab}

            <div className="px-4 md:px-6 py-2.5 bg-gray-50 border-y border-gray-100 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-700">
                <Scale className="w-3.5 h-3.5" />
                <span className="font-semibold">Bobot aktif:</span>
                {KOMPONEN_BOBOT.map((k) => (
                    <span key={k.key}>
                        {k.label} <span className="font-bold text-[var(--smk-primary)]">{bobot[k.key]}%</span>
                    </span>
                ))}
                {data.bobot_default && <span className="text-gray-400">(default)</span>}
            </div>

            <div className="px-4 md:px-6 py-2.5 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-semibold">Nilai Perilaku:</span>
                    {PREDIKAT_PERILAKU.map((p) => (
                        <span key={p.kode} className="inline-flex items-center gap-1.5">
                            <span className="w-5 h-5 rounded bg-blue-50 text-[var(--smk-primary)] font-bold flex items-center justify-center">
                                {p.kode}
                            </span>
                            {p.label}
                        </span>
                    ))}
                </div>
                <button
                    type="button"
                    onClick={onBukaKonversi}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-200 text-blue-700 font-semibold hover:bg-blue-50"
                >
                    <Settings className="w-3.5 h-3.5" /> Atur konversi angka
                </button>
            </div>

            <div className="px-4 md:px-6 py-2.5 bg-amber-50 border-b border-amber-100 flex gap-2 text-xs text-amber-800">
                <Info className="w-4 h-4 shrink-0 mt-0.5" />
                <p>
                    <span className="font-semibold">Nilai Akhir hanya menghitung komponen yang sudah ada nilainya.</span> Jika
                    belum ada penilaian harian, kolom Harian bertanda – dan bobotnya dibagi proporsional ke komponen lain.
                    Angka konversi Perilaku (A–E) diisi guru di Atur Bobot.
                    {!data.konversi_perilaku_lengkap && (
                        <span className="font-semibold"> Konversi Perilaku belum lengkap, jadi Perilaku belum dihitung.</span>
                    )}
                </p>
            </div>

            <div className="px-4 md:px-6 py-4 flex flex-wrap items-center gap-4">
                <KotakCari nilai={cari} onUbah={setCari} />
                <div className="flex items-center gap-4 text-xs text-gray-600">
                    <span className="inline-flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-gray-400" /> Belum disimpan
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-blue-600" /> Sedang diisi
                    </span>
                </div>
            </div>

            <div className="overflow-x-auto">
                <table className="w-full text-sm">
                    <thead>
                        <tr className="bg-gray-50 text-[11px] font-semibold text-gray-600 uppercase tracking-wide">
                            <th className="px-4 py-3 text-left w-12">No</th>
                            <th className="px-4 py-3 text-left min-w-[200px]">Nama Siswa</th>
                            <th className="px-3 py-3 text-center">
                                Harian
                                <div className="text-blue-600 font-normal normal-case">{bobot.bobot_harian}%</div>
                            </th>
                            {KOMPONEN_NILAI.map((k) => (
                                <th key={k.key} className="px-2 py-3 text-center">
                                    {k.label}
                                    <div className="text-blue-600 font-normal normal-case">{bobot[k.bobot]}%</div>
                                </th>
                            ))}
                            <th className="px-2 py-3 text-center">
                                Perilaku
                                <div className="text-blue-600 font-normal normal-case">{bobot.bobot_perilaku}%</div>
                            </th>
                            <th className="px-3 py-3 text-center normal-case">Nilai Akhir</th>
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
                                const sedangDiisi = Boolean(draf[s.siswa_id]);
                                const belumAda = !s.nilai_id;
                                const jumlahHarian = (s.nilai_harian ?? []).filter((h) => h.nilai !== null).length;
                                return (
                                    <tr key={s.siswa_id} className={sedangDiisi ? 'bg-blue-50/40' : 'hover:bg-gray-50/70'}>
                                        <td className="px-4 py-3 text-gray-500">
                                            <span className="inline-flex items-center gap-2">
                                                {pg.startIndex + i + 1}
                                                {(sedangDiisi || belumAda) && (
                                                    <span
                                                        className={`w-1.5 h-1.5 rounded-full ${sedangDiisi ? 'bg-blue-600' : 'bg-gray-400'}`}
                                                        title={sedangDiisi ? 'Sedang diisi' : 'Belum disimpan'}
                                                    />
                                                )}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3">
                                            <SelSiswa nama={s.nama_lengkap} nisn={s.nisn} />
                                        </td>
                                        <td className="px-3 py-3 text-center">
                                            <div className="font-bold text-gray-900">{tampil(s.rata_harian)}</div>
                                            {jumlahHarian > 0 && (
                                                <div className="text-[10px] text-gray-400">{jumlahHarian} penilaian</div>
                                            )}
                                        </td>
                                        {KOMPONEN_NILAI.map((k) => {
                                            const teks = nilaiSel(s, k.key);
                                            return (
                                                <td key={k.key} className="px-2 py-3 text-center">
                                                    {modeUbah ? (
                                                        <input
                                                            type="number"
                                                            min="0"
                                                            max="100"
                                                            step="any"
                                                            value={teks}
                                                            onChange={(e) => ubahSel(s, k.key, e.target.value)}
                                                            aria-label={`${k.label} ${s.nama_lengkap}`}
                                                            className={kelasInputNilai(bacaInputNilai(teks) === undefined)}
                                                        />
                                                    ) : (
                                                        <span className="text-gray-800">{tampil(s[k.key])}</span>
                                                    )}
                                                </td>
                                            );
                                        })}
                                        <td className="px-2 py-3 text-center">
                                            {modeUbah ? (
                                                <select
                                                    value={nilaiSel(s, 'predikat_perilaku')}
                                                    onChange={(e) => ubahSel(s, 'predikat_perilaku', e.target.value)}
                                                    aria-label={`Perilaku ${s.nama_lengkap}`}
                                                    className="w-16 px-1.5 py-1.5 rounded-lg border border-gray-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-400"
                                                >
                                                    <option value="">–</option>
                                                    {PREDIKAT_PERILAKU.map((p) => (
                                                        <option key={p.kode} value={p.kode}>
                                                            {p.kode}
                                                        </option>
                                                    ))}
                                                </select>
                                            ) : (
                                                <span className="font-semibold text-gray-800">{s.predikat_perilaku || '–'}</span>
                                            )}
                                        </td>
                                        <td className="px-3 py-3 text-center">
                                            <span className={`font-bold ${sedangDiisi ? 'text-gray-400' : 'text-gray-900'}`}>
                                                {tampil(s.nilai_akhir)}
                                            </span>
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
                {modeUbah && (
                    <div className="flex flex-wrap items-center gap-3">
                        {jumlahBelumDisimpan > 0 && (
                            <span className="inline-flex items-center gap-1.5 text-xs text-gray-700 border border-gray-200 rounded-full px-3 py-1.5">
                                <AlertTriangle className="w-3.5 h-3.5" /> {jumlahBelumDisimpan} nilai belum disimpan
                            </span>
                        )}
                        <button type="button" onClick={batal} className={kelasTombolGaris}>
                            Batal
                        </button>
                        <button
                            type="button"
                            onClick={() => void simpan()}
                            disabled={menyimpan || jumlahSiswaBerubah === 0}
                            className={kelasTombolUtama}
                        >
                            <Save className="w-4 h-4" />
                            {menyimpan ? 'Menyimpan...' : `Simpan Nilai (${jumlahSiswaBerubah})`}
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
