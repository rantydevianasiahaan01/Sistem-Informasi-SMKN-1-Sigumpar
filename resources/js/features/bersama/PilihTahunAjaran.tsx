import type { TahunAjaran } from '@/features/input-nilai/tipe';

interface Props {
    nilai: string;
    onUbah: (id: string) => void;
    daftar: TahunAjaran[];
    /** null = tanpa label di atas (label tetap dipakai sebagai aria-label). */
    label?: string | null;
    className?: string;
    kelasPilihan?: string;
}

/** Pilihan tahun ajaran (pengganti TahunAjaranSelect lama). */
export default function PilihTahunAjaran({
    nilai,
    onUbah,
    daftar,
    label = 'Tahun Ajaran',
    className = 'min-w-44',
    kelasPilihan = 'w-full border border-gray-300 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100',
}: Props) {
    return (
        <label className={`block ${className}`}>
            {label && <span className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-1.5">{label}</span>}
            <select
                value={nilai}
                onChange={(e) => onUbah(e.target.value)}
                disabled={daftar.length === 0}
                aria-label="Tahun Ajaran"
                className={kelasPilihan}
            >
                {daftar.length === 0 && <option value="">Tahun aktif</option>}
                {daftar.map((t) => (
                    <option key={t.id} value={t.id}>
                        {t.label}
                        {t.is_active ? ' (aktif)' : ''}
                    </option>
                ))}
            </select>
        </label>
    );
}
