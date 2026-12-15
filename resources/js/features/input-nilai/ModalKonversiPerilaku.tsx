import { useState } from 'react';
import toast from 'react-hot-toast';

import { inputNilaiApi, pesanError } from './api';
import { kelasTombolGaris, kelasTombolUtama } from './gaya';
import { ModalDasar } from './Komponen';
import { bacaInputNilai, PREDIKAT_PERILAKU } from './konstanta';
import type { KonversiPerilaku } from './tipe';

interface Props {
    onTutup: () => void;
    mapelId: string;
    konversiAwal: KonversiPerilaku[];
    onTersimpan: () => void;
}

/**
 * Modal "Konversi Nilai Perilaku" (Figma). Guru mengisi angka 0–100 untuk predikat A–E (K-04).
 * Komponen dipasang ulang setiap dibuka, jadi isian awal selalu dari data terbaru.
 */
export default function ModalKonversiPerilaku({ onTutup, mapelId, konversiAwal, onTersimpan }: Props) {
    const [isian, setIsian] = useState<Record<string, string>>(() =>
        Object.fromEntries(konversiAwal.map((k) => [k.predikat, String(k.nilai_angka)])),
    );
    const [menyimpan, setMenyimpan] = useState(false);

    const simpan = async () => {
        const angka: Record<string, number> = {};
        for (const p of PREDIKAT_PERILAKU) {
            const n = bacaInputNilai(isian[p.kode] ?? '');
            if (n === null || n === undefined) {
                toast.error(`Nilai predikat ${p.kode} harus angka 0–100`);
                return;
            }
            angka[p.kode] = n;
        }
        for (let i = 1; i < PREDIKAT_PERILAKU.length; i += 1) {
            const atas = PREDIKAT_PERILAKU[i - 1]!.kode;
            const bawah = PREDIKAT_PERILAKU[i]!.kode;
            if (angka[bawah]! > angka[atas]!) {
                toast.error(`Nilai ${bawah} tidak boleh lebih tinggi dari ${atas}`);
                return;
            }
        }

        setMenyimpan(true);
        try {
            await inputNilaiApi.simpanKonversiPerilaku(mapelId, angka);
            toast.success('Konversi nilai perilaku disimpan');
            onTersimpan();
            onTutup();
        } catch (err) {
            toast.error(pesanError(err, 'Gagal menyimpan konversi'));
        } finally {
            setMenyimpan(false);
        }
    };

    return (
        <ModalDasar
            onTutup={onTutup}
            judul="Konversi Nilai Perilaku"
            subjudul="Isi nilai angka untuk setiap predikat. Nilai ini dipakai saat Perilaku dihitung di Nilai Akhir."
            footer={
                <>
                    <button type="button" onClick={onTutup} className={kelasTombolGaris}>
                        Batal
                    </button>
                    <button type="button" onClick={simpan} disabled={menyimpan} className={kelasTombolUtama}>
                        {menyimpan ? 'Menyimpan...' : 'Simpan Konversi'}
                    </button>
                </>
            }
        >
            <div className="flex justify-between text-[11px] font-semibold text-gray-500 uppercase mb-2">
                <span>Predikat</span>
                <span className="w-36">Nilai angka (0–100)</span>
            </div>
            <div className="space-y-2.5">
                {PREDIKAT_PERILAKU.map((p) => (
                    <div key={p.kode} className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <span className="w-7 h-7 rounded-md bg-blue-50 text-[var(--smk-primary)] font-bold text-sm flex items-center justify-center">
                                {p.kode}
                            </span>
                            <span className="text-sm text-gray-800">{p.label}</span>
                        </div>
                        <input
                            type="number"
                            min="0"
                            max="100"
                            value={isian[p.kode] ?? ''}
                            onChange={(e) => setIsian((s) => ({ ...s, [p.kode]: e.target.value }))}
                            placeholder="Isi nilai..."
                            aria-label={`Nilai angka predikat ${p.kode}`}
                            className="w-36 px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                        />
                    </div>
                ))}
            </div>
            <p className="mt-4 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2.5">
                Nilai harus berurutan (A &gt; B &gt; C &gt; D &gt; E). Selama konversi belum diisi lengkap, Perilaku tetap
                dicatat tetapi tidak ikut dihitung di Nilai Akhir.
            </p>
        </ModalDasar>
    );
}
