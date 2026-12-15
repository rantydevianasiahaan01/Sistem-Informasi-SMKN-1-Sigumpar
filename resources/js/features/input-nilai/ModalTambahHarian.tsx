import { useState, type ChangeEvent, type FormEvent } from 'react';
import toast from 'react-hot-toast';
import { Plus, Save } from 'lucide-react';

import { inputNilaiApi, pesanError } from './api';
import { kelasTombolGaris, kelasTombolUtama } from './gaya';
import { ModalDasar } from './Komponen';
import { hariIni, JENIS_HARIAN } from './konstanta';
import type { PenilaianHarian } from './tipe';

const kelasMasukan =
    'w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400';

interface Props {
    onTutup: () => void;
    mapelId: string;
    semester: string;
    subjudul: string;
    onTersimpan: () => void;
    penilaian: PenilaianHarian | null;
}

interface Isian {
    judul: string;
    jenis: string;
    tanggal: string;
    keterangan: string;
}

/**
 * Modal "Tambah Penilaian Harian" (Figma). Nomor P dibuat otomatis oleh server (K-01).
 * Bila `penilaian` diisi, modal menjadi "Ubah Penilaian Harian" (AC-05-06): judul, jenis,
 * tanggal, dan keterangan diubah; nomor P dan nilai siswa tidak berubah.
 */
export default function ModalTambahHarian({ onTutup, mapelId, semester, subjudul, onTersimpan, penilaian }: Props) {
    const [form, setForm] = useState<Isian>(() =>
        penilaian
            ? { judul: penilaian.judul, jenis: penilaian.jenis, tanggal: penilaian.tanggal, keterangan: penilaian.keterangan ?? '' }
            : { judul: '', jenis: 'kuis', tanggal: hariIni(), keterangan: '' },
    );
    const [menyimpan, setMenyimpan] = useState(false);

    const ubah = (kunci: keyof Isian) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
        setForm((f) => ({ ...f, [kunci]: e.target.value }));

    const simpan = async (e?: FormEvent) => {
        e?.preventDefault();
        if (!form.judul.trim()) {
            toast.error('Judul penilaian wajib diisi');
            return;
        }
        if (!form.tanggal) {
            toast.error('Tanggal wajib diisi');
            return;
        }
        const isian = {
            judul: form.judul.trim(),
            jenis: form.jenis,
            tanggal: form.tanggal,
            keterangan: form.keterangan.trim() || null,
        };
        if (
            penilaian &&
            isian.judul === penilaian.judul &&
            isian.jenis === penilaian.jenis &&
            isian.tanggal === penilaian.tanggal &&
            isian.keterangan === penilaian.keterangan
        ) {
            onTutup();
            return;
        }
        setMenyimpan(true);
        try {
            const res = penilaian
                ? await inputNilaiApi.simpanHarian(penilaian.id, isian)
                : await inputNilaiApi.buatHarian(mapelId, { semester, ...isian });
            toast.success(res.message);
            onTersimpan();
            onTutup();
        } catch (err) {
            toast.error(pesanError(err, penilaian ? 'Gagal mengubah penilaian harian' : 'Gagal membuat penilaian harian'));
        } finally {
            setMenyimpan(false);
        }
    };

    return (
        <ModalDasar
            onTutup={onTutup}
            judul={penilaian ? `Ubah Penilaian ${penilaian.kode}` : 'Tambah Penilaian Harian'}
            subjudul={subjudul}
            footer={
                <>
                    <button type="button" onClick={onTutup} className={kelasTombolGaris}>
                        Batal
                    </button>
                    <button type="button" onClick={() => void simpan()} disabled={menyimpan} className={kelasTombolUtama}>
                        {penilaian ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                        {menyimpan ? 'Menyimpan...' : penilaian ? 'Simpan Perubahan' : 'Tambah & Isi Nilai'}
                    </button>
                </>
            }
        >
            <form onSubmit={simpan} className="space-y-4">
                <label className="block">
                    <span className="block text-sm font-semibold text-gray-800 mb-1.5">
                        Judul Penilaian <span className="text-red-500">*</span>
                    </span>
                    <input
                        type="text"
                        maxLength={150}
                        value={form.judul}
                        onChange={ubah('judul')}
                        placeholder="Contoh: Kuis Bab 3 – Array dan Perulangan"
                        aria-label="Judul Penilaian"
                        className={kelasMasukan}
                    />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block">
                        <span className="block text-sm font-semibold text-gray-800 mb-1.5">
                            Jenis <span className="text-red-500">*</span>
                        </span>
                        <select value={form.jenis} onChange={ubah('jenis')} aria-label="Jenis" className={`${kelasMasukan} bg-white`}>
                            {JENIS_HARIAN.map((j) => (
                                <option key={j.value} value={j.value}>
                                    {j.label}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label className="block">
                        <span className="block text-sm font-semibold text-gray-800 mb-1.5">
                            Tanggal <span className="text-red-500">*</span>
                        </span>
                        <input type="date" value={form.tanggal} onChange={ubah('tanggal')} aria-label="Tanggal" className={kelasMasukan} />
                    </label>
                </div>

                <label className="block">
                    <span className="block text-sm font-semibold text-gray-800 mb-1.5">Keterangan (opsional)</span>
                    <textarea
                        rows={3}
                        value={form.keterangan}
                        onChange={ubah('keterangan')}
                        placeholder="Materi atau catatan singkat penilaian..."
                        aria-label="Keterangan"
                        className={`${kelasMasukan} resize-none`}
                    />
                </label>

                <p className="text-xs text-blue-800 bg-blue-50 rounded-xl px-3 py-2.5">
                    {penilaian
                        ? `Nomor ${penilaian.kode} dan nilai siswa yang sudah diisi tidak berubah.`
                        : 'Kolom nilai baru akan ditambahkan ke tabel. Jenis yang tersedia: Kuis, Tugas Harian, Ulangan Harian, Lisan, Lainnya.'}
                </p>
            </form>
        </ModalDasar>
    );
}
