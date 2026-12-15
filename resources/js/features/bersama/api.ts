import axios from 'axios';

import type { Jawaban } from '@/features/input-nilai/api';
import type { TahunAjaran } from '@/features/input-nilai/tipe';

/** Daftar tahun ajaran untuk filter halaman (bisa dibaca semua peran). */
export const getDaftarTahunAjaran = async (): Promise<Jawaban<TahunAjaran[]>> =>
    (await axios.get<Jawaban<TahunAjaran[]>>('/tahun-ajaran/daftar')).data;
