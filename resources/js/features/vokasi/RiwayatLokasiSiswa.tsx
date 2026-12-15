import { type ReactNode, useEffect, useState } from 'react';
import { Link } from '@inertiajs/react';
import { ArrowLeftRight, ArrowRight, Building2, CalendarDays, FileText, History, MapPin, Plus, Search, UserCheck } from 'lucide-react';
import toast from 'react-hot-toast';

import { pesanError } from '@/features/input-nilai/api';
import { PageLoading } from '@/features/input-nilai/Komponen';
import type { TahunAjaran } from '@/features/input-nilai/tipe';

import { denganTa, type KelasVokasi, type LokasiPkl, type PerpindahanPkl, urlBerkasVokasi, vokasiApi } from './api';
import { kelasKartu, useSiswaKelas } from './Komponen';
import { inisial, labelPenyetuju, periodeLokasi, tanggalPendek } from './pkl';

const kelasMasukan = 'w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-400';
const kelasLabel = 'block text-[11px] font-bold text-gray-700 uppercase tracking-wide mb-1.5';

export interface SiswaRiwayat {
    siswa_id: string;
    nama_siswa: string;
    nisn: string | null;
    kelas_id: string | null;
    nama_kelas: string | null;
}

interface Hasil {
    siswa: SiswaRiwayat;
    lokasi: LokasiPkl[];
    perpindahan: PerpindahanPkl[];
}

type ItemLinimasa = { jenis: 'penempatan' | 'aktif'; lokasi: LokasiPkl; ke: number } | { jenis: 'pindah'; p: PerpindahanPkl; nomor: number };

function KartuAngka({ label, nilai, warna = 'text-gray-900' }: { label: string; nilai: string; warna?: string }) {
    return (
        <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 min-w-[130px]">
            <div className="text-[10px] font-bold text-gray-500 uppercase">{label}</div>
            <div className={`text-xl font-bold ${warna}`}>{nilai}</div>
        </div>
    );
}

function Info({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div>
            <div className="text-[10px] font-bold text-gray-500 uppercase">{label}</div>
            <div className="text-sm font-semibold text-gray-900">{children}</div>
        </div>
    );
}

function KartuPenempatan({ lokasi, judul, aktif }: { lokasi: LokasiPkl; judul: string; aktif: boolean }) {
    return (
        <div className={`rounded-xl border px-4 py-3 ${aktif ? 'bg-green-50/60 border-green-200' : 'bg-white border-gray-200'}`}>
            <div className="flex items-start justify-between gap-3">
                <div>
                    <div className={`text-[11px] font-bold uppercase ${aktif ? 'text-green-700' : 'text-[var(--smk-primary)]'}`}>{judul}</div>
                    <div className="text-base font-bold text-gray-900">{lokasi.nama_perusahaan}</div>
                    <div className="text-xs text-gray-500">{lokasi.alamat ?? '–'}</div>
                </div>
                <span
                    className={`text-xs font-semibold px-2.5 py-1 rounded-full border whitespace-nowrap ${
                        aktif ? 'bg-green-100 border-green-200 text-green-700' : 'bg-gray-100 border-gray-200 text-gray-600'
                    }`}
                >
                    {aktif ? '● Aktif' : lokasi.status === 'dipindahkan' ? 'Selesai (Dipindahkan)' : 'Selesai'}
                </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3">
                <Info label="Periode">{periodeLokasi(lokasi, aktif)}</Info>
                <Info label="Posisi">{lokasi.posisi ?? '–'}</Info>
                <Info label="Pembimbing Industri">{lokasi.pembimbing_industri ?? '–'}</Info>
            </div>
        </div>
    );
}

