import { useEffect, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import toast from 'react-hot-toast';
import { AlertTriangle, History, Lock, Send, UserX } from 'lucide-react';

import { bkApi, type Lampiran, type OrangTua, type Pengembalian, type ProfilSiswa, type SiswaBk } from '@/features/bk/api';
import { BagianLampiran, JudulBagian, KepalaHalaman } from '@/features/bk/Komponen';
import {
    hariIni,
    idDariUrl,
    JENIS_PENDAMPINGAN,
    JENIS_PENGEMBALIAN,
    kelasKartu,
    kelasLabel,
    kelasMasukan,
    kelasTombolGaris,
    kelasTombolUtama,
    labelDari,
    labelKategori,
    labelPendek,
    STATUS_PANGGILAN,
    STATUS_PENDAMPINGAN,
    teksAtauNull,
} from '@/features/bk/konstanta';
import PilihSiswa, { dariOrangTua, IsianOrangTua, type IsianOrtu, ORTU_KOSONG, simpanIsianOrtu } from '@/features/bk/PilihSiswa';
import { pesanError } from '@/features/input-nilai/api';
import { PageLoading } from '@/features/input-nilai/Komponen';
import AppLayout from '@/layouts/AppLayout';

const FORM_KOSONG = {
    nomor_surat: '',
    tanggal_pengajuan: '',
    jenis: 'sementara',
    tanggal_mulai: '',
    tanggal_sampai: '',
    alasan: '',
    dasar_pertimbangan: '',
};
type Form = typeof FORM_KOSONG;
const KOLOM = Object.keys(FORM_KOSONG) as (keyof Form)[];

const dariDetail = (d: Pengembalian): Form => Object.fromEntries(KOLOM.map((k) => [k, d[k] ?? ''])) as Form;
const formBaru = (): Form => ({ ...FORM_KOSONG, tanggal_pengajuan: hariIni() });
const tglPendek = (t: string) => t.split('-').reverse().join('/');

/** Ringkasan riwayat BK siswa untuk isian awal "Dasar Pertimbangan". */
export const ringkasRiwayat = (profil: ProfilSiswa): string => {
    const baris = [
        ...profil.pemanggilan.map((p) => ({
            t: p.tanggal_panggilan,
            teks: `pemanggilan orang tua (${labelKategori(p.kategori)}) [${labelDari(STATUS_PANGGILAN, p.status)}]`,
        })),
        ...profil.pendampingan.map((p) => ({
            t: p.tanggal,
            teks: `${labelPendek(JENIS_PENDAMPINGAN, p.jenis).toLowerCase()} orang tua: ${p.topik} [${labelDari(STATUS_PENDAMPINGAN, p.status)}]`,
        })),
    ].sort((a, b) => a.t.localeCompare(b.t));
    if (!baris.length) return '';
    return `Riwayat pembinaan BK:\n${baris.map((b) => `- ${tglPendek(b.t)}: ${b.teks}`).join('\n')}`;
};

/**
 * Form Pengembalian Siswa ke Orang Tua. Pengajuan dikirim ke kepala sekolah dengan
 * status "Diajukan" dan hanya bisa diubah selama belum diputuskan. Surat baru bisa
 * dicetak setelah disetujui.
 */
export default function BkPengembalianIndex() {
    const idUbah = idDariUrl(usePage().url);

    const [detail, setDetail] = useState<Pengembalian | null>(null);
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
            .daftarPengembalian({ batas: 1 })
            .then((res) => aktif && setJumlahRiwayat(res.paging.total))
            .catch(() => undefined);
        if (idUbah) {
            Promise.all([bkApi.detailPengembalian(idUbah), bkApi.daftarLampiran({ pengembalian_id: idUbah })])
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
                    toast.error(pesanError(err, 'Gagal memuat pengajuan'));
                    router.visit('/bk/pengembalian', { replace: true });
                })
                .finally(() => aktif && setMemuat(false));
        }
        return () => {
            aktif = false;
        };
    }, [idUbah, versi]);

    const ubah = (kunci: keyof Form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [kunci]: e.target.value }));

    const terimaProfil = (profil: ProfilSiswa | null) => {
        setDaftarOrtu(profil?.orang_tua ?? []);
        if (detail) return;
        setOrtu(dariOrangTua(profil?.orang_tua[0]));
        setForm((f) => ({ ...f, dasar_pertimbangan: profil ? ringkasRiwayat(profil) : '' }));
    };

    const terkunci = detail !== null && detail.status !== 'diajukan';
    const nonaktif = terkunci || menyimpan;
    const sementara = form.jenis === 'sementara';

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
        const galat = !siswa
            ? 'Pilih kelas dan siswa terlebih dahulu'
            : !form.tanggal_pengajuan
              ? 'Tanggal pengajuan wajib diisi'
              : !form.alasan.trim()
                ? 'Alasan pengembalian wajib diisi'
                : sementara && (!form.tanggal_mulai || !form.tanggal_sampai)
                  ? 'Pengembalian sementara wajib diisi tanggal mulai dan sampai'
                  : sementara && form.tanggal_sampai < form.tanggal_mulai
                    ? 'Tanggal sampai tidak boleh sebelum tanggal mulai'
                    : ortu.nama.trim() && !ortu.hubungan
                      ? 'Pilih hubungan orang tua dengan siswa'
                      : null;
        if (galat) {
            toast.error(galat);
            return;
        }

        setMenyimpan(true);
        try {
            const orangTuaId = await simpanIsianOrtu(siswa!.siswa_id, ortu, false);
            const isi: Record<string, string | null> = {
                nomor_surat: teksAtauNull(form.nomor_surat),
                tanggal_pengajuan: form.tanggal_pengajuan,
                jenis: form.jenis,
                tanggal_mulai: form.tanggal_mulai || null,
                tanggal_sampai: sementara ? form.tanggal_sampai : null,
                alasan: form.alasan.trim(),
                dasar_pertimbangan: teksAtauNull(form.dasar_pertimbangan),
            };

            let id: string;
            if (!detail) {
                id = (await bkApi.ajukanPengembalian({ siswa_id: siswa!.siswa_id, orang_tua_id: orangTuaId, ...isi })).data.id;
            } else {
                id = detail.id;
                const lama = dariDetail(detail);
                const kirim: Record<string, unknown> = {};
                Object.entries(isi).forEach(([k, v]) => {
                    if ((v ?? '') !== lama[k as keyof Form]) kirim[k] = v;
                });
                if (orangTuaId !== detail.orang_tua_id) kirim.orang_tua_id = orangTuaId;
                if (Object.keys(kirim).length) await bkApi.ubahPengembalian(id, kirim);
                else if (!fileBaru.length) {
                    toast('Tidak ada perubahan');
                    return;
                }
            }

            let gagalUnggah = 0;
            for (const f of fileBaru) {
                try {
                    await bkApi.unggahLampiran({ pengembalian_id: id }, f);
                } catch (err) {
                    gagalUnggah += 1;
                    toast.error(pesanError(err, `Gagal mengunggah ${f.name}`));
                }
            }

            toast.success(detail ? 'Perubahan pengajuan disimpan' : 'Pengajuan dikirim ke Kepala Sekolah');
            if (gagalUnggah) toast.error(`${gagalUnggah} lampiran gagal diunggah. Coba unggah lagi lewat Ubah.`);
            if (!detail) router.visit('/bk/pengembalian/riwayat');
            else setVersi((v) => v + 1);
        } catch (err) {
            toast.error(pesanError(err, 'Gagal menyimpan pengajuan'));
        } finally {
            setMenyimpan(false);
        }
    };

    return (
        <AppLayout>
            <Head title="Pengembalian Siswa ke Orang Tua" />
            {memuat ? (
                <div className={kelasKartu}>
                    <PageLoading label="Memuat pengajuan..." />
                </div>
            ) : (
                <div className="w-full space-y-5">
                    <KepalaHalaman
                        ikon={UserX}
                        judul={detail ? 'Ubah Pengajuan Pengembalian Siswa' : 'Pengembalian Siswa ke Orang Tua'}
                        subjudul="Pengajuan pengembalian siswa kepada orang tua (sementara untuk pembinaan, atau permanen). Wajib disetujui kepala sekolah."
                        kanan={
                            <button type="button" onClick={() => router.visit('/bk/pengembalian/riwayat')} className={kelasTombolGaris}>
                                <History className="w-4 h-4" /> Riwayat Pengembalian{jumlahRiwayat !== null ? ` (${jumlahRiwayat})` : ''}
                            </button>
                        }
                    />

                    {terkunci && (
                        <p className="flex items-center gap-2 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
                            <Lock className="w-4 h-4" /> Pengajuan ini sudah {detail.status} dan tidak dapat diubah.
                        </p>
                    )}

                    <div className={`${kelasKartu} px-5 md:px-6 py-6 space-y-7`}>
                        <section>
                            <JudulBagian nomor={1} judul="Data Siswa" keterangan="Pilih kelas lalu siswa yang bersangkutan" />
                            <PilihSiswa
                                key={detail ? `tetap-${detail.id}-${versi}` : 'baru'}
                                siswaTetap={detail ? siswa : null}
                                abaikanSatu={Boolean(detail)}
                                onUbah={setSiswa}
                                onProfil={terimaProfil}
                            />
                        </section>

                        <section>
                            <JudulBagian nomor={2} judul="Pengajuan" />
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <label className="block">
                                    <span className={kelasLabel}>Nomor Surat</span>
                                    <input
                                        className={kelasMasukan}
                                        value={form.nomor_surat}
                                        onChange={ubah('nomor_surat')}
                                        disabled={nonaktif}
                                        maxLength={60}
                                        placeholder="Contoh: 421.5/BK/021/XI/2026"
                                    />
                                </label>
                                <label className="block">
                                    <span className={kelasLabel}>
                                        Tanggal Pengajuan <span className="text-red-500">*</span>
                                    </span>
                                    <input type="date" className={kelasMasukan} value={form.tanggal_pengajuan} onChange={ubah('tanggal_pengajuan')} disabled={nonaktif} />
                                </label>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
                                <label className="block">
                                    <span className={kelasLabel}>
                                        Jenis Pengembalian <span className="text-red-500">*</span>
                                    </span>
                                    <select className={kelasMasukan} value={form.jenis} onChange={ubah('jenis')} disabled={nonaktif}>
                                        {JENIS_PENGEMBALIAN.map((j) => (
                                            <option key={j.value} value={j.value}>
                                                {j.label}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                                <label className="block">
                                    <span className={kelasLabel}>Mulai {sementara && <span className="text-red-500">*</span>}</span>
                                    <input type="date" className={kelasMasukan} value={form.tanggal_mulai} onChange={ubah('tanggal_mulai')} disabled={nonaktif} />
                                </label>
                                <label className="block">
                                    <span className={kelasLabel}>Sampai {sementara && <span className="text-red-500">*</span>}</span>
                                    <input
                                        type="date"
                                        className={kelasMasukan}
                                        value={sementara ? form.tanggal_sampai : ''}
                                        onChange={ubah('tanggal_sampai')}
                                        disabled={nonaktif || !sementara}
                                        title={sementara ? '' : 'Pengembalian permanen tidak memiliki tanggal akhir'}
                                    />
                                </label>
                            </div>
                            <label className="block mt-4">
                                <span className={kelasLabel}>
                                    Alasan Pengembalian <span className="text-red-500">*</span>
                                </span>
                                <textarea rows={3} className={`${kelasMasukan} resize-none`} value={form.alasan} onChange={ubah('alasan')} disabled={nonaktif} />
                            </label>
                            <label className="block mt-4">
                                <span className={kelasLabel}>Dasar Pertimbangan (riwayat pembinaan sebelumnya)</span>
                                <textarea
                                    rows={4}
                                    className={`${kelasMasukan} resize-y`}
                                    value={form.dasar_pertimbangan}
                                    onChange={ubah('dasar_pertimbangan')}
                                    disabled={nonaktif}
                                />
                            </label>
                        </section>

                        <section>
                            <JudulBagian nomor={3} judul="Orang Tua / Wali Penerima" />
                            <IsianOrangTua
                                daftar={daftarOrtu}
                                nilai={ortu}
                                onUbah={setOrtu}
                                nonaktif={nonaktif}
                                labelNama="Nama Orang Tua/Wali Penerima"
                                tampilHp={false}
                            />
                        </section>

                        <section>
                            <JudulBagian nomor={4} judul="Lampiran" />
                            <BagianLampiran lampiran={lampiran} fileBaru={fileBaru} setFileBaru={setFileBaru} terkunci={terkunci} menyimpan={menyimpan} />
                            <p className="mt-4 flex items-start gap-2 text-xs text-gray-700 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5">
                                <AlertTriangle className="w-4 h-4 shrink-0" />
                                Pengajuan berstatus &quot;Diajukan&quot; sampai disetujui atau ditolak Kepala Sekolah di sistem. Surat pengembalian baru dapat
                                dicetak setelah disetujui.
                            </p>
                        </section>

                        {!terkunci && (
                            <div className="flex flex-wrap justify-end gap-3 pt-4 border-t border-gray-100">
                                <button type="button" onClick={reset} disabled={menyimpan} className={kelasTombolGaris}>
                                    Reset
                                </button>
                                <button type="button" onClick={() => void simpan()} disabled={menyimpan} className={kelasTombolUtama}>
                                    <Send className="w-4 h-4" /> {menyimpan ? 'Menyimpan...' : detail ? 'Simpan Perubahan' : 'Ajukan ke Kepala Sekolah'}
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </AppLayout>
    );
}
