import { useEffect, useMemo, useState } from 'react';
import { Head, router } from '@inertiajs/react';
import toast from 'react-hot-toast';
import { ChevronDown, Eye, History, Pencil, Plus, Printer, Search } from 'lucide-react';

import { type ArsipSurat, bkApi, type Lampiran, type Pemanggilan } from '@/features/bk/api';
import { Baris, DaftarLampiranTersimpan, KartuFilter, KepalaHalaman, LencanaStatus, ModalBk, SelSiswaOrtu } from '@/features/bk/Komponen';
import {
    hariTanggal,
    hitungKartuStatus,
    kelasKartu,
    kelasLabel,
    kelasMasukan,
    kelasTombolGaris,
    kelasTombolIkon,
    kelasTombolUtama,
    labelDari,
    labelHubungan,
    labelKategori,
    periodeBulanIni,
    STATUS_PANGGILAN,
    tanggalPanjang,
    tanggalPendek,
    waktuLokal,
} from '@/features/bk/konstanta';
import { ModalSurat } from '@/features/bk/Surat';
import { pesanError } from '@/features/input-nilai/api';
import { PageLoading, Paginasi } from '@/features/input-nilai/Komponen';
import usePagination from '@/hooks/usePagination';
import AppLayout from '@/layouts/AppLayout';

const UKURAN_HALAMAN = 6;

