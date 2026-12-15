import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { CheckCircle2, ChevronDown, Eye, FileText, History, Pencil, Printer, Search, XCircle } from 'lucide-react';

import { pesanError } from '@/features/input-nilai/api';
import { PageLoading, Paginasi } from '@/features/input-nilai/Komponen';
import usePagination from '@/hooks/usePagination';

import { type Aktivitas, type ArsipSurat, bkApi, type Lampiran, type Pengembalian } from './api';
import { Baris, DaftarLampiranTersimpan, KartuFilter, LencanaStatus, ModalBk, SelSiswaOrtu } from './Komponen';
import {
    hitungKartuStatus,
    JENIS_PENGEMBALIAN,
    kelasKartu,
    kelasLabel,
    kelasMasukan,
    kelasTombolGaris,
    kelasTombolIkon,
    kelasTombolUtama,
    labelDari,
    labelHubungan,
    labelPendek,
    lamaHari,
    periodeBulanIni,
    periodePendek,
    STATUS_PENGEMBALIAN,
    tanggalPanjang,
    tanggalPendek,
    waktuIso,
    waktuLokal,
    WARNA_STATUS_PENGEMBALIAN,
} from './konstanta';

/** "bk": ajukan, ubah, cetak, selesai · "kepsek": tombol Tinjau untuk yang diajukan. */
export type ModePengembalian = 'bk' | 'kepsek';

const UKURAN_HALAMAN = 6;

/**
 * Kartu status, filter, dan tabel pengajuan pengembalian. Dipakai di Riwayat
 * Pengembalian (Guru BK) dan Persetujuan Pengembalian (Kepala Sekolah).
 */
