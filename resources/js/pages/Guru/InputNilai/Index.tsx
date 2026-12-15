import { useCallback, useEffect, useState } from 'react';
import { Head } from '@inertiajs/react';
import toast from 'react-hot-toast';
import * as XLSX from 'xlsx';
import { AlertTriangle, ArrowLeft, CalendarCheck, Check, CircleCheck, GraduationCap, Scale, TrendingUp, Users } from 'lucide-react';

import { inputNilaiApi, pesanError } from '@/features/input-nilai/api';
import { kelasPilihan, kelasTombolGaris, kelasTombolUtama } from '@/features/input-nilai/gaya';
import { KartuStat, PageLoading } from '@/features/input-nilai/Komponen';
import {
    hitungStatistik,
    KKM,
    KOMPONEN_BOBOT,
    KOMPONEN_NILAI,
    labelSemester,
    namaFileAman,
    semesterBerjalan,
    tampil,
} from '@/features/input-nilai/konstanta';
import MenuAksi from '@/features/input-nilai/MenuAksi';
import ModalKonversiPerilaku from '@/features/input-nilai/ModalKonversiPerilaku';
import ModalTambahHarian from '@/features/input-nilai/ModalTambahHarian';
import PengaturanBobot from '@/features/input-nilai/PengaturanBobot';
import TabNilaiAkademik from '@/features/input-nilai/TabNilaiAkademik';
import TabPenilaianHarian from '@/features/input-nilai/TabPenilaianHarian';
import TampilanRiwayat from '@/features/input-nilai/TampilanRiwayat';
import type { Pengampu, PenilaianHarian, TabelNilai } from '@/features/input-nilai/tipe';
import AppLayout from '@/layouts/AppLayout';

/**
 * Halaman Input & Kelola Nilai guru mapel (Sprint 4, PB-05), dipindahkan apa adanya dari sistem lama.
 * Desain: Figma "fitur guru mapel - input nilai & Rekap". API: `/guru/nilai/*`. Aturan nilai: K-01 s.d. K-05.
 *
 * - Tab Input Nilai: sub-tab Nilai Akademik dan Penilaian Harian
 * - Tab Rekap: statistik dan distribusi predikat
 * - Tampilan Riwayat (tombol Riwayat di Daftar Nilai)
 */
