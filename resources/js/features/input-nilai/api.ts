import axios from 'axios';

import type { Pengampu, PenilaianHarian, RiwayatNilai, TabelNilai, TahunAjaran } from './tipe';

/**
 * API Input Nilai. Kontrak sama dengan `/api/student/nilai` sistem lama,
 * dipasang di `/guru/nilai` dengan sesi Laravel (CSRF dikirim otomatis oleh axios).
 * "Pengampu" = satu mapel di satu kelas milik guru yang login; id-nya dipakai sebagai {mapelId}.
 */
const dasar = '/guru/nilai';

export interface Jawaban<T> {
    success: boolean;
    message: string;
    data: T;
}

const ambil = async <T>(janji: Promise<{ data: Jawaban<T> }>): Promise<Jawaban<T>> => (await janji).data;

export const inputNilaiApi = {
    getTahunAjaran: () => ambil<TahunAjaran[]>(axios.get(`${dasar}/tahun-ajaran`)),

    getPengampu: (params?: { tahun_ajaran_id?: string }) =>
        ambil<Pengampu[]>(axios.get(`${dasar}/pengampu`, { params })),

    getTabelNilai: (mapelId: string, params: { semester: string }) =>
        ambil<TabelNilai>(axios.get(`${dasar}/pengampu/${mapelId}`, { params })),

    simpanNilai: (mapelId: string, data: Record<string, unknown>) =>
        ambil<unknown>(axios.put(`${dasar}/pengampu/${mapelId}`, data)),

    simpanBobot: (mapelId: string, data: Record<string, unknown>) =>
        ambil<unknown>(axios.put(`${dasar}/pengampu/${mapelId}/bobot`, data)),

    simpanKonversiPerilaku: (mapelId: string, data: Record<string, number>) =>
        ambil<unknown>(axios.put(`${dasar}/pengampu/${mapelId}/konversi-perilaku`, data)),

    getRiwayat: (mapelId: string, params: { semester: string }) =>
        ambil<RiwayatNilai>(axios.get(`${dasar}/pengampu/${mapelId}/riwayat`, { params })),

    buatHarian: (mapelId: string, data: Record<string, unknown>) =>
        ambil<PenilaianHarian>(axios.post(`${dasar}/pengampu/${mapelId}/harian`, data)),

    simpanHarian: (id: string, data: Record<string, unknown>) =>
        ambil<PenilaianHarian>(axios.put(`${dasar}/harian/${id}`, data)),

    hapusHarian: (id: string) => ambil<null>(axios.delete(`${dasar}/harian/${id}`)),
};

/** Pesan error dari server, atau pesan cadangan. */
export const pesanError = (err: unknown, cadangan: string): string => {
    if (axios.isAxiosError<{ message?: string }>(err)) {
        return err.response?.data?.message || cadangan;
    }

    return cadangan;
};
