import type { ReactNode } from 'react';

import { PageLoading, Paginasi } from '@/features/input-nilai/Komponen';
import type { Pagination } from '@/hooks/usePagination';

/** Komponen tabel absensi bersama (presensi wali kelas, absensi pramuka), meniru tampilan sistem lama. */

export const WARNA_STATUS: Record<string, string> = {
    hadir: 'bg-green-500 text-white',
    izin: 'bg-yellow-400 text-white',
    sakit: 'bg-blue-500 text-white',
    alpa: 'bg-red-500 text-white',
    terlambat: 'bg-orange-400 text-white',
};

export const BADGE_STATUS: Record<string, string> = {
    hadir: 'bg-green-100 text-green-700',
    izin: 'bg-yellow-100 text-yellow-700',
    sakit: 'bg-blue-100 text-blue-700',
    alpa: 'bg-red-100 text-red-700',
    terlambat: 'bg-orange-100 text-orange-700',
};

const WARNA_ANGKA: Record<string, string> = {
    hadir: 'text-green-600',
    izin: 'text-yellow-600',
    sakit: 'text-blue-600',
    alpa: 'text-red-600',
    terlambat: 'text-orange-500',
};

export const labelStatus = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

export interface IsianAbsensi {
    status: string;
    keterangan: string;
}

export interface SiswaAbsensi {
    id: string;
    nisn: string | null;
    nama_lengkap: string;
}

export function BarisKosong({ kolom, ikon, pesan }: { kolom: number; ikon: string; pesan: string }) {
    return (
        <tr>
            <td colSpan={kolom} className="py-16 text-center text-gray-400">
                <p className="text-4xl mb-2">{ikon}</p>
                <p>{pesan}</p>
            </td>
        </tr>
    );
}

export function BarisMemuat({ kolom, label }: { kolom: number; label: string }) {
    return (
        <tr>
            <td colSpan={kolom} className="px-4 md:px-6 py-4">
                <PageLoading label={label} />
            </td>
        </tr>
    );
}

/** Kartu jumlah per status (attendance-summary lama). */
export function RingkasanStatus({ items }: { items: { label: string; nilai: number; kelas?: string }[] }) {
    return (
        <div className="flex flex-nowrap gap-3 overflow-x-auto pb-1 md:grid md:grid-cols-6 md:overflow-x-visible md:pb-0 [&>*]:min-w-[110px] [&>*]:flex-[1_0_110px]">
            {items.map((item) => (
                <div key={item.label} className={`rounded-xl p-3 text-center border border-gray-200 ${item.kelas ?? 'bg-white text-gray-800'}`}>
                    <p className="text-xs font-semibold opacity-70 mb-1">{item.label}</p>
                    <p className="text-2xl font-bold" data-testid={`ringkasan-${item.label.toLowerCase()}`}>
                        {item.nilai}
                    </p>
                </div>
            ))}
        </div>
    );
}

