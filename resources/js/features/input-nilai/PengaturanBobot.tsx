import { useState } from 'react';
import toast from 'react-hot-toast';

import { inputNilaiApi, pesanError } from './api';
import { BOBOT_DEFAULT, KOMPONEN_BOBOT } from './konstanta';
import type { Bobot, KunciBobot } from './tipe';

interface Props {
    mapelId: string;
    semester: string;
    bobotAwal: Bobot;
    onTersimpan: () => void;
    onBukaKonversi: () => void;
}

/**
 * Panel kuning "Pengaturan Bobot Nilai" (Figma Frame 2).
 * Total harus tepat 100%. Disimpan per pengampu dan semester.
 */
export default function PengaturanBobot({ mapelId, semester, bobotAwal, onTersimpan, onBukaKonversi }: Props) {
    const [bobot, setBobot] = useState<Record<KunciBobot, number | ''>>(() => ({ ...bobotAwal }));
    const [menyimpan, setMenyimpan] = useState(false);

    const total = KOMPONEN_BOBOT.reduce((j, k) => j + Number(bobot[k.key] || 0), 0);
    const valid = total === 100;
    const berubah = KOMPONEN_BOBOT.some((k) => Number(bobot[k.key]) !== Number(bobotAwal[k.key]));

    const ubah = (key: KunciBobot, teks: string) => {
        const n = teks === '' ? '' : Math.max(0, Math.min(100, Number(teks)));
        setBobot((b) => ({ ...b, [key]: n }));
    };

    const simpan = async () => {
        setMenyimpan(true);
        try {
            const data: Record<string, unknown> = { semester };
            KOMPONEN_BOBOT.forEach((k) => {
                data[k.key] = Number(bobot[k.key]);
            });
            await inputNilaiApi.simpanBobot(mapelId, data);
            toast.success('Bobot nilai disimpan');
            onTersimpan();
        } catch (err) {
            toast.error(pesanError(err, 'Gagal menyimpan bobot'));
        } finally {
            setMenyimpan(false);
        }
    };

    return (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 md:p-5 mb-4">
            <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
                <div>
                    <h3 className="font-bold text-amber-800 text-sm">Pengaturan Bobot Nilai</h3>
                    <p className="text-xs text-amber-700 mt-0.5">
                        Total bobot harus tepat 100%. Saat ini:{' '}
                        <span className={`font-bold ${valid ? 'text-green-700' : 'text-red-600'}`}>{total}%</span>. Jika
                        belum ada penilaian harian, bobot Harian dibagi proporsional ke komponen lain.
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <button
                        type="button"
                        onClick={onBukaKonversi}
                        className="text-xs px-3 py-1.5 bg-white border border-blue-200 text-blue-700 rounded-lg hover:bg-blue-50 font-semibold"
                    >
                        Konversi Perilaku
                    </button>
                    <button
                        type="button"
                        onClick={() => setBobot({ ...BOBOT_DEFAULT })}
                        className="text-xs px-3 py-1.5 bg-white border border-amber-300 text-amber-700 rounded-lg hover:bg-amber-100 font-semibold"
                    >
                        Reset default
                    </button>
                    <button
                        type="button"
                        onClick={simpan}
                        disabled={menyimpan || !valid || !berubah}
                        className="text-xs px-3 py-1.5 bg-amber-600 text-white rounded-lg hover:bg-amber-700 font-semibold disabled:opacity-50"
                    >
                        {menyimpan ? 'Menyimpan...' : 'Simpan bobot'}
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
                {KOMPONEN_BOBOT.map((k) => (
                    <label key={k.key} className="block">
                        <span className="block text-[11px] font-semibold text-gray-600 mb-1">{k.label}</span>
                        <span className="relative block">
                            <input
                                type="number"
                                min="0"
                                max="100"
                                value={bobot[k.key]}
                                onChange={(e) => ubah(k.key, e.target.value)}
                                aria-label={`Bobot ${k.label}`}
                                className={`w-full px-3 py-2 pr-7 rounded-xl border text-sm bg-white focus:outline-none focus:ring-2 ${
                                    valid ? 'border-amber-200 focus:ring-amber-400' : 'border-red-300 focus:ring-red-400'
                                }`}
                            />
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400">%</span>
                        </span>
                    </label>
                ))}
            </div>
        </div>
    );
}