/** Modal detail satu pemanggilan: data, hasil pertemuan, lampiran, dan surat yang sudah diterbitkan. */
function DetailPemanggilan({
    id,
    onTutup,
    onCetak,
    onUbah,
}: {
    id: string;
    onTutup: () => void;
    onCetak: (id: string) => void;
    onUbah: (id: string) => void;
}) {
    const [isi, setIsi] = useState<{ d: Pemanggilan; lampiran: Lampiran[]; arsip: ArsipSurat[] } | null>(null);

    useEffect(() => {
        let aktif = true;
        const induk = { pemanggilan_id: id };
        Promise.all([
            bkApi.detailPemanggilan(id),
            bkApi.daftarLampiran(induk).then((r) => r.data, () => []),
            bkApi.daftarSurat(induk).then((r) => r.data, () => []),
        ])
            .then(([d, lampiran, arsip]) => aktif && setIsi({ d: d.data, lampiran, arsip }))
            .catch((err: unknown) => {
                if (!aktif) return;
                toast.error(pesanError(err, 'Gagal memuat detail pemanggilan'));
                onTutup();
            });
        return () => {
            aktif = false;
        };
        // Dimuat sekali per pembukaan
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const d = isi?.d;
    return (
        <ModalBk
            onTutup={onTutup}
            judul="Detail Pemanggilan Orang Tua"
            subjudul={d ? `${d.nama_siswa} · ${d.nama_kelas || '–'}` : ''}
            lebar="max-w-2xl"
            footer={
                d && (
                    <>
                        <button type="button" onClick={onTutup} className={kelasTombolGaris}>
                            Tutup
                        </button>
                        <button type="button" onClick={() => onCetak(d.id)} className={kelasTombolGaris}>
                            <Printer className="w-4 h-4" /> Cetak Surat
                        </button>
                        {d.status !== 'selesai' && (
                            <button type="button" onClick={() => onUbah(d.id)} className={kelasTombolUtama}>
                                <Pencil className="w-4 h-4" /> Ubah
                            </button>
                        )}
                    </>
                )
            }
        >
            {!isi || !d ? (
                <PageLoading label="Memuat detail..." />
            ) : (
                <div className="p-6 space-y-5">
                    <div className="flex items-center gap-2">
                        <LencanaStatus>{labelDari(STATUS_PANGGILAN, d.status)}</LencanaStatus>
                        <span className="text-xs text-gray-500">Dibuat oleh {d.nama_pembuat || '–'}</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Baris label="Nomor Surat">{d.nomor_surat}</Baris>
                        <Baris label="Tanggal Surat">{d.tanggal_surat ? tanggalPanjang(d.tanggal_surat) : null}</Baris>
                        <Baris label="Jadwal Panggilan">
                            {`${hariTanggal(d.tanggal_panggilan)}${d.jam ? ` · ${d.jam} WIB` : ''}${d.tempat ? ` · ${d.tempat}` : ''}`}
                        </Baris>
                        <Baris label="Kategori">{labelKategori(d.kategori)}</Baris>
                        <Baris label="Orang Tua / Wali">
                            {d.nama_orang_tua ? `${d.nama_orang_tua} (${labelHubungan(d.hubungan_orang_tua)})` : null}
                        </Baris>
                    </div>
                    <Baris label="Alasan Pemanggilan">{d.alasan}</Baris>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <Baris label="Hasil Pertemuan">{d.hasil_pertemuan}</Baris>
                        <Baris label="Kesepakatan">{d.kesepakatan}</Baris>
                        <Baris label="Tindak Lanjut">{d.tindak_lanjut}</Baris>
                    </div>
                    <div>
                        <div className="text-xs text-gray-500 mb-2">Lampiran</div>
                        {isi.lampiran.length ? <DaftarLampiranTersimpan lampiran={isi.lampiran} /> : <p className="text-sm text-gray-400">Belum ada lampiran</p>}
                    </div>
                    <div>
                        <div className="text-xs text-gray-500 mb-2">Surat yang sudah diterbitkan</div>
                        {isi.arsip.length ? (
                            <ul className="text-sm space-y-1">
                                {isi.arsip.map((a) => (
                                    <li key={a.id} className="flex justify-between gap-3 border border-gray-200 rounded-xl px-3 py-2">
                                        <span>
                                            {a.nomor_surat} · {tanggalPanjang(a.tanggal_surat)}
                                        </span>
                                        <span className="text-xs text-gray-500">diterbitkan {waktuLokal(a.diterbitkan_pada)}</span>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="text-sm text-gray-400">Belum ada surat yang dicetak</p>
                        )}
                    </div>
                </div>
            )}
        </ModalBk>
    );
}

/** Riwayat Pemanggilan Orang Tua. Data diambil per periode; kelas, status, pencarian, dan urutan disaring di peramban. */
export default function BkPemanggilanRiwayat() {
    const [periode, setPeriode] = useState(periodeBulanIni);
    const [versi, setVersi] = useState(0);
    const kunci = `${periode.dari}|${periode.sampai}|${versi}`;
    const [hasil, setHasil] = useState<{ kunci: string | null; data: Pemanggilan[]; ringkasan: Record<string, number> | null }>({
        kunci: null,
        data: [],
        ringkasan: null,
    });
    const memuat = hasil.kunci !== kunci;

    const [kelas, setKelas] = useState('');
    const [status, setStatus] = useState('');
    const [cari, setCari] = useState('');
    const [terbaru, setTerbaru] = useState(true);
    const [detailId, setDetailId] = useState<string | null>(null);
    const [suratId, setSuratId] = useState<string | null>(null);

    useEffect(() => {
        let aktif = true;
        bkApi
            .daftarPemanggilan({ dari: periode.dari || undefined, sampai: periode.sampai || undefined, batas: 200 })
            .then((res) => aktif && setHasil({ kunci, data: res.data, ringkasan: res.ringkasan }))
            .catch((err: unknown) => {
                if (!aktif) return;
                toast.error(pesanError(err, 'Gagal memuat riwayat pemanggilan'));
                setHasil({ kunci, data: [], ringkasan: null });
            });
        return () => {
            aktif = false;
        };
    }, [kunci, periode.dari, periode.sampai]);

    const daftarKelas = useMemo(() => [...new Set(hasil.data.map((p) => p.nama_kelas).filter((k): k is string => Boolean(k)))].sort(), [hasil.data]);

    const dasar = useMemo(() => {
        const q = cari.trim().toLowerCase();
        return hasil.data.filter(
            (p) =>
                (!kelas || p.nama_kelas === kelas) &&
                (!q || [p.nama_siswa, p.alasan, p.nomor_surat, p.nama_orang_tua, p.nisn].some((v) => String(v ?? '').toLowerCase().includes(q))),
        );
    }, [hasil.data, kelas, cari]);

    // Kartu status memakai ringkasan server; bila kelas/pencarian dipakai, dihitung dari baris.
    const saringanPeramban = Boolean(kelas || cari.trim());
    const hitung = hitungKartuStatus(STATUS_PANGGILAN, dasar, hasil.ringkasan, () => !saringanPeramban);

    const tampil = useMemo(() => {
        const list = status ? dasar.filter((p) => p.status === status) : [...dasar];
        list.sort((a, b) => {
            const x = `${a.tanggal_panggilan} ${a.id}`;
            const y = `${b.tanggal_panggilan} ${b.id}`;
            return terbaru ? y.localeCompare(x) : x.localeCompare(y);
        });
        return list;
    }, [dasar, status, terbaru]);
    const pg = usePagination(tampil, UKURAN_HALAMAN);

    const ubah = (id: string) => router.visit(`/bk/pemanggilan?id=${id}`);

    return (
        <AppLayout>
            <Head title="Riwayat Pemanggilan Orang Tua" />
            <div className="w-full space-y-5">
                <KepalaHalaman
                    ikon={History}
                    judul="Riwayat Pemanggilan Orang Tua"
                    subjudul="Seluruh catatan surat panggilan, kehadiran, dan hasil pertemuan."
                    catatanRahasia={false}
                    kanan={
                        <button type="button" onClick={() => router.visit('/bk/pemanggilan')} className={kelasTombolUtama}>
                            <Plus className="w-4 h-4" /> Buat Pemanggilan
                        </button>
                    }
                />

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    <KartuFilter label="Semua" jumlah={hitung['']!} aktif={status === ''} onKlik={() => setStatus('')} />
                    {STATUS_PANGGILAN.map((s) => (
                        <KartuFilter key={s.value} label={s.label} jumlah={hitung[s.value]!} aktif={status === s.value} onKlik={() => setStatus(s.value)} />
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
                        <span className={kelasLabel}>Periode</span>
                        <div className="flex items-center gap-2">
                            <input type="date" className={kelasMasukan} value={periode.dari} onChange={(e) => setPeriode((p) => ({ ...p, dari: e.target.value }))} aria-label="Dari tanggal" />
                            <span className="text-gray-400">–</span>
                            <input type="date" className={kelasMasukan} value={periode.sampai} onChange={(e) => setPeriode((p) => ({ ...p, sampai: e.target.value }))} aria-label="Sampai tanggal" />
                        </div>
                    </div>
                    <label className="block">
                        <span className={kelasLabel}>Status</span>
                        <select className={kelasMasukan} value={status} onChange={(e) => setStatus(e.target.value)}>
                            <option value="">Semua status</option>
                            {STATUS_PANGGILAN.map((s) => (
                                <option key={s.value} value={s.value}>
                                    {s.label}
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
                            Daftar Pemanggilan Orang Tua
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
                                    <th className="px-4 py-3 text-left">Jadwal</th>
                                    <th className="px-4 py-3 text-left">Kategori</th>
                                    <th className="px-4 py-3 text-left min-w-[200px]">Alasan</th>
                                    <th className="px-4 py-3 text-left">Status</th>
                                    <th className="px-4 py-3 text-left">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {memuat ? (
                                    <tr>
                                        <td colSpan={6}>
                                            <PageLoading label="Memuat riwayat pemanggilan..." />
                                        </td>
                                    </tr>
                                ) : pg.items.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="py-14 text-center text-gray-400">
                                            {hasil.data.length ? 'Tidak ada pemanggilan yang cocok dengan filter' : 'Belum ada pemanggilan pada periode ini'}
                                        </td>
                                    </tr>
                                ) : (
                                    pg.items.map((p) => (
                                        <tr key={p.id} className="hover:bg-gray-50/70">
                                            <td className="px-4 py-3">
                                                <SelSiswaOrtu nama={p.nama_siswa} kelas={p.nama_kelas} namaOrtu={p.nama_orang_tua} hubungan={p.hubungan_orang_tua} />
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap">
                                                <div className="font-semibold text-gray-900">{tanggalPendek(p.tanggal_panggilan)}</div>
                                                <div className="text-[11px] text-gray-400">{[p.jam, p.tempat].filter(Boolean).join(' · ') || '–'}</div>
                                            </td>
                                            <td className="px-4 py-3 text-gray-700">{labelKategori(p.kategori)}</td>
                                            <td className="px-4 py-3 text-gray-700">
                                                <span className="line-clamp-1" title={p.alasan}>
                                                    {p.alasan}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3">
                                                <LencanaStatus>{labelDari(STATUS_PANGGILAN, p.status)}</LencanaStatus>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex gap-1.5">
                                                    <button type="button" className={kelasTombolIkon} onClick={() => setDetailId(p.id)} title="Lihat detail" aria-label="Lihat detail">
                                                        <Eye className="w-4 h-4" />
                                                    </button>
                                                    <button type="button" className={kelasTombolIkon} onClick={() => setSuratId(p.id)} title="Cetak surat" aria-label="Cetak surat">
                                                        <Printer className="w-4 h-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className={kelasTombolIkon}
                                                        onClick={() => setDetailId(p.id)}
                                                        title="Riwayat surat dan lampiran"
                                                        aria-label="Riwayat surat dan lampiran"
                                                    >
                                                        <History className="w-4 h-4" />
                                                    </button>
                                                    {p.status !== 'selesai' && (
                                                        <button type="button" className={kelasTombolIkon} onClick={() => ubah(p.id)} title="Ubah" aria-label="Ubah">
                                                            <Pencil className="w-4 h-4" />
                                                        </button>
                                                    )}
                                                </div>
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

                {detailId && (
                    <DetailPemanggilan
                        id={detailId}
                        onTutup={() => setDetailId(null)}
                        onUbah={ubah}
                        onCetak={(id) => {
                            setDetailId(null);
                            setSuratId(id);
                        }}
                    />
                )}
                {suratId && <ModalSurat induk={{ pemanggilan_id: suratId }} onTutup={() => setSuratId(null)} onTerbit={() => setVersi((v) => v + 1)} />}
            </div>
        </AppLayout>
    );
}
