import axiosInstance from "./axiosInstance";

/**
 * API Input Nilai Sprint 4 (PB-05). Kontrak lengkap: docs/api/openapi.yaml.
 * "Pengampu" = satu mapel di satu kelas milik guru yang login; id-nya dipakai
 * sebagai {mapelId}.
 */
const dasar = "/api/student/nilai";

export const inputNilaiApi = {
  // Daftar mapel + kelas yang diampu guru yang login
  getPengampu: (params) => axiosInstance.get(`${dasar}/pengampu`, { params }),

  // Tabel nilai: siswa, nilai komponen, penilaian harian, bobot, konversi
  getTabelNilai: (mapelId, params) =>
    axiosInstance.get(`${dasar}/pengampu/${mapelId}`, { params }),

  // Simpan nilai komponen banyak siswa sekaligus
  simpanNilai: (mapelId, data) =>
    axiosInstance.put(`${dasar}/pengampu/${mapelId}`, data),

  simpanBobot: (mapelId, data) =>
    axiosInstance.put(`${dasar}/pengampu/${mapelId}/bobot`, data),

  simpanKonversiPerilaku: (mapelId, data) =>
    axiosInstance.put(`${dasar}/pengampu/${mapelId}/konversi-perilaku`, data),

  // Ringkasan riwayat perubahan nilai per siswa (halaman Riwayat dan Rekap)
  getRiwayat: (mapelId, params) =>
    axiosInstance.get(`${dasar}/pengampu/${mapelId}/riwayat`, { params }),

  // Penilaian harian (kolom P1, P2, ...)
  buatHarian: (mapelId, data) =>
    axiosInstance.post(`${dasar}/pengampu/${mapelId}/harian`, data),
  simpanHarian: (id, data) => axiosInstance.put(`${dasar}/harian/${id}`, data),
  hapusHarian: (id) => axiosInstance.delete(`${dasar}/harian/${id}`),
};

/** Pesan error dari server, atau pesan cadangan. */
export const pesanError = (err, cadangan) =>
  err?.response?.data?.message || cadangan;

export default inputNilaiApi;