export function DaftarPengembalian({
    mode,
    versi = 0,
    onLihat,
    onCetak,
    onUbah,
    onTinjau,
    onRiwayat,
}: {
    mode: ModePengembalian;
    versi?: number;
    onLihat: (id: string) => void;
    onRiwayat: (id: string) => void;
    onCetak?: (id: string) => void;
    onUbah?: (id: string) => void;
    onTinjau?: (id: string) => void;
}) {
    const kepsek = mode === 'kepsek';
    const [hasil, setHasil] = useState<Pengembalian[] | null>(null);
    const [ringkasan, setRingkasan] = useState<Record<string, number> | null>(null);
    const [periode, setPeriode] = useState(periodeBulanIni);
    const [kelas, setKelas] = useState('');
    const [status, setStatus] = useState(kepsek ? 'diajukan' : '');
    const [cari, setCari] = useState('');
    const [terbaru, setTerbaru] = useState(true);

    useEffect(() => {
        let aktif = true;
        bkApi
            .daftarPengembalian({ batas: 200 })
            .then((res) => {
                if (!aktif) return;
                setHasil(res.data);
                setRingkasan(res.ringkasan);
            })
            .catch((err: unknown) => {
                if (!aktif) return;
                toast.error(pesanError(err, 'Gagal memuat data pengembalian'));
                setHasil([]);
                setRingkasan(null);
            });
        return () => {
            aktif = false;
        };
    }, [versi]);

    const semua = useMemo(() => hasil ?? [], [hasil]);
    const daftarKelas = useMemo(() => [...new Set(semua.map((p) => p.nama_kelas).filter((k): k is string => Boolean(k)))].sort(), [semua]);

    const dasar = useMemo(() => {
        const q = cari.trim().toLowerCase();
        return semua.filter(
            (p) =>
                // yang masih diajukan selalu tampil agar tidak terlewat
                (p.status === 'diajukan' ||
                    ((!periode.dari || p.tanggal_pengajuan >= periode.dari) && (!periode.sampai || p.tanggal_pengajuan <= periode.sampai))) &&
                (!kelas || p.nama_kelas === kelas) &&
                (!q || [p.nama_siswa, p.alasan, p.nomor_surat, p.nama_orang_tua].some((v) => String(v ?? '').toLowerCase().includes(q))),
        );
    }, [semua, periode, kelas, cari]);

    const tampil = useMemo(() => {
        const list = status ? dasar.filter((p) => p.status === status) : [...dasar];
        list.sort((a, b) => {
            const x = `${a.tanggal_pengajuan} ${a.id}`;
            const y = `${b.tanggal_pengajuan} ${b.id}`;
            return terbaru ? y.localeCompare(x) : x.localeCompare(y);
        });
        return list;
    }, [dasar, status, terbaru]);
    const pg = usePagination(tampil, UKURAN_HALAMAN);

    const labelStatus = (s: string) => (kepsek && s === 'diajukan' ? 'Menunggu Persetujuan' : labelDari(STATUS_PENGEMBALIAN, s));
    // Ringkasan server dipakai bila saringan halaman sama dengan server: "diajukan" tanpa
    // kelas/pencarian, status lain juga tanpa periode (periode disaring di peramban).
    const saringanPeramban = Boolean(kelas || cari.trim());
    const adaPeriode = Boolean(periode.dari || periode.sampai);
    const hitung = hitungKartuStatus(STATUS_PENGEMBALIAN, dasar, ringkasan, (s) => !saringanPeramban && (s === 'diajukan' || !adaPeriode));

    return (
        <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                <KartuFilter label="Semua" jumlah={hitung['']!} aktif={status === ''} onKlik={() => setStatus('')} />
                {STATUS_PENGEMBALIAN.map((s) => (
                    <KartuFilter key={s.value} label={labelStatus(s.value)} jumlah={hitung[s.value]!} aktif={status === s.value} onKlik={() => setStatus(s.value)} />
                ))}
            </div>

            <div className={`${kelasKartu} px-5 py-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-[1fr_1.4fr_1fr_1.4fr] gap-4`}>
                <label className="block">
                    <span className={kelasLabel}>Kelas</span>
                    <select className={kelasMasukan} value={kelas} onChange={(e) => setKelas(e.target.value)}>
                        <option value="">Semua Kelas</option>
                        {daftarKelas.map((k) => (
                            <option key={k} value={k}>
                                {k}
                            </option>
                        ))}
                    </select>
                </label>
                <div>
                    <span className={kelasLabel}>Periode pengajuan</span>
                    <div className="flex items-center gap-2">
                        <input type="date" className={kelasMasukan} value={periode.dari} onChange={(e) => setPeriode((p) => ({ ...p, dari: e.target.value }))} aria-label="Dari tanggal" />
                        <span className="text-gray-400">–</span>
                        <input type="date" className={kelasMasukan} value={periode.sampai} onChange={(e) => setPeriode((p) => ({ ...p, sampai: e.target.value }))} aria-label="Sampai tanggal" />
                    </div>
                </div>
                <label className="block">
                    <span className={kelasLabel}>Status</span>
                    <select className={kelasMasukan} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
                        <option value="">Semua status</option>
                        {STATUS_PENGEMBALIAN.map((s) => (
                            <option key={s.value} value={s.value}>
                                {labelStatus(s.value)}
                            </option>
                        ))}
                    </select>
                </label>
                <label className="block">
                    <span className={kelasLabel}>Pencarian</span>
                    <span className="relative block">
                        <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            type="search"
                            className={`${kelasMasukan} pl-9`}
                            value={cari}
                            onChange={(e) => setCari(e.target.value)}
                            placeholder="Cari nama siswa, alasan, atau nomor surat"
                        />
                    </span>
                </label>
            </div>

            <div className={`${kelasKartu} overflow-hidden`}>
                <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-bold text-gray-900 flex items-center gap-2">
                        {kepsek ? 'Pengajuan dari Guru BK' : 'Daftar Pengembalian Siswa ke Orang Tua'}
                        <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-600">{tampil.length} data</span>
                    </h2>
                    <button type="button" onClick={() => setTerbaru((t) => !t)} className="text-sm text-gray-500 inline-flex items-center gap-1">
                        Urutkan: <span className="font-semibold text-[var(--smk-primary)]">{terbaru ? 'Terbaru' : 'Terlama'}</span>
                        <ChevronDown className="w-4 h-4 text-[var(--smk-primary)]" />
                    </button>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="bg-gray-50 text-[11px] font-semibold text-gray-600 uppercase tracking-wide">
                                <th className="px-4 py-3 text-left min-w-[200px]">Siswa &amp; Orang Tua</th>
                                <th className="px-4 py-3 text-left">Jenis</th>
                                <th className="px-4 py-3 text-left">Periode</th>
                                <th className="px-4 py-3 text-left min-w-[180px]">Alasan</th>
                                <th className="px-4 py-3 text-left">Status</th>
                                <th className="px-4 py-3 text-left">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {hasil === null ? (
                                <tr>
                                    <td colSpan={6}>
                                        <PageLoading label="Memuat data pengembalian..." />
                                    </td>
                                </tr>
                            ) : pg.items.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="py-14 text-center text-gray-400">
                                        {hasil.length ? 'Tidak ada pengajuan yang cocok dengan filter' : 'Belum ada pengajuan pengembalian'}
                                    </td>
                                </tr>
                            ) : (
                                pg.items.map((p) => (
                                    <tr key={p.id} className="hover:bg-gray-50/70">
                                        <td className="px-4 py-3">
                                            <SelSiswaOrtu nama={p.nama_siswa} kelas={p.nama_kelas} namaOrtu={p.nama_orang_tua} hubungan={p.hubungan_orang_tua} />
                                        </td>
                                        <td className="px-4 py-3 text-gray-700">{labelPendek(JENIS_PENGEMBALIAN, p.jenis)}</td>
                                        <td className="px-4 py-3 whitespace-nowrap">
                                            <div className="font-semibold text-gray-900">{periodePendek(p)}</div>
                                            <div className="text-[11px] text-gray-400">Diajukan {tanggalPendek(p.tanggal_pengajuan)}</div>
                                        </td>
                                        <td className="px-4 py-3 text-gray-700">
                                            <span className="line-clamp-1" title={p.alasan}>
                                                {p.alasan}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3">
                                            <LencanaStatus warna={WARNA_STATUS_PENGEMBALIAN[p.status]}>{labelDari(STATUS_PENGEMBALIAN, p.status)}</LencanaStatus>
                                        </td>
                                        <td className="px-4 py-3">
                                            {kepsek && p.status === 'diajukan' ? (
                                                <button type="button" onClick={() => onTinjau!(p.id)} className={`${kelasTombolUtama} py-2`}>
                                                    Tinjau
                                                </button>
                                            ) : (
                                                <div className="flex gap-1.5">
                                                    <button type="button" className={kelasTombolIkon} onClick={() => onLihat(p.id)} title="Lihat detail" aria-label="Lihat detail">
                                                        <Eye className="w-4 h-4" />
                                                    </button>
                                                    {!kepsek && ['disetujui', 'selesai'].includes(p.status) && (
                                                        <button type="button" className={kelasTombolIkon} onClick={() => onCetak!(p.id)} title="Cetak surat" aria-label="Cetak surat">
                                                            <Printer className="w-4 h-4" />
                                                        </button>
                                                    )}
                                                    <button type="button" className={kelasTombolIkon} onClick={() => onRiwayat(p.id)} title="Riwayat aktivitas" aria-label="Riwayat aktivitas">
                                                        <History className="w-4 h-4" />
                                                    </button>
                                                    {!kepsek && p.status === 'diajukan' && (
                                                        <button type="button" className={kelasTombolIkon} onClick={() => onUbah!(p.id)} title="Ubah" aria-label="Ubah">
                                                            <Pencil className="w-4 h-4" />
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
                <div className="px-5 py-4 border-t border-gray-100">
                    <Paginasi pagination={pg} label="data" />
                </div>
            </div>
        </div>
    );
}

interface IsiDetail {
    d: Pengembalian;
    lampiran: Lampiran[];
    noHp: string | null;
    arsip: ArsipSurat[];
}

/**
 * Panel samping "Detail Pengembalian Siswa": keputusan kepala sekolah, data siswa,
 * pengajuan, lampiran, dan surat yang sudah diterbitkan. Guru BK dapat menandai
 * selesai dan mencetak surat setelah disetujui.
 */
export function DetailPengembalian({
    id,
    mode = 'bk',
    onTutup,
    onCetak,
    onUbah,
    onBerubah,
}: {
    id: string;
    mode?: ModePengembalian;
    onTutup: () => void;
    onCetak?: (id: string) => void;
    onUbah?: (id: string) => void;
    onBerubah?: () => void;
}) {
    const [isi, setIsi] = useState<IsiDetail | null>(null);
    const [proses, setProses] = useState(false);
    const [versi, setVersi] = useState(0);
    const bk = mode === 'bk';

    useEffect(() => {
        let aktif = true;
        (async () => {
            try {
                const d = (await bkApi.detailPengembalian(id)).data;
                const induk = { pengembalian_id: id };
                const [lamp, profil, surat] = await Promise.all([
                    bkApi.daftarLampiran(induk).then((r) => r.data, () => []),
                    bkApi.profilSiswa(d.siswa_id).then((r) => r.data.orang_tua, () => []),
                    bk ? bkApi.daftarSurat(induk).then((r) => r.data, () => []) : Promise.resolve([]),
                ]);
                if (!aktif) return;
                setIsi({ d, lampiran: lamp, noHp: profil.find((o) => o.id === d.orang_tua_id)?.no_hp ?? null, arsip: surat });
            } catch (err) {
                if (!aktif) return;
                toast.error(pesanError(err, 'Gagal memuat detail pengembalian'));
                onTutup();
            }
        })();
        return () => {
            aktif = false;
        };
        // Dimuat ulang hanya bila id atau versi berubah
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [id, versi]);

    const tandaiSelesai = async () => {
        if (!window.confirm('Tandai pengembalian ini selesai? Status tidak dapat dikembalikan.')) return;
        setProses(true);
        try {
            await bkApi.selesaikanPengembalian(id);
            toast.success('Pengembalian ditandai selesai');
            onBerubah?.();
            setVersi((v) => v + 1);
        } catch (err) {
            toast.error(pesanError(err, 'Gagal menandai selesai'));
        } finally {
            setProses(false);
        }
    };

    const d = isi?.d;
    const hari = d ? lamaHari(d.tanggal_mulai, d.tanggal_sampai) : null;
    const bolehCetak = d ? ['disetujui', 'selesai'].includes(d.status) : false;

    return (
        <ModalBk
            samping
            onTutup={onTutup}
            judul="Detail Pengembalian Siswa"
            subjudul={d ? `${d.nama_siswa} · ${d.nama_kelas || '–'} · Diajukan ${tanggalPanjang(d.tanggal_pengajuan)}` : ''}
            kananJudul={d && <LencanaStatus warna={WARNA_STATUS_PENGEMBALIAN[d.status]}>{labelDari(STATUS_PENGEMBALIAN, d.status)}</LencanaStatus>}
            footer={
                d && (
                    <>
                        <button type="button" onClick={onTutup} className={kelasTombolGaris}>
                            Tutup
                        </button>
                        {bk && d.status === 'diajukan' && (
                            <button type="button" onClick={() => onUbah!(d.id)} className={kelasTombolGaris}>
                                <Pencil className="w-4 h-4" /> Ubah
                            </button>
                        )}
                        {bk && d.status === 'disetujui' && (
                            <button
                                type="button"
                                onClick={() => void tandaiSelesai()}
                                disabled={proses}
                                className={`${kelasTombolGaris} text-green-700 bg-green-50 border-green-200 hover:bg-green-100`}
                            >
                                Tandai Selesai
                            </button>
                        )}
                        {bk && bolehCetak && (
                            <button type="button" onClick={() => onCetak!(d.id)} className={kelasTombolUtama}>
                                <Printer className="w-4 h-4" /> Cetak Surat
                            </button>
                        )}
                    </>
                )
            }
        >
            {!isi || !d ? (
                <PageLoading label="Memuat detail..." />
            ) : (
                <div className="p-6 space-y-6">
                    {d.status === 'diajukan' && (
                        <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">Menunggu persetujuan Kepala Sekolah.</p>
                    )}
                    {d.status !== 'diajukan' && d.diputuskan_oleh && (
                        <div
                            className={`rounded-xl border px-4 py-3 text-sm ${
                                d.status === 'ditolak' ? 'bg-red-50 border-red-200 text-red-800' : 'bg-green-50 border-green-200 text-green-800'
                            }`}
                        >
                            <div className="font-semibold flex items-center gap-2">
                                {d.status === 'ditolak' ? <XCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                                {d.status === 'ditolak' ? 'Ditolak Kepala Sekolah' : 'Disetujui Kepala Sekolah'}
                            </div>
                            <div className="text-xs mt-0.5">
                                {d.nama_pemutus || '–'} · {waktuLokal(d.tanggal_keputusan)}
                            </div>
                            {d.catatan_keputusan && <div className="mt-1">Catatan: “{d.catatan_keputusan}”</div>}
                        </div>
                    )}

                    <section className="space-y-3">
                        <h3 className="font-bold text-gray-900">Data Siswa</h3>
                        <div className="grid grid-cols-2 gap-4">
                            <Baris label="Nama Siswa">{d.nama_siswa}</Baris>
                            <Baris label="Kelas · NISN">{`${d.nama_kelas || '–'} · ${d.nisn || '–'}`}</Baris>
                            <Baris label="Orang Tua / Wali Penerima">
                                {d.nama_orang_tua ? `${d.nama_orang_tua} (${labelHubungan(d.hubungan_orang_tua)})` : null}
                            </Baris>
                            <Baris label="No. HP Orang Tua">{isi.noHp}</Baris>
                        </div>
                    </section>

                    <section className="space-y-3">
                        <h3 className="font-bold text-gray-900">Pengajuan</h3>
                        <div className="grid grid-cols-2 gap-4">
                            <Baris label="Nomor Surat">{d.nomor_surat}</Baris>
                            <Baris label="Tanggal Pengajuan">{tanggalPanjang(d.tanggal_pengajuan)}</Baris>
                            <Baris label="Jenis">{labelDari(JENIS_PENGEMBALIAN, d.jenis)}</Baris>
                            <Baris label="Periode">{`${periodePendek(d)}${hari ? ` (${hari} hari)` : ''}`}</Baris>
                        </div>
                        <Baris label="Alasan">{d.alasan}</Baris>
                        <Baris label="Dasar Pertimbangan">{d.dasar_pertimbangan}</Baris>
                        <Baris label="Diajukan oleh">{d.nama_pengaju ? `${d.nama_pengaju} (Guru BK)` : null}</Baris>
                    </section>

                    <section className="space-y-3">
                        <h3 className="font-bold text-gray-900">Lampiran ({isi.lampiran.length})</h3>
                        {isi.lampiran.length ? <DaftarLampiranTersimpan lampiran={isi.lampiran} /> : <p className="text-sm text-gray-400">Belum ada lampiran</p>}
                    </section>

                    {bk && (
                        <section className="space-y-3">
                            <h3 className="font-bold text-gray-900">Surat Pengembalian</h3>
                            {isi.arsip.length ? (
                                <ul className="space-y-2">
                                    {isi.arsip.map((a) => (
                                        <li key={a.id} className="flex items-center gap-3 text-sm border border-gray-200 rounded-xl px-3 py-2">
                                            <FileText className="w-4 h-4 text-gray-500" />
                                            <div>
                                                <div className="font-semibold">{a.nomor_surat}</div>
                                                <div className="text-xs text-gray-500">Diterbitkan {waktuLokal(a.diterbitkan_pada)} · arsip read-only</div>
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="text-sm text-gray-400">{bolehCetak ? 'Belum dicetak' : 'Dapat dicetak setelah disetujui'}</p>
                            )}
                        </section>
                    )}
                </div>
            )}
        </ModalBk>
    );
}

const LABEL_KOLOM: Record<string, string> = {
    nomor_surat: 'Nomor surat',
    tanggal_pengajuan: 'Tanggal pengajuan',
    jenis: 'Jenis',
    tanggal_mulai: 'Tanggal mulai',
    tanggal_sampai: 'Tanggal sampai',
    alasan: 'Alasan',
    dasar_pertimbangan: 'Dasar pertimbangan',
    orang_tua_id: 'Orang tua',
};

const nilaiKolom = (k: string, v: unknown): string => {
    if (v === null || v === undefined || v === '') return '–';
    return k.startsWith('tanggal') ? tanggalPendek(String(v)) : String(v);
};

/** Judul, warna titik, dan keterangan tiap aksi audit log. */
export const uraikanAktivitas = (a: Aktivitas): { judul: string; warna: string; isi: string } => {
    const baru = a.data_baru ?? {};
    const lama = a.data_lama ?? {};
    switch (a.aksi) {
        case 'ajukan_pengembalian':
            return {
                judul: 'Pengajuan dibuat',
                warna: 'bg-[var(--smk-primary)]',
                isi: `Pengembalian ${String(baru.jenis ?? '')} ${periodePendek(baru)}.`.replace(/\s+/g, ' '),
            };
        case 'ubah_pengembalian':
            return {
                judul: 'Pengajuan diubah',
                warna: 'bg-amber-500',
                isi: Object.keys(baru)
                    .map((k) =>
                        ['alasan', 'dasar_pertimbangan'].includes(k)
                            ? `${LABEL_KOLOM[k]} diperbarui`
                            : `${LABEL_KOLOM[k] ?? k}: ${nilaiKolom(k, lama[k])} → ${nilaiKolom(k, baru[k])}`,
                    )
                    .join('; '),
            };
        case 'unggah_lampiran_bk': {
            const nama = String(baru.file_path ?? '').split('/').pop();
            const kb = typeof baru.ukuran === 'number' ? ` (${Math.max(1, Math.round(baru.ukuran / 1024))} KB)` : '';
            return { judul: 'Lampiran ditambahkan', warna: 'bg-gray-400', isi: `${nama}${kb}` };
        }
        case 'pengembalian_disetujui':
            return {
                judul: 'Disetujui Kepala Sekolah',
                warna: 'bg-green-500',
                isi: baru.catatan_keputusan ? `Catatan: “${String(baru.catatan_keputusan)}”` : 'Tanpa catatan.',
            };
        case 'pengembalian_ditolak':
            return { judul: 'Ditolak Kepala Sekolah', warna: 'bg-red-500', isi: `Catatan: “${String(baru.catatan_keputusan ?? '–')}”` };
        case 'terbitkan_surat_bk':
            return {
                judul: 'Surat diterbitkan',
                warna: 'bg-[var(--smk-primary)]',
                isi: `Nomor ${String(baru.nomor_surat ?? '–')}, disimpan ke arsip (tidak dapat diubah).`,
            };
        case 'pengembalian_selesai':
            return { judul: 'Ditandai selesai', warna: 'bg-blue-400', isi: 'Masa pengembalian dinyatakan selesai.' };
        default:
            return { judul: a.aksi, warna: 'bg-gray-400', isi: '' };
    }
};

/** Panel samping "Riwayat Aktivitas" dari audit log (hanya dibaca). */
export function RiwayatAktivitas({ id, onTutup }: { id: string; onTutup: () => void }) {
    const [isi, setIsi] = useState<{ d: Pengembalian; aktivitas: Aktivitas[] } | null>(null);

    useEffect(() => {
        let aktif = true;
        Promise.all([bkApi.detailPengembalian(id), bkApi.riwayatPengembalian(id)])
            .then(([d, r]) => aktif && setIsi({ d: d.data, aktivitas: r.data }))
            .catch((err: unknown) => {
                if (!aktif) return;
                toast.error(pesanError(err, 'Gagal memuat riwayat aktivitas'));
                onTutup();
            });
        return () => {
            aktif = false;
        };
        // Dimuat sekali per pembukaan
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <ModalBk
            samping
            lebar="max-w-md"
            onTutup={onTutup}
            judul="Riwayat Aktivitas"
            subjudul={isi ? `${isi.d.nama_siswa} · Pengembalian ${isi.d.jenis} ${periodePendek(isi.d)}` : ''}
            footer={
                <button type="button" onClick={onTutup} className={kelasTombolGaris}>
                    Tutup
                </button>
            }
        >
            {!isi ? (
                <PageLoading label="Memuat riwayat aktivitas..." />
            ) : (
                <div className="p-6 space-y-6">
                    {isi.aktivitas.length === 0 ? (
                        <p className="text-sm text-gray-400">Belum ada aktivitas tercatat.</p>
                    ) : (
                        <ol className="relative border-l border-gray-200 ml-1.5 space-y-5">
                            {isi.aktivitas.map((a) => {
                                const u = uraikanAktivitas(a);
                                return (
                                    <li key={a.id} className="pl-5 relative">
                                        <span className={`absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full ${u.warna}`} />
                                        <div className="text-sm font-bold text-gray-900">{u.judul}</div>
                                        <div className="text-xs text-gray-500">
                                            {a.nama_pelaku || '–'} · {waktuIso(a.waktu)}
                                        </div>
                                        {u.isi && <div className="text-sm text-gray-800 mt-0.5">{u.isi}</div>}
                                    </li>
                                );
                            })}
                        </ol>
                    )}
                    <p className="text-xs text-gray-600 bg-gray-50 border border-gray-200 rounded-xl px-4 py-3">
                        Riwayat dicatat otomatis dari audit log sistem dan tidak dapat diubah atau dihapus.
                    </p>
                </div>
            )}
        </ModalBk>
    );
}
