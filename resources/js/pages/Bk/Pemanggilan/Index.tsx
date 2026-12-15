import { useEffect, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import toast from 'react-hot-toast';
import { History, Lock, Phone, Printer, Save } from 'lucide-react';

import { bkApi, type Lampiran, type OrangTua, type Pemanggilan, type ProfilSiswa, type SiswaBk } from '@/features/bk/api';
import { BagianLampiran, JudulBagian, KepalaHalaman } from '@/features/bk/Komponen';
import {
    ALUR_STATUS_PANGGILAN,
    hariIni,
    idDariUrl,
    KATEGORI_BK,
    kelasKartu,
    kelasLabel,
    kelasMasukan,
    kelasTombolGaris,
    kelasTombolUtama,
    labelDari,
    STATUS_PANGGILAN,
    teksAtauNull,
} from '@/features/bk/konstanta';
import PilihSiswa, { dariOrangTua, IsianOrangTua, type IsianOrtu, ORTU_KOSONG, simpanIsianOrtu } from '@/features/bk/PilihSiswa';
import { ModalSurat } from '@/features/bk/Surat';
import { pesanError } from '@/features/input-nilai/api';
import { PageLoading } from '@/features/input-nilai/Komponen';
import AppLayout from '@/layouts/AppLayout';

const FORM_KOSONG = {
    nomor_surat: '',
    tanggal_surat: '',
    tanggal_panggilan: '',
    jam: '09:00',
    tempat: 'Ruang BK',
    kategori: '',
    alasan: '',
    status: 'dijadwalkan',
    hasil_pertemuan: '',
    kesepakatan: '',
    tindak_lanjut: '',
};
type Form = typeof FORM_KOSONG;
const KOLOM = Object.keys(FORM_KOSONG) as (keyof Form)[];

const dariDetail = (d: Pemanggilan): Form => Object.fromEntries(KOLOM.map((k) => [k, d[k] ?? ''])) as Form;
const formBaru = (): Form => ({ ...FORM_KOSONG, tanggal_surat: hariIni() });

/**
 * Form Pemanggilan Orang Tua. Tanpa ?id= untuk membuat baru; dengan ?id= untuk
 * mengubah status dan hasil pertemuan. Status mengikuti alur API; "selesai"
 * mengunci catatan. Tidak ada hapus (K-12).
 */
export default function BkPemanggilanIndex() {
    const idUbah = idDariUrl(usePage().url);

    const [detail, setDetail] = useState<Pemanggilan | null>(null);
    const [memuat, setMemuat] = useState(Boolean(idUbah));
    const [siswa, setSiswa] = useState<SiswaBk | null>(null);
    const [form, setForm] = useState<Form>(formBaru);
    const [ortu, setOrtu] = useState<IsianOrtu>(ORTU_KOSONG);
    const [daftarOrtu, setDaftarOrtu] = useState<OrangTua[]>([]);
    const [fileBaru, setFileBaru] = useState<File[]>([]);
    const [lampiran, setLampiran] = useState<Lampiran[]>([]);
    const [menyimpan, setMenyimpan] = useState(false);
    const [jumlahRiwayat, setJumlahRiwayat] = useState<number | null>(null);
    const [suratId, setSuratId] = useState<string | null>(null);
    const [versi, setVersi] = useState(0);

    useEffect(() => {
        let aktif = true;
        bkApi
            .daftarPemanggilan({ batas: 1 })
            .then((res) => aktif && setJumlahRiwayat(res.paging.total))
            .catch(() => undefined);
        if (idUbah) {
            Promise.all([bkApi.detailPemanggilan(idUbah), bkApi.daftarLampiran({ pemanggilan_id: idUbah })])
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
                    toast.error(pesanError(err, 'Gagal memuat pemanggilan'));
                    router.visit('/bk/pemanggilan', { replace: true });
                })
                .finally(() => aktif && setMemuat(false));
        }
        return () => {
            aktif = false;
        };
    }, [idUbah, versi]);

    const ubah = (kunci: keyof Form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [kunci]: e.target.value }));

    // Orang tua tersimpan dari profil siswa
    const terimaProfil = (profil: ProfilSiswa | null) => {
        const daftar = profil?.orang_tua ?? [];
        setDaftarOrtu(daftar);
        if (detail) {
            const cocok = daftar.find((o) => o.id === detail.orang_tua_id);
            if (cocok) setOrtu(dariOrangTua(cocok));
            return;
        }
        setOrtu(dariOrangTua(daftar[0]));
    };

    const terkunci = detail?.status === 'selesai';
    const pilihanStatus = detail
        ? STATUS_PANGGILAN.filter((s) => s.value === detail.status || ALUR_STATUS_PANGGILAN[detail.status]!.includes(s.value))
        : STATUS_PANGGILAN.slice(0, 1);

    const reset = () => {
        if (detail) {
            setVersi((v) => v + 1);
            return;
        }
        setForm(formBaru());
        setOrtu(ORTU_KOSONG);
        setFileBaru([]);
    };

    /** Simpan; mengembalikan id pemanggilan, atau null bila gagal/tidak disimpan. */
    const simpan = async (diam = false): Promise<string | null> => {
        const galat = !siswa
            ? 'Pilih kelas dan siswa terlebih dahulu'
            : !form.tanggal_panggilan
              ? 'Tanggal panggilan wajib diisi'
              : !form.kategori
                ? 'Kategori masalah wajib dipilih'
                : !form.alasan.trim()
                  ? 'Alasan pemanggilan wajib diisi'
                  : ortu.nama.trim() && !ortu.hubungan
                    ? 'Pilih hubungan orang tua dengan siswa'
                    : form.status === 'selesai' && !form.hasil_pertemuan.trim()
                      ? 'Isi hasil pertemuan sebelum menandai selesai'
                      : null;
        if (galat) {
            toast.error(galat);
            return null;
        }

        setMenyimpan(true);
        try {
            const orangTuaId = await simpanIsianOrtu(siswa!.siswa_id, ortu, true);
            let id: string;
            if (!detail) {
                const res = await bkApi.buatPemanggilan({
                    siswa_id: siswa!.siswa_id,
                    orang_tua_id: orangTuaId,
                    nomor_surat: teksAtauNull(form.nomor_surat),
                    tanggal_surat: form.tanggal_surat || null,
                    tanggal_panggilan: form.tanggal_panggilan,
                    jam: form.jam || null,
                    tempat: teksAtauNull(form.tempat),
                    kategori: form.kategori,
                    alasan: form.alasan.trim(),
                });
                id = res.data.id;
            } else {
                id = detail.id;
                const lama = dariDetail(detail);
                const kirim: Record<string, unknown> = {};
                KOLOM.forEach((k) => {
                    if (form[k] !== lama[k]) kirim[k] = k === 'status' ? form[k] : teksAtauNull(form[k]);
                });
                if (orangTuaId !== detail.orang_tua_id) kirim.orang_tua_id = orangTuaId;
                if (Object.keys(kirim).length) await bkApi.ubahPemanggilan(id, kirim);
                else if (!fileBaru.length) {
                    if (!diam) toast('Tidak ada perubahan');
                    return id;
                }
            }

            let gagalUnggah = 0;
            for (const f of fileBaru) {
                try {
                    await bkApi.unggahLampiran({ pemanggilan_id: id }, f);
                } catch (err) {
                    gagalUnggah += 1;
                    toast.error(pesanError(err, `Gagal mengunggah ${f.name}`));
                }
            }

            toast.success(detail ? 'Perubahan pemanggilan disimpan' : 'Pemanggilan orang tua disimpan');
            if (gagalUnggah) toast.error(`${gagalUnggah} lampiran gagal diunggah. Coba unggah lagi lewat Ubah.`);
            if (!detail) router.visit(`/bk/pemanggilan?id=${id}`, { replace: true });
            else setVersi((v) => v + 1);
            return id;
        } catch (err) {
            toast.error(pesanError(err, 'Gagal menyimpan pemanggilan'));
            return null;
        } finally {
            setMenyimpan(false);
        }
    };

    const cetakSurat = async () => {
        // Gagal disimpan: id null, pratinjau tidak dibuka.
        setSuratId(terkunci ? detail.id : await simpan(true));
    };

    const nonaktif = terkunci || menyimpan;

    return (
        <AppLayout>
            <Head title="Pemanggilan Orang Tua" />
            {memuat ? (
                <div className={kelasKartu}>
                    <PageLoading label="Memuat pemanggilan..." />
                </div>
            ) : (
                <div className="w-full space-y-5">
                    <KepalaHalaman
                        ikon={Phone}
                        judul={detail ? 'Ubah Pemanggilan Orang Tua' : 'Pemanggilan Orang Tua'}
                        subjudul="Catat surat panggilan, jadwal pertemuan, kehadiran, dan hasil pertemuan dengan orang tua/wali."
                        kanan={
                            <button type="button" onClick={() => router.visit('/bk/pemanggilan/riwayat')} className={kelasTombolGaris}>
                                <History className="w-4 h-4" /> Riwayat Pemanggilan{jumlahRiwayat !== null ? ` (${jumlahRiwayat})` : ''}
                            </button>
                        }
                    />

                    {terkunci && (
                        <p className="flex items-center gap-2 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
                            <Lock className="w-4 h-4" /> Pemanggilan ini sudah selesai dan terkunci. Data hanya dapat dilihat dan suratnya dicetak.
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

                        <hr className="border-gray-100" />

                        <section>
                            <JudulBagian nomor={2} judul="Surat & Jadwal Panggilan" />
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <label className="block">
                                    <span className={kelasLabel}>Nomor Surat</span>
                                    <input
                                        className={kelasMasukan}
                                        value={form.nomor_surat}
                                        onChange={ubah('nomor_surat')}
                                        disabled={nonaktif}
                                        maxLength={60}
                                        placeholder="Contoh: 421.5/BK/014/XI/2026"
                                    />
                                </label>
                                <label className="block">
                                    <span className={kelasLabel}>Tanggal Surat</span>
                                    <input type="date" className={kelasMasukan} value={form.tanggal_surat} onChange={ubah('tanggal_surat')} disabled={nonaktif} />
                                </label>
                                <label className="block">
                                    <span className={kelasLabel}>
                                        Tanggal Panggilan <span className="text-red-500">*</span>
                                    </span>
                                    <input type="date" className={kelasMasukan} value={form.tanggal_panggilan} onChange={ubah('tanggal_panggilan')} disabled={nonaktif} />
                                </label>
                                <label className="block">
                                    <span className={kelasLabel}>Jam</span>
                                    <input type="time" className={kelasMasukan} value={form.jam} onChange={ubah('jam')} disabled={nonaktif} />
                                </label>
                                <label className="block">
                                    <span className={kelasLabel}>Tempat</span>
                                    <input className={kelasMasukan} value={form.tempat} onChange={ubah('tempat')} disabled={nonaktif} maxLength={100} />
                                </label>
                                <label className="block">
                                    <span className={kelasLabel}>
                                        Kategori Masalah <span className="text-red-500">*</span>
                                    </span>
                                    <select className={kelasMasukan} value={form.kategori} onChange={ubah('kategori')} disabled={nonaktif}>
                                        <option value="">-- Pilih kategori --</option>
                                        {KATEGORI_BK.map((k) => (
                                            <option key={k.value} value={k.value}>
                                                {k.label}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                            </div>
                            <label className="block mt-4">
                                <span className={kelasLabel}>
                                    Alasan Pemanggilan <span className="text-red-500">*</span>
                                </span>
                                <textarea rows={3} className={`${kelasMasukan} resize-none`} value={form.alasan} onChange={ubah('alasan')} disabled={nonaktif} />
                            </label>
                            {form.status === 'dijadwal_ulang' && detail && (
                                <p className="mt-2 text-xs text-blue-800 bg-blue-50 rounded-lg px-3 py-2">
                                    Untuk menjadwalkan ulang, ganti Tanggal Panggilan dengan tanggal yang baru.
                                </p>
                            )}
                        </section>

                        <hr className="border-gray-100" />

                        <section>
                            <JudulBagian nomor={3} judul="Orang Tua / Wali" />
                            <IsianOrangTua daftar={daftarOrtu} nilai={ortu} onUbah={setOrtu} nonaktif={nonaktif} labelNama="Nama Orang Tua/Wali" />
                        </section>

                        <hr className="border-gray-100" />

                        <section>
                            <JudulBagian nomor={4} judul="Status & Hasil Pertemuan" keterangan="Diisi setelah pertemuan berlangsung" />
                            <label className="block md:w-1/3">
                                <span className={kelasLabel}>Status</span>
                                <select className={kelasMasukan} value={form.status} onChange={ubah('status')} disabled={nonaktif || !detail}>
                                    {pilihanStatus.map((s) => (
                                        <option key={s.value} value={s.value}>
                                            {s.value === 'dijadwal_ulang' ? 'Dijadwalkan Ulang' : labelDari(STATUS_PANGGILAN, s.value)}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            {!detail && (
                                <p className="mt-2 text-xs text-gray-500">
                                    Status awal selalu Dijadwalkan. Status dan hasil pertemuan diisi lewat Ubah setelah pemanggilan disimpan.
                                </p>
                            )}
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
                                {(
                                    [
                                        ['hasil_pertemuan', 'Hasil Pertemuan', 'Tuliskan ringkasan hasil pertemuan...'],
                                        ['kesepakatan', 'Kesepakatan dengan Orang Tua', 'Tuliskan kesepakatan...'],
                                        ['tindak_lanjut', 'Tindak Lanjut', 'Rencana tindak lanjut...'],
                                    ] as const
                                ).map(([k, label, ph]) => (
                                    <label key={k} className="block">
                                        <span className={kelasLabel}>
                                            {label} {k === 'hasil_pertemuan' && form.status === 'selesai' && <span className="text-red-500">*</span>}
                                        </span>
                                        <textarea
                                            rows={3}
                                            className={`${kelasMasukan} resize-none`}
                                            value={form[k]}
                                            onChange={ubah(k)}
                                            disabled={nonaktif || !detail}
                                            placeholder={ph}
                                        />
                                    </label>
                                ))}
                            </div>
                        </section>

                        <hr className="border-gray-100" />

                        <section>
                            <JudulBagian nomor={5} judul="Lampiran" />
                            <BagianLampiran lampiran={lampiran} fileBaru={fileBaru} setFileBaru={setFileBaru} terkunci={terkunci} menyimpan={menyimpan} />
                        </section>

                        <div className="flex flex-wrap justify-end gap-3 pt-2 border-t border-gray-100">
                            {!terkunci && (
                                <button type="button" onClick={reset} disabled={menyimpan} className={`${kelasTombolGaris} mt-4`}>
                                    Reset
                                </button>
                            )}
                            <button type="button" onClick={() => void cetakSurat()} disabled={menyimpan} className={`${kelasTombolGaris} mt-4`}>
                                <Printer className="w-4 h-4" /> Cetak Surat Panggilan
                            </button>
                            {!terkunci && (
                                <button type="button" onClick={() => void simpan()} disabled={menyimpan} className={`${kelasTombolUtama} mt-4`}>
                                    <Save className="w-4 h-4" /> {menyimpan ? 'Menyimpan...' : detail ? 'Simpan Perubahan' : 'Simpan Pemanggilan'}
                                </button>
                            )}
                        </div>
                    </div>

                    {suratId && <ModalSurat induk={{ pemanggilan_id: suratId }} onTutup={() => setSuratId(null)} />}
                </div>
            )}
        </AppLayout>
    );
}
