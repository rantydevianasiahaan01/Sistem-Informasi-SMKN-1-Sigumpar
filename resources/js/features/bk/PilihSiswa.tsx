import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';

import { pesanError } from '@/features/input-nilai/api';

import { ambilSemuaSiswa, bkApi, type OrangTua, type ProfilSiswa, type SiswaBk } from './api';
import { HUBUNGAN, inisial, kelasLabel, kelasMasukan, labelHubungan, teksAtauNull } from './konstanta';

/**
 * Bagian "Data Siswa" di form BK: pilih kelas lalu siswa. Setelah siswa dipilih,
 * profil BK-nya dimuat untuk kartu ringkas ("n catatan BK sebelumnya") dan dikirim
 * ke induk lewat onProfil (berisi orang_tua). Mode ubah (siswaTetap): siswa tetap.
 */
export default function PilihSiswa({
    onUbah,
    onProfil,
    siswaTetap = null,
    abaikanSatu = false,
}: {
    onUbah: (siswa: SiswaBk | null) => void;
    onProfil: (profil: ProfilSiswa | null) => void;
    siswaTetap?: SiswaBk | null;
    abaikanSatu?: boolean;
}) {
    const [daftar, setDaftar] = useState<SiswaBk[]>([]);
    const [memuat, setMemuat] = useState(!siswaTetap);
    const [kelas, setKelas] = useState('');
    const [siswaId, setSiswaId] = useState('');
    const [profil, setProfil] = useState<ProfilSiswa | null>(null);

    useEffect(() => {
        let aktif = true;
        if (siswaTetap) {
            bkApi
                .profilSiswa(siswaTetap.siswa_id)
                .then((res) => {
                    if (!aktif) return;
                    setProfil(res.data);
                    onProfil(res.data);
                })
                .catch(() => undefined);
        } else {
            ambilSemuaSiswa()
                .then((d) => aktif && setDaftar(d))
                .catch((err: unknown) => aktif && toast.error(pesanError(err, 'Gagal memuat daftar siswa')))
                .finally(() => aktif && setMemuat(false));
        }
        return () => {
            aktif = false;
        };
        // Dimuat sekali per pemasangan (induk memasang ulang lewat key)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const daftarKelas = useMemo(() => [...new Set(daftar.map((s) => s.nama_kelas).filter((k): k is string => Boolean(k)))].sort(), [daftar]);
    const siswaKelas = daftar.filter((s) => s.nama_kelas === kelas);

    const pilihSiswa = async (id: string) => {
        setSiswaId(id);
        setProfil(null);
        const siswa = daftar.find((s) => s.siswa_id === id) ?? null;
        onUbah(siswa);
        onProfil(null);
        if (!siswa) return;
        try {
            const res = await bkApi.profilSiswa(siswa.siswa_id);
            setProfil(res.data);
            onProfil(res.data);
        } catch (err) {
            toast.error(pesanError(err, 'Gagal memuat profil siswa'));
        }
    };

    const siswa = siswaTetap ?? daftar.find((s) => s.siswa_id === siswaId);
    const jumlahCatatan = profil
        ? profil.pemanggilan.length + profil.pendampingan.length + profil.pengembalian.length - (abaikanSatu ? 1 : 0)
        : null;

    return (
        <div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="block">
                    <span className={kelasLabel}>
                        Kelas <span className="text-red-500">*</span>
                    </span>
                    {siswaTetap ? (
                        <input className={kelasMasukan} value={siswaTetap.nama_kelas || '–'} disabled readOnly />
                    ) : (
                        <select
                            className={kelasMasukan}
                            value={kelas}
                            disabled={memuat}
                            onChange={(e) => {
                                setKelas(e.target.value);
                                void pilihSiswa('');
                            }}
                        >
                            <option value="">{memuat ? 'Memuat...' : '-- Pilih kelas --'}</option>
                            {daftarKelas.map((k) => (
                                <option key={k} value={k}>
                                    {k}
                                </option>
                            ))}
                        </select>
                    )}
                </label>
                <label className="block">
                    <span className={kelasLabel}>
                        Siswa <span className="text-red-500">*</span>
                    </span>
                    {siswaTetap ? (
                        <input className={kelasMasukan} value={siswaTetap.nama_lengkap} disabled readOnly />
                    ) : (
                        <select className={kelasMasukan} value={siswaId} disabled={!kelas} onChange={(e) => void pilihSiswa(e.target.value)}>
                            <option value="">-- Pilih siswa --</option>
                            {siswaKelas.map((s) => (
                                <option key={s.siswa_id} value={s.siswa_id}>
                                    {s.nama_lengkap}
                                </option>
                            ))}
                        </select>
                    )}
                </label>
            </div>

            {siswa && (
                <div className="mt-4 inline-flex items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5">
                    <span className="w-8 h-8 rounded-full bg-white border border-gray-200 text-gray-600 text-[11px] font-bold flex items-center justify-center">
                        {inisial(siswa.nama_lengkap)}
                    </span>
                    <div>
                        <div className="text-sm font-semibold text-gray-900">{siswa.nama_lengkap}</div>
                        <div className="text-[11px] text-gray-500">
                            {siswa.nama_kelas || '–'} · NISN {siswa.nisn || '–'}
                        </div>
                    </div>
                    {jumlahCatatan !== null && (
                        <span className="ml-2 text-[11px] px-2.5 py-1 rounded-full bg-gray-200/70 text-gray-700">
                            {jumlahCatatan} catatan BK sebelumnya
                        </span>
                    )}
                </div>
            )}
        </div>
    );
}

export interface IsianOrtu {
    id: string;
    nama: string;
    hubungan: string;
    no_hp: string;
}

export const ORTU_KOSONG: IsianOrtu = { id: '', nama: '', hubungan: '', no_hp: '' };

export const dariOrangTua = (o: OrangTua | undefined): IsianOrtu =>
    o ? { id: o.id, nama: o.nama, hubungan: o.hubungan, no_hp: o.no_hp ?? '' } : ORTU_KOSONG;

/**
 * Isian orang tua/wali. Orang tua yang sudah tersimpan untuk siswa ini bisa dipilih
 * dari daftar (TC QA), atau diketik baru. Mengubah nama/hubungan membuat isian
 * menjadi orang tua baru; saat disimpan server menyamakan dengan data yang sudah ada.
 */
export function IsianOrangTua({
    daftar,
    nilai,
    onUbah,
    nonaktif,
    labelNama,
    tampilHp = true,
}: {
    daftar: OrangTua[];
    nilai: IsianOrtu;
    onUbah: (n: IsianOrtu) => void;
    nonaktif: boolean;
    labelNama: string;
    tampilHp?: boolean;
}) {
    const ubah = (kunci: 'nama' | 'hubungan' | 'no_hp') => (e: { target: { value: string } }) =>
        onUbah({ ...nilai, [kunci]: e.target.value, id: kunci === 'no_hp' ? nilai.id : '' });

    return (
        <div className="space-y-4">
            {daftar.length > 0 && (
                <label className="block md:w-1/2">
                    <span className={kelasLabel}>Orang Tua Tersimpan</span>
                    <select
                        className={kelasMasukan}
                        value={nilai.id}
                        disabled={nonaktif}
                        onChange={(e) => onUbah(e.target.value ? dariOrangTua(daftar.find((o) => o.id === e.target.value)) : ORTU_KOSONG)}
                    >
                        <option value="">+ Ketik orang tua/wali baru</option>
                        {daftar.map((o) => (
                            <option key={o.id} value={o.id}>
                                {o.nama} ({labelHubungan(o.hubungan)})
                            </option>
                        ))}
                    </select>
                </label>
            )}
            <div className={`grid grid-cols-1 gap-4 ${tampilHp ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
                <label className="block">
                    <span className={kelasLabel}>{labelNama}</span>
                    <input className={kelasMasukan} value={nilai.nama} onChange={ubah('nama')} disabled={nonaktif} maxLength={150} />
                </label>
                <label className="block">
                    <span className={kelasLabel}>
                        Hubungan dengan Siswa {nilai.nama.trim() && <span className="text-red-500">*</span>}
                    </span>
                    <select className={kelasMasukan} value={nilai.hubungan} onChange={ubah('hubungan')} disabled={nonaktif}>
                        <option value="">-- Pilih --</option>
                        {HUBUNGAN.map((h) => (
                            <option key={h.value} value={h.value}>
                                {h.label}
                            </option>
                        ))}
                    </select>
                </label>
                {tampilHp && (
                    <label className="block">
                        <span className={kelasLabel}>No. HP Orang Tua</span>
                        <input
                            className={kelasMasukan}
                            value={nilai.no_hp}
                            onChange={ubah('no_hp')}
                            disabled={nonaktif}
                            maxLength={20}
                            placeholder="08xx-xxxx-xxxx"
                        />
                    </label>
                )}
            </div>
        </div>
    );
}

/** Simpan isian orang tua (bila diisi) lalu kembalikan id-nya untuk catatan BK. */
export async function simpanIsianOrtu(siswaId: string, ortu: IsianOrtu, denganHp: boolean): Promise<string | null> {
    if (!ortu.nama.trim()) return null;
    const res = await bkApi.simpanOrangTua(siswaId, {
        nama: ortu.nama.trim(),
        hubungan: ortu.hubungan,
        ...(denganHp ? { no_hp: teksAtauNull(ortu.no_hp) } : {}),
    });
    return res.data.id;
}