export default function InputNilaiIndex({ semesterInput = semesterBerjalan() }: { semesterInput?: string }) {
    const [daftarPengampu, setDaftarPengampu] = useState<Pengampu[]>([]);
    const [memuatAwal, setMemuatAwal] = useState(true);

    const [tab, setTab] = useState<'input' | 'rekap'>('input');
    const [lihatRiwayat, setLihatRiwayat] = useState(false);
    const [subTab, setSubTab] = useState<'akademik' | 'harian'>('akademik');

    const [pilihMapel, setPilihMapel] = useState('');
    const [mapelAktif, setMapelAktif] = useState('');
    const [data, setData] = useState<TabelNilai | null>(null);
    const [memuatTabel, setMemuatTabel] = useState(false);
    const [versi, setVersi] = useState(0);

    const [bukaBobot, setBukaBobot] = useState(false);
    const [modal, setModal] = useState<'konversi' | 'harian' | null>(null);
    const [harianDiubah, setHarianDiubah] = useState<PenilaianHarian | null>(null); // AC-05-06

    useEffect(() => {
        inputNilaiApi
            .getPengampu()
            .then((res) => setDaftarPengampu(res.data))
            .catch((err: unknown) => toast.error(pesanError(err, 'Gagal memuat mapel dan kelas yang diampu')))
            .finally(() => setMemuatAwal(false));
    }, []);

    const muatTabel = useCallback(
        async (mapelId: string, tampilkanLoading = false) => {
            if (tampilkanLoading) setMemuatTabel(true);
            try {
                const res = await inputNilaiApi.getTabelNilai(mapelId, { semester: semesterInput });
                setData(res.data);
                setVersi((v) => v + 1);
            } catch (err) {
                toast.error(pesanError(err, 'Gagal memuat tabel nilai'));
                if (tampilkanLoading) setData(null);
            } finally {
                if (tampilkanLoading) setMemuatTabel(false);
            }
        },
        [semesterInput],
    );

    const muatUlang = useCallback(() => void muatTabel(mapelAktif), [muatTabel, mapelAktif]);

    const cari = () => {
        if (!pilihMapel) {
            toast.error('Pilih mapel & kelas terlebih dahulu');
            return;
        }
        setMapelAktif(pilihMapel);
        void muatTabel(pilihMapel, true);
    };

    const reset = () => {
        setPilihMapel('');
        setMapelAktif('');
        setData(null);
        setBukaBobot(false);
    };

    const pengampuPilih = daftarPengampu.find((p) => p.mapel_id === pilihMapel);
    const tahunAjaran = data?.pengampu.tahun_ajaran ?? daftarPengampu[0]?.tahun_ajaran ?? '';
    const totalBobot = data ? KOMPONEN_BOBOT.reduce((j, k) => j + data.bobot[k.key], 0) : null;
    const kkm = data?.pengampu.kkm ?? KKM;
    const stat = hitungStatistik(data?.siswa, kkm);

    const ekspor = () => {
        if (!data || data.siswa.length === 0) {
            toast.error('Tidak ada data untuk diekspor');
            return;
        }
        const baris = data.siswa.map((s, i) => {
            const r: Record<string, string | number> = { No: i + 1, 'Nama Siswa': s.nama_lengkap, NISN: s.nisn ?? '', Harian: s.rata_harian ?? '' };
            KOMPONEN_NILAI.forEach((k) => {
                r[k.label] = s[k.key] ?? '';
            });
            r.Perilaku = s.predikat_perilaku ?? '';
            r['Nilai Akhir'] = s.nilai_akhir ?? '';
            return r;
        });
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(baris), 'Input Nilai');
        XLSX.writeFile(
            wb,
            `Nilai_${namaFileAman(data.pengampu.nama_kelas)}_${namaFileAman(data.pengampu.nama_mapel)}_${data.semester}.xlsx`,
        );
    };

    const navTab = (
        <div className="px-4 md:px-6 mt-3 flex gap-1">
            {(
                [
                    { kunci: 'akademik', label: 'Nilai Akademik', Ikon: GraduationCap },
                    { kunci: 'harian', label: 'Penilaian Harian', Ikon: CalendarCheck },
                ] as const
            ).map(({ kunci, label, Ikon }) => (
                <button
                    key={kunci}
                    type="button"
                    onClick={() => setSubTab(kunci)}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm border-b-2 transition-colors ${
                        subTab === kunci
                            ? 'border-[var(--smk-primary)] text-[var(--smk-primary)] font-semibold bg-blue-50/60'
                            : 'border-transparent text-gray-500 hover:text-gray-700'
                    }`}
                >
                    <Ikon className="w-4 h-4" /> {label}
                </button>
            ))}
        </div>
    );

    const nomorBerikut = data && data.penilaian_harian.length ? Math.max(...data.penilaian_harian.map((p) => p.urutan)) + 1 : 1;

    return (
        <AppLayout>
            <Head title="Input & Kelola Nilai" />
            {memuatAwal ? (
                <div className="w-full bg-white rounded-xl shadow-sm border border-gray-200">
                    <PageLoading label="Memuat halaman Input Nilai..." />
                </div>
            ) : (
                <div className="w-full space-y-4">
                    {/* Kartu judul */}
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 px-4 md:px-6 py-5">
                        <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
                            <div className="flex items-start gap-3">
                                <div className="w-1 h-7 bg-[var(--smk-primary)] rounded-full mt-0.5" />
                                <div>
                                    <h1 className="text-xl font-bold text-gray-900">Input &amp; Kelola Nilai</h1>
                                    <p className="text-xs text-gray-500 mt-0.5">
                                        {tahunAjaran && `Tahun Ajar ${tahunAjaran} (aktif) · `}Semester {labelSemester(semesterInput)}
                                    </p>
                                </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                {tab === 'input' && !lihatRiwayat && (
                                    <button
                                        type="button"
                                        onClick={() => (data ? setBukaBobot((b) => !b) : toast.error('Pilih mapel & kelas, lalu klik CARI'))}
                                        className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border transition-colors ${
                                            bukaBobot
                                                ? 'bg-amber-50 border-amber-300 text-amber-800'
                                                : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
                                        }`}
                                    >
                                        <Scale className="w-4 h-4 text-amber-600" /> Atur Bobot
                                        {totalBobot !== null && (
                                            <span className="text-xs px-2 py-0.5 rounded-full bg-white border border-amber-200 text-gray-700">
                                                {totalBobot}%
                                            </span>
                                        )}
                                    </button>
                                )}
                                <MenuAksi
                                    onExport={ekspor}
                                    exportDisabled={!data}
                                    onImportUnavailable={() => toast('Impor Excel belum tersedia. Isi nilai lewat tabel.')}
                                />
                            </div>
                        </div>

                        {bukaBobot && data && tab === 'input' && !lihatRiwayat && (
                            <PengaturanBobot
                                key={`bobot-${versi}`}
                                mapelId={data.pengampu.mapel_id}
                                semester={data.semester}
                                bobotAwal={data.bobot}
                                onTersimpan={muatUlang}
                                onBukaKonversi={() => setModal('konversi')}
                            />
                        )}

                        <div className="flex gap-2">
                            {(
                                [
                                    { kunci: 'input', label: 'Input Nilai' },
                                    { kunci: 'rekap', label: 'Rekap' },
                                ] as const
                            ).map((t) => (
                                <button
                                    key={t.kunci}
                                    type="button"
                                    onClick={() => {
                                        setTab(t.kunci);
                                        setLihatRiwayat(false);
                                    }}
                                    className={`px-5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                                        tab === t.kunci && !lihatRiwayat
                                            ? 'bg-[var(--smk-primary)] text-white'
                                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                    }`}
                                >
                                    {t.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Rekap */}
                    {tab === 'rekap' && !lihatRiwayat && (
                        <TampilanRiwayat
                            key="rekap"
                            mode="rekap"
                            daftarPengampu={daftarPengampu}
                            mapelAwal={mapelAktif}
                            semesterAwal={semesterInput}
                        />
                    )}

                    {/* Riwayat */}
                    {lihatRiwayat && (
                        <>
                            <button
                                type="button"
                                onClick={() => setLihatRiwayat(false)}
                                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--smk-primary)] hover:underline"
                            >
                                <ArrowLeft className="w-4 h-4" /> Kembali ke Input Nilai
                            </button>
                            <TampilanRiwayat
                                key="riwayat"
                                mode="riwayat"
                                daftarPengampu={daftarPengampu}
                                mapelAwal={mapelAktif}
                                semesterAwal={semesterInput}
                            />
                        </>
                    )}

                    {/* Input Nilai */}
                    {tab === 'input' && !lihatRiwayat && (
                        <>
                            <div className="bg-white rounded-2xl shadow-sm border border-gray-200 px-4 md:px-6 py-4">
                                {daftarPengampu.length === 0 ? (
                                    <p className="text-sm text-gray-500 py-2">
                                        Belum ada mapel yang ditugaskan ke akun Anda. Hubungi Tata Usaha untuk penugasan mapel dan kelas.
                                    </p>
                                ) : (
                                    <div className="flex flex-wrap gap-3 items-end">
                                        <label className="block w-full sm:w-60">
                                            <span className="block text-xs font-semibold text-gray-700 uppercase mb-1.5">
                                                Mapel &amp; Kelas
                                            </span>
                                            <select
                                                value={pilihMapel}
                                                onChange={(e) => setPilihMapel(e.target.value)}
                                                aria-label="Mapel & Kelas"
                                                className={kelasPilihan}
                                            >
                                                <option value="">-- Pilih Mapel &amp; Kelas --</option>
                                                {daftarPengampu.map((p) => (
                                                    <option key={p.mapel_id} value={p.mapel_id}>
                                                        {p.nama_mapel} — {p.nama_kelas}
                                                    </option>
                                                ))}
                                            </select>
                                        </label>
                                        <label className="block w-full sm:w-60">
                                            <span className="block text-xs font-semibold text-gray-700 uppercase mb-1.5">Kelas</span>
                                            <input
                                                type="text"
                                                readOnly
                                                value={pengampuPilih?.nama_kelas ?? ''}
                                                placeholder="-- Kelas otomatis --"
                                                aria-label="Kelas otomatis"
                                                className={`${kelasPilihan} bg-gray-50`}
                                            />
                                        </label>
                                        <button type="button" onClick={cari} disabled={memuatTabel} className={`${kelasTombolUtama} px-6`}>
                                            {memuatTabel ? '...' : 'CARI'}
                                        </button>
                                        <button type="button" onClick={reset} className={`${kelasTombolGaris} px-6`}>
                                            RESET
                                        </button>
                                    </div>
                                )}
                            </div>

                            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
                                <KartuStat ikon={Users} label="Jumlah Siswa" nilai={data ? stat.jumlahSiswa : '–'} />
                                <KartuStat
                                    ikon={CircleCheck}
                                    label="Sudah Dinilai"
                                    nilai={data ? `${stat.jumlahDinilai} / ${stat.jumlahSiswa}` : '–'}
                                />
                                <KartuStat
                                    ikon={TrendingUp}
                                    label="Rata-rata Kelas"
                                    nilai={tampil(stat.rataRata)}
                                    warna="text-[var(--smk-primary)]"
                                />
                                <KartuStat ikon={Check} label={`Tuntas (KKM ${kkm})`} nilai={data ? stat.jumlahTuntas : '–'} />
                                <KartuStat ikon={AlertTriangle} label="Perlu Remedial" nilai={data ? stat.jumlahRemedial : '–'} />
                            </div>

                            {memuatTabel ? (
                                <div className="bg-white rounded-2xl shadow-sm border border-gray-200">
                                    <PageLoading label="Memuat tabel nilai..." />
                                </div>
                            ) : !data ? (
                                <div className="bg-white rounded-2xl shadow-sm border border-gray-200 py-16 text-center text-gray-400">
                                    <div className="text-5xl mb-3">📋</div>
                                    <p>Pilih mapel &amp; kelas, lalu klik CARI</p>
                                </div>
                            ) : subTab === 'akademik' ? (
                                <TabNilaiAkademik
                                    key={`akademik-${versi}`}
                                    data={data}
                                    navTab={navTab}
                                    onMuatUlang={muatUlang}
                                    onBukaRiwayat={() => setLihatRiwayat(true)}
                                    onBukaKonversi={() => setModal('konversi')}
                                />
                            ) : (
                                <TabPenilaianHarian
                                    key={`harian-${versi}`}
                                    data={data}
                                    navTab={navTab}
                                    onMuatUlang={muatUlang}
                                    onTambah={() => {
                                        setHarianDiubah(null);
                                        setModal('harian');
                                    }}
                                    onUbah={(p) => {
                                        setHarianDiubah(p);
                                        setModal('harian');
                                    }}
                                />
                            )}
                        </>
                    )}

                    {data && modal === 'konversi' && (
                        <ModalKonversiPerilaku
                            onTutup={() => setModal(null)}
                            mapelId={data.pengampu.mapel_id}
                            konversiAwal={data.konversi_perilaku}
                            onTersimpan={muatUlang}
                        />
                    )}
                    {data && modal === 'harian' && (
                        <ModalTambahHarian
                            onTutup={() => {
                                setModal(null);
                                setHarianDiubah(null);
                            }}
                            mapelId={data.pengampu.mapel_id}
                            semester={data.semester}
                            penilaian={harianDiubah}
                            subjudul={
                                harianDiubah
                                    ? `${data.pengampu.nama_kelas} · ${data.pengampu.nama_mapel} · ${harianDiubah.kode}`
                                    : `${data.pengampu.nama_kelas} · ${data.pengampu.nama_mapel} · Penilaian ke-${nomorBerikut}`
                            }
                            onTersimpan={muatUlang}
                        />
                    )}
                </div>
            )}
        </AppLayout>
    );
}