/** Tabel isian status per siswa: tombol status + keterangan. */
export function TabelIsianAbsensi({
    pg,
    isian,
    status,
    onUbah,
    kosong,
}: {
    pg: Pagination<SiswaAbsensi>;
    isian: Record<string, IsianAbsensi>;
    status: readonly string[];
    onUbah: (siswaId: string, ubah: Partial<IsianAbsensi>) => void;
    /** Isi tbody bila tidak ada baris (memuat/kosong); null = tampilkan baris. */
    kosong: ReactNode;
}) {
    return (
        <>
            <div className="overflow-x-auto">
                <table className="w-full text-sm">
                    <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase tracking-wider">
                        <tr>
                            <th className="px-5 py-3 text-left">No</th>
                            <th className="px-5 py-3 text-left">Nama Siswa</th>
                            <th className="px-5 py-3 text-left">NISN</th>
                            <th className="px-5 py-3 text-center">Status</th>
                            <th className="px-5 py-3 text-left">Keterangan</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                        {kosong ??
                            pg.items.map((siswa, index) => (
                                <tr key={siswa.id} className="hover:bg-gray-50/70">
                                    <td className="px-5 py-3 text-gray-400">{pg.startIndex + index + 1}</td>
                                    <td className="px-5 py-3 font-semibold text-gray-800">{siswa.nama_lengkap}</td>
                                    <td className="px-5 py-3 text-gray-500 text-xs">{siswa.nisn ?? '-'}</td>
                                    <td className="px-5 py-3">
                                        <div className="flex flex-nowrap justify-start gap-1.5 overflow-x-auto" role="group" aria-label={`Status ${siswa.nama_lengkap}`}>
                                            {status.map((s) => {
                                                const aktif = isian[siswa.id]!.status === s;
                                                return (
                                                    <button
                                                        key={s}
                                                        type="button"
                                                        aria-pressed={aktif}
                                                        onClick={() => onUbah(siswa.id, { status: s })}
                                                        className={`shrink-0 whitespace-nowrap px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                                                            aktif ? `${WARNA_STATUS[s]} ring-2 ring-offset-1 ring-current shadow` : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                                                        }`}
                                                    >
                                                        {s}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </td>
                                    <td className="px-5 py-3">
                                        <input
                                            type="text"
                                            value={isian[siswa.id]!.keterangan}
                                            onChange={(e) => onUbah(siswa.id, { keterangan: e.target.value })}
                                            placeholder="Opsional"
                                            aria-label={`Keterangan ${siswa.nama_lengkap}`}
                                            className="w-full min-w-[180px] border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        />
                                    </td>
                                </tr>
                            ))}
                    </tbody>
                </table>
            </div>
            <div className="px-4 md:px-6 py-3">
                <Paginasi pagination={pg} label="siswa" />
            </div>
        </>
    );
}

export type BarisRekap = { siswa_id: string; nisn: string | null; nama_lengkap: string; total: number; persen_hadir: number } & Record<
    string,
    number | string | null
>;

/** Tabel rekap jumlah tiap status per siswa + total + persen hadir (hijau bila ≥ 75%). */
export function TabelRekapAbsensi({
    pg,
    status,
    kosong,
    tampilNisn = false,
}: {
    pg: Pagination<BarisRekap>;
    status: readonly string[];
    kosong: ReactNode;
    tampilNisn?: boolean;
}) {
    return (
        <>
            <div className="overflow-x-auto">
                <table className="w-full text-sm">
                    <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase tracking-wider">
                        <tr>
                            <th className="px-5 py-3 text-left">No</th>
                            <th className="px-5 py-3 text-left">Nama Siswa</th>
                            {tampilNisn && <th className="px-5 py-3 text-left">NISN</th>}
                            {status.map((s) => (
                                <th key={s} className="px-5 py-3 text-center">
                                    {labelStatus(s)}
                                </th>
                            ))}
                            <th className="px-5 py-3 text-center">Total</th>
                            <th className="px-5 py-3 text-center">% Hadir</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                        {kosong ??
                            pg.items.map((r, index) => (
                                <tr key={r.siswa_id} className="hover:bg-gray-50/70">
                                    <td className="px-5 py-3 text-gray-400">{pg.startIndex + index + 1}</td>
                                    <td className="px-5 py-3 font-semibold text-gray-800">{r.nama_lengkap}</td>
                                    {tampilNisn && <td className="px-5 py-3 text-gray-500 text-xs">{r.nisn ?? '-'}</td>}
                                    {status.map((s) => (
                                        <td key={s} className={`px-5 py-3 text-center font-bold ${WARNA_ANGKA[s]}`}>
                                            {r[s]}
                                        </td>
                                    ))}
                                    <td className="px-5 py-3 text-center text-gray-600 font-bold">{r.total}</td>
                                    <td className="px-5 py-3 text-center">
                                        <span
                                            className={`text-xs font-bold px-2 py-1 rounded-full ${
                                                r.persen_hadir >= 75 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                                            }`}
                                        >
                                            {r.persen_hadir}%
                                        </span>
                                    </td>
                                </tr>
                            ))}
                    </tbody>
                </table>
            </div>
            <div className="px-4 md:px-6 py-3">
                <Paginasi pagination={pg} label="siswa" />
            </div>
        </>
    );
}

/** Baris Excel rekap (Hadir, Izin, ... Total, Persentase Hadir). */
export const barisExcelRekap = (rows: BarisRekap[], status: readonly string[], tampilNisn = false): Record<string, string | number>[] =>
    rows.map((r, i) => {
        const baris: Record<string, string | number> = { No: i + 1, 'Nama Siswa': r.nama_lengkap };
        if (tampilNisn) baris.NISN = r.nisn ?? '-';
        status.forEach((s) => {
            baris[labelStatus(s)] = Number(r[s]);
        });
        baris.Total = r.total;
        baris['Persentase Hadir'] = `${r.persen_hadir}%`;
        return baris;
    });

export const kelasLabel = 'block text-xs font-bold text-gray-500 uppercase tracking-widest mb-1.5';
export const kelasKontrol =
    'w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100';
export const kelasTombolBiru =
    'px-6 py-2.5 bg-[var(--smk-primary)] hover:bg-[var(--smk-primary-dark)] disabled:opacity-60 text-white font-bold text-sm rounded-xl transition-all';

/** Simpan baris ke file Excel. */
export { unduhExcel } from './excel';
