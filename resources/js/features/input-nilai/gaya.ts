/** Kelas Tailwind yang dipakai berulang di halaman Input Nilai. */

export const kelasTombolUtama =
    'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-[var(--smk-primary)] hover:bg-[var(--smk-primary-dark)] disabled:opacity-60 transition-colors';

export const kelasTombolGaris =
    'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-gray-700 bg-white border border-gray-200 hover:bg-gray-50 disabled:opacity-60 transition-colors';

export const kelasInputNilai = (salah: boolean): string =>
    `w-14 text-center px-1.5 py-1.5 rounded-lg border text-sm focus:outline-none focus:ring-2 ${
        salah ? 'border-red-400 bg-red-50 focus:ring-red-400' : 'border-gray-200 focus:ring-blue-400'
    }`;

export const kelasPilihan =
    'w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-400';
