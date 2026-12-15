/**
 * Bentuk data yang dikirim server ke halaman Inertia.
 *
 * Satu sumber kebenaran untuk tipe data yang sama di banyak halaman —
 * mengubah bentuk di sini cukup untuk ikut berubah di semua pemakai.
 */

import type { ErrorBag, Errors } from '@inertiajs/core';

/** Nama peran yang ada di sistem. */
export const PERAN = [
    'kepala-sekolah',
    'waka-sekolah',
    'tata-usaha',
    'wali-kelas',
    'guru-mapel',
    'pramuka',
    'vokasi',
    'bk',
] as const;

export type Peran = (typeof PERAN)[number];

/** Semester localizada. */
export type Semester = 'ganjil' | 'genap';

/** Data pengguna yang sedang login. */
export interface AuthUser {
    id: number | string;
    username: string | null;
    nama_lengkap: string | null;
    email: string | null;
    foto_profil: string | null;
    peran: Peran[];
    guru_id: string | number | null;
}

/** Props dasar yang selalu ada di setiap halaman. */
export interface SharedProps {
    auth: {
        user: AuthUser | null;
    };
    flash: {
        sukses: string | null;
        error: string | null;
    };
    errors: Errors & ErrorBag;
    /**
     * Inertia menambah props lain ke halaman (mis. `can` atau data partial),
     * sehingga tipe props harus menerima indeks string.
     */
    [key: string]: unknown;
}