function KartuPindah({ p, nomor }: { p: PerpindahanPkl; nomor: number }) {
    return (
        <div className="rounded-xl border border-amber-200 bg-amber-50/60 px-4 py-3 space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-amber-700 uppercase">
                Perpindahan #{nomor}
                <span className="inline-flex items-center gap-1 normal-case font-semibold">
                    <CalendarDays className="w-3.5 h-3.5" /> Tanggal pindah: {tanggalPendek(p.tanggal_pindah)}
                </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-gray-300 bg-white">
                    <Building2 className="w-3.5 h-3.5" /> {p.nama_perusahaan_asal}
                </span>
                <ArrowRight className="w-4 h-4 text-amber-600" />
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-blue-200 bg-white font-semibold text-[var(--smk-primary)]">
                    <Building2 className="w-3.5 h-3.5" /> {p.nama_perusahaan_tujuan}
                </span>
            </div>
            <div>
                <div className="text-[11px] font-bold text-amber-700 uppercase">Alasan Pindah</div>
                <div className="text-sm text-gray-800">{p.alasan}</div>
            </div>
            <div className="flex flex-wrap gap-4 text-xs text-amber-800">
                <span className="inline-flex items-center gap-1">
                    <UserCheck className="w-3.5 h-3.5" /> Disetujui: <b>{labelPenyetuju(p.disetujui_oleh)}</b>
                </span>
                {p.ada_dokumen && (
                    <a href={urlBerkasVokasi('perpindahan', p.id)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline">
                        <FileText className="w-3.5 h-3.5" /> Dokumen pendukung
                    </a>
                )}
                <span className="inline-flex items-center gap-1">
                    <History className="w-3.5 h-3.5" /> Dicatat {p.dicatat_pada}
                </span>
            </div>
        </div>
    );
}

const GAYA_TITIK = {
    penempatan: ['border-[var(--smk-primary)] text-[var(--smk-primary)]', Building2],
    pindah: ['border-amber-500 text-amber-600', ArrowLeftRight],
    aktif: ['border-green-500 text-green-600', MapPin],
} as const;

function Titik({ jenis }: { jenis: ItemLinimasa['jenis'] }) {
    const [gaya, Ikon] = GAYA_TITIK[jenis];
    return (
        <span className={`relative z-10 w-8 h-8 rounded-full border-2 bg-white flex items-center justify-center shrink-0 ${gaya}`}>
            <Ikon className="w-4 h-4" />
        </span>
    );
}

/** Linimasa: penempatan berurutan, perpindahan disisipkan setelah lokasi asalnya. */
export const susunLinimasa = (lokasi: LokasiPkl[], perpindahan: PerpindahanPkl[]): ItemLinimasa[] => {
    const item: ItemLinimasa[] = [];
    let nomor = 0;
    lokasi.forEach((l, i) => {
        item.push({ jenis: l.status === 'aktif' ? 'aktif' : 'penempatan', lokasi: l, ke: i + 1 });
        // Satu penempatan paling banyak menjadi asal satu perpindahan (K-21).
        const p = perpindahan.find((x) => x.lokasi_asal_id === l.id);
        if (p) {
            nomor += 1;
            item.push({ jenis: 'pindah', p, nomor });
        }
    });
    return item;
};

/**
 * Tab "Riwayat Lokasi Siswa" (Figma 05–07): kartu ringkas siswa dan linimasa penempatan
 * serta perpindahan secara kronologis.
 */
export default function RiwayatLokasiSiswa({
    kelasList,
    daftarTahunAjaran,
    tahunAjaranId,
    siswaAwal,
}: {
    kelasList: KelasVokasi[];
    daftarTahunAjaran: TahunAjaran[];
    tahunAjaranId: string;
    siswaAwal: SiswaRiwayat | null;
}) {
    const [cari, setCari] = useState(siswaAwal?.nama_siswa ?? '');
    const [kelasId, setKelasId] = useState(siswaAwal?.kelas_id ?? '');
    const [taPilih, setTaPilih] = useState(tahunAjaranId);
    const { siswa: siswaKelas } = useSiswaKelas(kelasId);
    const [pilihan, setPilihan] = useState<SiswaRiwayat[]>([]);
    const [hasil, setHasil] = useState<Hasil | null>(null);
    const [memuat, setMemuat] = useState(false);

    const tampilkanSiswa = async (siswa: SiswaRiwayat) => {
        setPilihan([]);
        setMemuat(true);
        try {
            const param = denganTa(taPilih, { siswa_id: siswa.siswa_id });
            const [lok, pin] = await Promise.all([vokasiApi.getLokasi(param), vokasiApi.getPerpindahan(param)]);
            const lokasi = [...lok.data].sort((a, b) => a.tanggal.localeCompare(b.tanggal));
            setHasil({
                siswa: { ...siswa, nama_kelas: siswa.nama_kelas ?? kelasList.find((k) => k.id === kelasId)?.nama_kelas ?? lokasi[0]?.nama_kelas ?? null },
                lokasi,
                perpindahan: pin.data,
            });
        } catch (err) {
            toast.error(pesanError(err, 'Gagal memuat riwayat lokasi'));
            setHasil(null);
        } finally {
            setMemuat(false);
        }
    };

    const tampilkan = async () => {
        const q = cari.trim().toLowerCase();
        if (!q) {
            toast.error('Ketik nama atau NISN siswa');
            return;
        }
        let kandidat: SiswaRiwayat[];
        if (kelasId) {
            kandidat = siswaKelas.map((s) => ({ siswa_id: s.id, nama_siswa: s.nama_lengkap, nisn: s.nisn, kelas_id: kelasId, nama_kelas: null }));
        } else {
            // Tanpa kelas: cari di antara siswa yang punya penempatan pada tahun ajaran ini
            try {
                const peta = new Map<string, SiswaRiwayat>();
                (await vokasiApi.getLokasi(denganTa(taPilih))).data.forEach((l) =>
                    peta.set(l.siswa_id, { siswa_id: l.siswa_id, nama_siswa: l.nama_siswa, nisn: l.nisn, kelas_id: l.kelas_id, nama_kelas: l.nama_kelas }),
                );
                kandidat = [...peta.values()];
            } catch (err) {
                toast.error(pesanError(err, 'Gagal mencari siswa'));
                return;
            }
        }
        const cocok = kandidat.filter((s) => s.nama_siswa.toLowerCase().includes(q) || (s.nisn ?? '').includes(q));
        if (!cocok.length) {
            setHasil(null);
            setPilihan([]);
            toast.error(kelasId ? 'Siswa tidak ditemukan di kelas ini' : 'Siswa tidak ditemukan. Coba pilih kelasnya.');
            return;
        }
        const persis = cocok.find((s) => s.nama_siswa.toLowerCase() === q);
        if (persis || cocok.length === 1) {
            await tampilkanSiswa(persis ?? cocok[0]!);
            return;
        }
        setHasil(null);
        setPilihan(cocok.slice(0, 12));
    };

    // Muat otomatis bila dibuka dari tombol "Lihat Riwayat"/"Riwayat"
    useEffect(() => {
        if (siswaAwal) void tampilkanSiswa(siswaAwal);
        // Hanya sekali saat dibuka
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const linimasa = hasil ? susunLinimasa(hasil.lokasi, hasil.perpindahan) : [];
    const aktif = hasil?.lokasi.filter((l) => l.status === 'aktif').at(-1);

    return (
        <div className="space-y-5">
            <div className={`${kelasKartu} px-5 py-4 grid grid-cols-1 md:grid-cols-[2fr_1fr_1fr_auto] gap-4 items-end`}>
                <label className="block">
                    <span className={kelasLabel}>Cari Siswa</span>
                    <span className="relative block">
                        <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            aria-label="Cari siswa riwayat"
                            className={`${kelasMasukan} pl-9`}
                            value={cari}
                            onChange={(e) => setCari(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') void tampilkan();
                            }}
                            list="saran-siswa-pkl"
                            placeholder="Nama atau NISN siswa"
                        />
                        <datalist id="saran-siswa-pkl">
                            {siswaKelas.map((s) => (
                                <option key={s.id} value={s.nama_lengkap} />
                            ))}
                        </datalist>
                    </span>
                </label>
                <label className="block">
                    <span className={kelasLabel}>Kelas</span>
                    <select aria-label="Kelas riwayat" className={kelasMasukan} value={kelasId} onChange={(e) => setKelasId(e.target.value)}>
                        <option value="">Semua kelas</option>
                        {kelasList.map((k) => (
                            <option key={k.id} value={k.id}>
                                {k.nama_kelas}
                            </option>
                        ))}
                    </select>
                </label>
                <label className="block">
                    <span className={kelasLabel}>Tahun Ajaran</span>
                    <select aria-label="Tahun ajaran riwayat" className={kelasMasukan} value={taPilih} onChange={(e) => setTaPilih(e.target.value)}>
                        {daftarTahunAjaran.map((t) => (
                            <option key={t.id} value={t.id}>
                                {t.label}
                                {t.is_active ? ' (aktif)' : ''}
                            </option>
                        ))}
                    </select>
                </label>
                <button
                    type="button"
                    onClick={() => void tampilkan()}
                    disabled={memuat}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-[var(--smk-primary)] hover:bg-[var(--smk-primary-dark)] disabled:opacity-60"
                >
                    <Search className="w-4 h-4" /> Tampilkan
                </button>
            </div>

            {pilihan.length > 0 && (
                <div className={`${kelasKartu} px-5 py-4`}>
                    <p className="text-sm text-gray-600 mb-3">Ditemukan {pilihan.length} siswa. Pilih salah satu:</p>
                    <div className="flex flex-wrap gap-2">
                        {pilihan.map((s) => (
                            <button
                                key={s.siswa_id}
                                type="button"
                                onClick={() => void tampilkanSiswa(s)}
                                className="px-3 py-1.5 rounded-lg border border-gray-200 text-sm hover:bg-blue-50 hover:border-blue-200"
                            >
                                {s.nama_siswa} <span className="text-xs text-gray-400">{s.nisn}</span>
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {memuat && (
                <div className={kelasKartu}>
                    <PageLoading label="Memuat riwayat lokasi..." />
                </div>
            )}

            {!memuat && !hasil && !pilihan.length && (
                <div className={`${kelasKartu} py-14 text-center text-gray-400 text-sm`}>Cari siswa lalu klik Tampilkan untuk melihat riwayat lokasi PKL-nya.</div>
            )}

            {!memuat && hasil && (
                <>
                    <div className={`${kelasKartu} px-5 py-4 flex flex-wrap items-center gap-4`}>
                        <span className="w-12 h-12 rounded-full bg-blue-50 text-[var(--smk-primary)] font-bold flex items-center justify-center">{inisial(hasil.siswa.nama_siswa)}</span>
                        <div className="flex-1 min-w-[180px]">
                            <div className="text-lg font-bold text-gray-900">{hasil.siswa.nama_siswa}</div>
                            <div className="text-xs text-gray-500">
                                NISN {hasil.siswa.nisn ?? '–'} · {hasil.siswa.nama_kelas ?? '–'}
                            </div>
                        </div>
                        <KartuAngka label="Total Penempatan" nilai={`${hasil.lokasi.length} Lokasi`} />
                        <KartuAngka
                            label="Total Perpindahan"
                            nilai={hasil.lokasi.length ? `${hasil.perpindahan.length}× Pindah` : '—'}
                            warna={hasil.perpindahan.length ? 'text-amber-600' : 'text-gray-900'}
                        />
                        {aktif ? (
                            <div className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 min-w-[200px]">
                                <div className="text-[11px] font-semibold text-green-700">● Lokasi PKL Aktif Saat Ini</div>
                                <div className="text-base font-bold text-gray-900">{aktif.nama_perusahaan}</div>
                                <div className="text-xs text-gray-500">
                                    Sejak {tanggalPendek(aktif.tanggal)}
                                    {aktif.posisi ? ` · ${aktif.posisi}` : ''}
                                </div>
                            </div>
                        ) : (
                            <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 min-w-[200px]">
                                <div className="text-[11px] font-semibold text-gray-500">● {hasil.lokasi.length ? 'Tidak Ada Lokasi Aktif' : 'Belum Ada Penempatan'}</div>
                                <div className="text-base font-bold text-gray-900">{hasil.lokasi.length ? 'PKL sudah selesai' : 'Belum memiliki lokasi PKL'}</div>
                            </div>
                        )}
                    </div>

                    <div className={`${kelasKartu} px-5 py-5`}>
                        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                            <div>
                                <h3 className="font-bold text-gray-900">Linimasa Lokasi PKL</h3>
                                <p className="text-xs text-gray-500">Urutan kronologis dari penempatan pertama hingga terbaru</p>
                            </div>
                            <div className="flex gap-4 text-xs text-gray-600">
                                <span className="inline-flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-[var(--smk-primary)]" /> Penempatan
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-amber-500" /> Perpindahan
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-green-500" /> Lokasi aktif
                                </span>
                            </div>
                        </div>

                        {!hasil.lokasi.length ? (
                            <div className="rounded-2xl border-2 border-dashed border-gray-200 py-12 text-center">
                                <span className="w-12 h-12 mx-auto rounded-full bg-blue-50 text-[var(--smk-primary)] flex items-center justify-center mb-3">
                                    <MapPin className="w-6 h-6" />
                                </span>
                                <h4 className="font-bold text-gray-900">Siswa belum memiliki penempatan PKL</h4>
                                <p className="text-sm text-gray-500 mt-1 max-w-md mx-auto">
                                    Riwayat lokasi akan tampil setelah Koordinator PKL menginput lokasi PKL siswa pada menu Pelaporan Lokasi PKL.
                                </p>
                                <Link
                                    href="/vokasi/lokasi-pkl"
                                    className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-[var(--smk-primary)] hover:bg-[var(--smk-primary-dark)]"
                                >
                                    <Plus className="w-4 h-4" /> Input Lokasi PKL
                                </Link>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {!hasil.perpindahan.length && (
                                    <div className="rounded-2xl border-2 border-dashed border-gray-200 py-8 text-center">
                                        <span className="w-10 h-10 mx-auto rounded-full bg-blue-50 text-[var(--smk-primary)] flex items-center justify-center mb-2">
                                            <History className="w-5 h-5" />
                                        </span>
                                        <h4 className="font-bold text-gray-900">Belum ada riwayat perpindahan</h4>
                                        <p className="text-sm text-gray-500">Siswa menjalani PKL di {hasil.lokasi.length} lokasi tanpa riwayat perpindahan.</p>
                                    </div>
                                )}
                                <div className="relative">
                                    <span className="absolute left-4 top-4 bottom-4 w-px bg-gray-200" aria-hidden="true" />
                                    <div className="space-y-4">
                                        {linimasa.map((it) => (
                                            <div key={it.jenis === 'pindah' ? `p-${it.p.id}` : `l-${it.lokasi.id}`} className="flex gap-3">
                                                <Titik jenis={it.jenis} />
                                                <div className="flex-1">
                                                    {it.jenis === 'pindah' ? (
                                                        <KartuPindah p={it.p} nomor={it.nomor} />
                                                    ) : (
                                                        <KartuPenempatan
                                                            lokasi={it.lokasi}
                                                            aktif={it.jenis === 'aktif'}
                                                            judul={
                                                                it.jenis === 'aktif'
                                                                    ? `Lokasi aktif saat ini${hasil.lokasi.length === 1 ? ' · Penempatan tunggal' : ''}`
                                                                    : it.ke === 1
                                                                      ? 'Penempatan awal'
                                                                      : `Penempatan ke-${it.ke}`
                                                            }
                                                        />
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </>
            )}
        </div>
    );
}
