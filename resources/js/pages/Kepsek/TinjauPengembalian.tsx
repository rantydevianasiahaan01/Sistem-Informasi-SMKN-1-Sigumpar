import { useEffect, useState } from 'react';
import { Head, router } from '@inertiajs/react';
import { CheckCircle2, History, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';

import { bkApi, type Lampiran, type Pengembalian, type ProfilSiswa } from '@/features/bk/api';
import { Baris, DaftarLampiranTersimpan, JudulBagian, KepalaHalaman, LencanaStatus, ModalBk } from '@/features/bk/Komponen';
import {
    JENIS_PENDAMPINGAN,
    JENIS_PENGEMBALIAN,
    kelasKartu,
    kelasMasukan,
    kelasTombolGaris,
    labelDari,
    labelHubungan,
    labelKategori,
    labelPendek,
    lamaHari,
    periodePendek,
    STATUS_PANGGILAN,
    STATUS_PENDAMPINGAN,
    STATUS_PENGEMBALIAN,
    tanggalPanjang,
    tanggalPendek,
    WARNA_STATUS_PENGEMBALIAN,
} from '@/features/bk/konstanta';
import { pesanError } from '@/features/input-nilai/api';
import { PageLoading } from '@/features/input-nilai/Komponen';
import AppLayout from '@/layouts/AppLayout';

type Keputusan = 'disetujui' | 'ditolak';
interface BarisRiwayat {
    t: string;
    teks: string;
    status: string;
}
interface Isi {
    d: Pengembalian;
    lampiran: Lampiran[];
    riwayat: BarisRiwayat[];
}

const DAFTAR = '/kepsek/persetujuan-pengembalian';

/** Riwayat pembinaan BK siswa (pemanggilan + pendampingan orang tua), terbaru di atas. */
export const riwayatPembinaan = (p: Pick<ProfilSiswa, 'pemanggilan' | 'pendampingan'>): BarisRiwayat[] =>
    [
        ...p.pemanggilan.map((x) => ({
            t: x.tanggal_panggilan,
            teks: `Pemanggilan Orang Tua · ${labelKategori(x.kategori)}`,
            status: labelDari(STATUS_PANGGILAN, x.status),
        })),
        ...p.pendampingan.map((x) => ({
            t: x.tanggal,
            teks: `${labelPendek(JENIS_PENDAMPINGAN, x.jenis)} Orang Tua · ${x.topik}`,
            status: labelDari(STATUS_PENDAMPINGAN, x.status),
        })),
    ].sort((a, b) => b.t.localeCompare(a.t));

/**
 * Tinjau Pengajuan Pengembalian Siswa. Kepala sekolah menyetujui (catatan opsional)
 * atau menolak (catatan wajib). Keputusan tidak dapat diubah dan tercatat di audit log.
 */
export default function KepsekTinjauPengembalian({ id }: { id: string }) {
    const [isi, setIsi] = useState<Isi | null>(null);
    const [keputusan, setKeputusan] = useState<Keputusan | null>(null);
    const [catatan, setCatatan] = useState('');
    const [proses, setProses] = useState(false);

    useEffect(() => {
        let aktif = true;
        void (async () => {
            try {
                const d = (await bkApi.detailPengembalian(id)).data;
                const [lampiran, riwayat] = await Promise.all([
                    bkApi
                        .daftarLampiran({ pengembalian_id: id })
                        .then((r) => r.data)
                        .catch(() => []),
                    bkApi
                        .profilSiswa(d.siswa_id)
                        .then((r) => riwayatPembinaan(r.data))
                        .catch(() => []),
                ]);
                if (aktif) setIsi({ d, lampiran, riwayat });
            } catch (err) {
                if (!aktif) return;
                toast.error(pesanError(err, 'Gagal memuat pengajuan'));
                router.visit(DAFTAR, { replace: true });
            }
        })();
        return () => {
            aktif = false;
        };
    }, [id]);

    const tutupModal = () => {
        if (!proses) setKeputusan(null);
    };

    const putuskan = async (k: Keputusan) => {
        if (k === 'ditolak' && !catatan.trim()) {
            toast.error('Catatan penolakan wajib diisi');
            return;
        }
        setProses(true);
        try {
            await bkApi.putuskanPengembalian(id, { keputusan: k, catatan_keputusan: catatan.trim() || null });
            toast.success(k === 'disetujui' ? 'Pengajuan disetujui' : 'Pengajuan ditolak');
            router.visit(DAFTAR);
        } catch (err) {
            toast.error(pesanError(err, 'Gagal menyimpan keputusan'));
        } finally {
            setProses(false);
        }
    };

    if (!isi) {
        return (
            <AppLayout>
                <Head title="Tinjau Pengajuan Pengembalian" />
                <div className={kelasKartu}>
                    <PageLoading label="Memuat pengajuan..." />
                </div>
            </AppLayout>
        );
    }

    const { d } = isi;
    const menunggu = d.status === 'diajukan';
    const hari = lamaHari(d.tanggal_mulai, d.tanggal_sampai);
    const ortu = d.nama_orang_tua ? `${d.nama_orang_tua} (${labelHubungan(d.hubungan_orang_tua)})` : null;
    const setuju = keputusan === 'disetujui';

    return (
        <AppLayout>
            <Head title="Tinjau Pengajuan Pengembalian" />
            <div className="w-full space-y-5">
                <KepalaHalaman
                    ikon={History}
                    judul="Tinjau Pengajuan Pengembalian Siswa"
                    subjudul={`Diajukan oleh Guru BK · ${d.nama_pengaju ?? '–'} · ${tanggalPendek(d.tanggal_pengajuan)}`}
                    catatanRahasia={false}
                    kanan={
                        <LencanaStatus warna={WARNA_STATUS_PENGEMBALIAN[d.status]}>
                            {menunggu ? 'Menunggu Persetujuan' : labelDari(STATUS_PENGEMBALIAN, d.status)}
                        </LencanaStatus>
                    }
                />

                <div className={`${kelasKartu} px-5 md:px-6 py-6 space-y-7`}>
                    <section>
                        <JudulBagian nomor={1} judul="Data Siswa" />
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <Baris label="Nama Siswa">{d.nama_siswa}</Baris>
                            <Baris label="Kelas · NISN">{`${d.nama_kelas ?? '–'} · ${d.nisn ?? '–'}`}</Baris>
                            <Baris label="Orang Tua / Wali Penerima">{ortu}</Baris>
                            <Baris label="Catatan BK sebelumnya">{`${isi.riwayat.length} catatan`}</Baris>
                        </div>
                    </section>

                    <section>
                        <JudulBagian nomor={2} judul="Detail Pengajuan" />
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <Baris label="Nomor Surat">{d.nomor_surat}</Baris>
                            <Baris label="Tanggal Pengajuan">{tanggalPanjang(d.tanggal_pengajuan)}</Baris>
                            <Baris label="Jenis Pengembalian">{labelDari(JENIS_PENGEMBALIAN, d.jenis)}</Baris>
                            <Baris label="Periode">{`${periodePendek(d)}${hari ? ` (${hari} hari)` : ''}`}</Baris>
                        </div>
                        <div className="mt-4 space-y-4">
                            <Baris label="Alasan Pengembalian">{d.alasan}</Baris>
                            <Baris label="Dasar Pertimbangan">{d.dasar_pertimbangan}</Baris>
                        </div>
                    </section>

                    <section>
                        <JudulBagian nomor={3} judul="Riwayat Pembinaan BK" />
                        {isi.riwayat.length ? (
                            <ul className="space-y-2">
                                {isi.riwayat.map((r, i) => (
                                    <li
                                        key={i}
                                        className="flex items-center gap-4 rounded-xl border border-gray-200 bg-gray-50/60 px-4 py-3 text-sm"
                                    >
                                        <span className="text-gray-500 w-24 shrink-0">{tanggalPendek(r.t)}</span>
                                        <span className="flex-1 text-gray-900">{r.teks}</span>
                                        <LencanaStatus>{r.status}</LencanaStatus>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="text-sm text-gray-400">Belum ada catatan pembinaan BK</p>
                        )}
                    </section>

                    <section>
                        <JudulBagian nomor={4} judul="Lampiran" />
                        {isi.lampiran.length ? (
                            <DaftarLampiranTersimpan lampiran={isi.lampiran} />
                        ) : (
                            <p className="text-sm text-gray-400">Tidak ada lampiran</p>
                        )}
                    </section>

                    <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
                        Pengembalian sementara: status siswa tetap aktif. Jika jenisnya permanen, status siswa otomatis menjadi
                        &quot;Dikembalikan&quot; setelah disetujui. Keputusan tidak dapat diubah dan tercatat di audit log.
                    </p>

                    <div className="flex flex-wrap justify-end gap-3">
                        <button type="button" onClick={() => router.visit(DAFTAR)} className={kelasTombolGaris}>
                            Kembali
                        </button>
                        {menunggu && (
                            <>
                                <button
                                    type="button"
                                    onClick={() => setKeputusan('ditolak')}
                                    className={`${kelasTombolGaris} text-red-700 bg-red-50 border-red-200 hover:bg-red-100`}
                                >
                                    Tolak Pengajuan
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setKeputusan('disetujui')}
                                    className={`${kelasTombolGaris} text-green-700 bg-green-50 border-green-200 hover:bg-green-100`}
                                >
                                    Setujui Pengembalian
                                </button>
                            </>
                        )}
                    </div>
                </div>

                {keputusan && (
                    <ModalBk
                        onTutup={tutupModal}
                        judul={setuju ? 'Setujui pengembalian siswa?' : 'Tolak pengajuan pengembalian?'}
                        subjudul={
                            setuju
                                ? 'Setelah disetujui, Guru BK dapat menerbitkan dan mencetak surat pengembalian. Keputusan tidak dapat diubah.'
                                : 'Siswa tetap mengikuti kegiatan belajar seperti biasa. Catatan penolakan akan diteruskan ke Guru BK.'
                        }
                        footer={
                            <>
                                <button type="button" onClick={tutupModal} disabled={proses} className={kelasTombolGaris}>
                                    Batal
                                </button>
                                <button
                                    type="button"
                                    onClick={() => void putuskan(keputusan)}
                                    disabled={proses}
                                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-60 ${
                                        setuju ? 'bg-[var(--smk-primary)] hover:bg-[var(--smk-primary-dark)]' : 'bg-red-600 hover:bg-red-700'
                                    }`}
                                >
                                    {setuju ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                                    {proses ? 'Menyimpan...' : setuju ? 'Ya, Setujui' : 'Tolak Pengajuan'}
                                </button>
                            </>
                        }
                    >
                        <div className="p-6 space-y-4">
                            <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm">
                                <div className="font-semibold text-gray-900">
                                    {d.nama_siswa} · {d.nama_kelas ?? '–'}
                                </div>
                                <div className="text-xs text-gray-500">
                                    {labelDari(JENIS_PENGEMBALIAN, d.jenis)} · {periodePendek(d)}
                                    {ortu ? ` · Orang tua: ${ortu}` : ''}
                                </div>
                            </div>
                            <label className="block">
                                <span className="block text-xs font-semibold text-gray-700 mb-1.5">
                                    {setuju ? 'Catatan keputusan (opsional)' : 'Catatan penolakan'}{' '}
                                    {!setuju && <span className="text-red-500">*</span>}
                                </span>
                                <textarea
                                    rows={3}
                                    className={`${kelasMasukan} resize-none`}
                                    value={catatan}
                                    onChange={(e) => setCatatan(e.target.value)}
                                    placeholder={
                                        setuju
                                            ? 'Contoh: Disetujui, orang tua wajib melapor perkembangan siswa setiap minggu.'
                                            : 'Alasan penolakan untuk Guru BK'
                                    }
                                />
                            </label>
                        </div>
                    </ModalBk>
                )}
            </div>
        </AppLayout>
    );
}
