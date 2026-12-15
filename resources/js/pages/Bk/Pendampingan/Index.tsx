import { useEffect, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import toast from 'react-hot-toast';
import { Heart, History, Lock, Save } from 'lucide-react';

import { bkApi, type Lampiran, type OrangTua, type Pendampingan, type ProfilSiswa, type SiswaBk } from '@/features/bk/api';
import { BagianLampiran, JudulBagian, KepalaHalaman } from '@/features/bk/Komponen';
import {
    hariIni,
    idDariUrl,
    JENIS_PENDAMPINGAN,
    kelasKartu,
    kelasLabel,
    kelasMasukan,
    kelasTombolGaris,
    kelasTombolUtama,
    STATUS_PENDAMPINGAN,
    teksAtauNull,
} from '@/features/bk/konstanta';
import PilihSiswa, { dariOrangTua, IsianOrangTua, type IsianOrtu, ORTU_KOSONG, simpanIsianOrtu } from '@/features/bk/PilihSiswa';
import { pesanError } from '@/features/input-nilai/api';
import { PageLoading } from '@/features/input-nilai/Komponen';
import AppLayout from '@/layouts/AppLayout';

const FORM_KOSONG = {
    jenis: 'pendampingan',
    tanggal: '',
    sesi_ke: '',
    topik: '',
    permasalahan: '',
    uraian_kegiatan: '',
    hasil: '',
    rencana_tindak_lanjut: '',
    status: 'masih_berjalan',
};
type Form = typeof FORM_KOSONG;
const KOLOM_TEKS = ['topik', 'permasalahan', 'uraian_kegiatan', 'hasil', 'rencana_tindak_lanjut'] as const;

const dariDetail = (d: Pendampingan): Form => ({
    jenis: d.jenis,
    tanggal: d.tanggal,
    sesi_ke: d.sesi_ke ? String(d.sesi_ke) : '',
    topik: d.topik,
    permasalahan: d.permasalahan ?? '',
    uraian_kegiatan: d.uraian_kegiatan ?? '',
    hasil: d.hasil ?? '',
    rencana_tindak_lanjut: d.rencana_tindak_lanjut ?? '',
    status: d.status,
});
const formBaru = (): Form => ({ ...FORM_KOSONG, tanggal: hariIni() });

/**
 * Form Pendampingan & Pembinaan Orang Tua. Tanpa ?id= untuk sesi baru, dengan ?id=
 * untuk mengubah. Sesi Ke- kosong = diisi otomatis server. "Selesai" wajib ada Hasil
 * dan mengunci catatan. Tidak ada hapus (K-12).
 */
export default function BkPendampinganIndex() {
    const idUbah = idDariUrl(usePage().url);

    const [detail, setDetail] = useState<Pendampingan | null>(null);
    const [memuat, setMemuat] = useState(Boolean(idUbah));
    const [siswa, setSiswa] = useState<SiswaBk | null>(null);
    const [form, setForm] = useState<Form>(formBaru);
    const [ortu, setOrtu] = useState<IsianOrtu>(ORTU_KOSONG);
    const [daftarOrtu, setDaftarOrtu] = useState<OrangTua[]>([]);
    const [fileBaru, setFileBaru] = useState<File[]>([]);
    const [lampiran, setLampiran] = useState<Lampiran[]>([]);
    const [menyimpan, setMenyimpan] = useState(false);
    const [jumlahRiwayat, setJumlahRiwayat] = useState<number | null>(null);
    const [versi, setVersi] = useState(0);

    useEffect(() => {
        let aktif = true;
        bkApi
            .daftarPendampingan({ batas: 1 })
            .then((res) => aktif && setJumlahRiwayat(res.paging.total))
            .catch(() => undefined);
        if (idUbah) {
            Promise.all([bkApi.detailPendampingan(idUbah), bkApi.daftarLampiran({ pendampingan_id: idUbah })])
                .then(([res, lamp]) => {
                    if (!aktif) return;
                    const d = res.data;
                    setDetail(d);
                    setSiswa({ siswa_id: d.siswa_id, nama_lengkap: d.nama_siswa, nama_kelas: d.nama_kelas, nisn: d.nisn });
                    setForm(dariDetail(d));
                    setOrtu({ ...ORTU_KOSONG, id: d.orang_tua_id ?? '', nama: d.nama_orang_tua ?? '', hubungan: d.hubungan_orang_tua ?? '' });
                    setLampiran(lamp.data);
                    setFileBaru([]);
                })
                .catch((err: unknown) => {
                    if (!aktif) return;
                    toast.error(pesanError(err, 'Gagal memuat catatan pendampingan'));
                    router.visit('/bk/pendampingan', { replace: true });
                })
                .finally(() => aktif && setMemuat(false));
        }
        return () => {
            aktif = false;
        };
    }, [idUbah, versi]);

    const ubah = (kunci: keyof Form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [kunci]: e.target.value }));

    const terimaProfil = (profil: ProfilSiswa | null) => {
        const daftar = profil?.orang_tua ?? [];
        setDaftarOrtu(daftar);
        if (!detail) setOrtu(dariOrangTua(daftar[0]));
    };

    const terkunci = detail?.status === 'selesai';
    const nonaktif = terkunci || menyimpan;

    const reset = () => {
        if (detail) {
            setVersi((v) => v + 1);
            return;
        }
        setForm(formBaru());
        setOrtu(ORTU_KOSONG);
        setFileBaru([]);
    };

    const simpan = async () => {
        const sesi = Number(form.sesi_ke);
        const galat = !siswa
            ? 'Pilih kelas dan siswa terlebih dahulu'
            : !form.tanggal
              ? 'Tanggal wajib diisi'
              : !form.topik.trim()
                ? 'Topik wajib diisi'
                : form.sesi_ke && (!Number.isInteger(sesi) || sesi < 1)
                  ? 'Sesi Ke- harus angka 1 atau lebih'
                  : ortu.nama.trim() && !ortu.hubungan
                    ? 'Pilih hubungan orang tua dengan siswa'
                    : form.status === 'selesai' && !form.hasil.trim()
                      ? 'Isi Hasil sebelum menandai sesi selesai'
                      : null;
        if (galat) {
            toast.error(galat);
            return;
        }

        setMenyimpan(true);
        try {
            const orangTuaId = await simpanIsianOrtu(siswa!.siswa_id, ortu, false);
            let id: string;
            if (!detail) {
                const data: Record<string, unknown> = {
                    siswa_id: siswa!.siswa_id,
                    orang_tua_id: orangTuaId,
                    jenis: form.jenis,
                    tanggal: form.tanggal,
                    sesi_ke: form.sesi_ke ? sesi : null,
                };
                KOLOM_TEKS.forEach((k) => {
                    data[k] = teksAtauNull(form[k]);
                });
                id = (await bkApi.buatPendampingan(data)).data.id;
                // Status awal dari API selalu "masih berjalan"
                if (form.status === 'selesai') await bkApi.ubahPendampingan(id, { status: 'selesai' });
            } else {
                id = detail.id;
                const lama = dariDetail(detail);
                const kirim: Record<string, unknown> = {};
                (['jenis', 'tanggal', 'status'] as const).forEach((k) => {
                    if (form[k] !== lama[k]) kirim[k] = form[k];
                });
                if (form.sesi_ke !== lama.sesi_ke) kirim.sesi_ke = form.sesi_ke ? sesi : null;
                KOLOM_TEKS.forEach((k) => {
                    if (form[k] !== lama[k]) kirim[k] = teksAtauNull(form[k]);
                });
                if (orangTuaId !== detail.orang_tua_id) kirim.orang_tua_id = orangTuaId;
                if (Object.keys(kirim).length) await bkApi.ubahPendampingan(id, kirim);
                else if (!fileBaru.length) {
                    toast('Tidak ada perubahan');
                    return;
                }
            }

            let gagalUnggah = 0;
            for (const f of fileBaru) {
                try {
                    await bkApi.unggahLampiran({ pendampingan_id: id }, f);
                } catch (err) {
                    gagalUnggah += 1;
                    toast.error(pesanError(err, `Gagal mengunggah ${f.name}`));
                }
            }

            toast.success(detail ? 'Perubahan sesi disimpan' : 'Sesi pendampingan disimpan');
            if (gagalUnggah) toast.error(`${gagalUnggah} lampiran gagal diunggah. Coba unggah lagi lewat Ubah.`);
            if (!detail) router.visit(`/bk/pendampingan?id=${id}`, { replace: true });
            else setVersi((v) => v + 1);
        } catch (err) {
            toast.error(pesanError(err, 'Gagal menyimpan sesi pendampingan'));
        } finally {
            setMenyimpan(false);
        }
    };

    return (
        <AppLayout>
            <Head title="Pendampingan & Pembinaan Orang Tua" />
            {memuat ? (
                <div className={kelasKartu}>
                    <PageLoading label="Memuat catatan pendampingan..." />
                </div>
            ) : (
                <div className="w-full space-y-5">
                    <KepalaHalaman
                        ikon={Heart}
                        judul={detail ? 'Ubah Sesi Pendampingan & Pembinaan' : 'Pendampingan & Pembinaan Orang Tua'}
                        subjudul="Catat sesi pendampingan dan pembinaan bersama orang tua/wali beserta hasil dan rencana tindak lanjutnya."
                        kanan={
                            <button type="button" onClick={() => router.visit('/bk/pendampingan/riwayat')} className={kelasTombolGaris}>
                                <History className="w-4 h-4" /> Riwayat Pendampingan{jumlahRiwayat !== null ? ` (${jumlahRiwayat})` : ''}
                            </button>
                        }
                    />

                    {terkunci && (
                        <p className="flex items-center gap-2 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
                            <Lock className="w-4 h-4" /> Sesi ini sudah selesai dan terkunci. Data hanya dapat dilihat.
                        </p>
                    )}

                    <div className={`${kelasKartu} px-5 md:px-6 py-6 space-y-7`}>
                        <section>
                            <JudulBagian nomor={1} judul="Data Siswa" keterangan="Pilih kelas dan siswa yang bersangkutan" />
                            <PilihSiswa
                                key={detail ? `tetap-${detail.id}-${versi}` : 'baru'}
                                siswaTetap={detail ? siswa : null}
                                abaikanSatu={Boolean(detail)}
                                onUbah={setSiswa}
                                onProfil={terimaProfil}
                            />
                        </section>

                        <section>
                            <JudulBagian nomor={2} judul="Detail Kegiatan" />
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <label className="block">
                                    <span className={kelasLabel}>
                                        Jenis Kegiatan <span className="text-red-500">*</span>
                                    </span>
                                    <select className={kelasMasukan} value={form.jenis} onChange={ubah('jenis')} disabled={nonaktif}>
                                        {JENIS_PENDAMPINGAN.map((j) => (
                                            <option key={j.value} value={j.value}>
                                                {j.label}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                                <label className="block">
                                    <span className={kelasLabel}>
                                        Tanggal <span className="text-red-500">*</span>
                                    </span>
                                    <input type="date" className={kelasMasukan} value={form.tanggal} onChange={ubah('tanggal')} disabled={nonaktif} />
                                </label>
                                <label className="block">
                                    <span className={kelasLabel}>Sesi Ke-</span>
                                    <input
                                        type="number"
                                        min="1"
                                        className={kelasMasukan}
                                        value={form.sesi_ke}
                                        onChange={ubah('sesi_ke')}
                                        disabled={nonaktif}
                                        placeholder="Kosongkan = otomatis"
                                    />
                                </label>
                            </div>
                            <label className="block mt-4">
                                <span className={kelasLabel}>
                                    Topik <span className="text-red-500">*</span>
                                </span>
                                <input className={kelasMasukan} value={form.topik} onChange={ubah('topik')} disabled={nonaktif} maxLength={200} />
                            </label>
                        </section>

                        <section>
                            <JudulBagian nomor={3} judul="Uraian Sesi" />
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {(
                                    [
                                        ['permasalahan', 'Permasalahan'],
                                        ['uraian_kegiatan', 'Uraian Kegiatan'],
                                        ['hasil', 'Hasil'],
                                        ['rencana_tindak_lanjut', 'Rencana Tindak Lanjut'],
                                    ] as const
                                ).map(([k, label]) => (
                                    <label key={k} className="block">
                                        <span className={kelasLabel}>
                                            {label} {k === 'hasil' && form.status === 'selesai' && <span className="text-red-500">*</span>}
                                        </span>
                                        <textarea rows={3} className={`${kelasMasukan} resize-none`} value={form[k]} onChange={ubah(k)} disabled={nonaktif} />
                                    </label>
                                ))}
                            </div>
                        </section>

                        <section>
                            <JudulBagian nomor={4} judul="Orang Tua / Wali & Status" />
                            <IsianOrangTua
                                daftar={daftarOrtu}
                                nilai={ortu}
                                onUbah={setOrtu}
                                nonaktif={nonaktif}
                                labelNama="Nama Orang Tua/Wali Hadir"
                                tampilHp={false}
                            />
                            <label className="block md:w-1/3 mt-4">
                                <span className={kelasLabel}>Status</span>
                                <select className={kelasMasukan} value={form.status} onChange={ubah('status')} disabled={nonaktif}>
                                    {STATUS_PENDAMPINGAN.map((s) => (
                                        <option key={s.value} value={s.value}>
                                            {s.value === 'masih_berjalan' ? 'Masih berjalan' : s.label}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            {form.status === 'selesai' && !terkunci && (
                                <p className="mt-2 text-xs text-amber-800 bg-amber-50 rounded-lg px-3 py-2">
                                    Sesi yang ditandai Selesai akan terkunci dan tidak dapat diubah lagi.
                                </p>
                            )}
                        </section>

                        <section>
                            <JudulBagian nomor={5} judul="Lampiran" />
                            <BagianLampiran lampiran={lampiran} fileBaru={fileBaru} setFileBaru={setFileBaru} terkunci={terkunci} menyimpan={menyimpan} />
                        </section>

                        {!terkunci && (
                            <div className="flex flex-wrap justify-end gap-3 pt-4 border-t border-gray-100">
                                <button type="button" onClick={reset} disabled={menyimpan} className={kelasTombolGaris}>
                                    Reset
                                </button>
                                <button type="button" onClick={() => void simpan()} disabled={menyimpan} className={kelasTombolUtama}>
                                    <Save className="w-4 h-4" /> {menyimpan ? 'Menyimpan...' : detail ? 'Simpan Perubahan' : 'Simpan Sesi'}
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </AppLayout>
    );
}
