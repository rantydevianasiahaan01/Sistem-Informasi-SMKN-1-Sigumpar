import axiosInstance from "./axiosInstance";

/**
 * API modul BK Sprint 4 (PB-01, PB-02, PB-03, PB-08).
 * Kontrak lengkap: docs/api/openapi.yaml (tag BK). Tidak ada hapus (K-12).
 */
const dasar = "/api/student/bk";

export const bkApi = {
  // Pendukung
  cariSiswa: (params) => axiosInstance.get(`${dasar}/siswa`, { params }),
  profilSiswa: (id) => axiosInstance.get(`${dasar}/siswa/${id}`),
  simpanOrangTua: (siswaId, data) => axiosInstance.post(`${dasar}/siswa/${siswaId}/orang-tua`, data),

  // Pemanggilan orang tua
  daftarPemanggilan: (params) => axiosInstance.get(`${dasar}/pemanggilan`, { params }),
  detailPemanggilan: (id) => axiosInstance.get(`${dasar}/pemanggilan/${id}`),
  buatPemanggilan: (data) => axiosInstance.post(`${dasar}/pemanggilan`, data),
  ubahPemanggilan: (id, data) => axiosInstance.put(`${dasar}/pemanggilan/${id}`, data),

  // Pendampingan & pembinaan orang tua
  daftarPendampingan: (params) => axiosInstance.get(`${dasar}/pendampingan`, { params }),
  detailPendampingan: (id) => axiosInstance.get(`${dasar}/pendampingan/${id}`),
  buatPendampingan: (data) => axiosInstance.post(`${dasar}/pendampingan`, data),
  ubahPendampingan: (id, data) => axiosInstance.put(`${dasar}/pendampingan/${id}`, data),

  // Pengembalian siswa ke orang tua (diajukan guru BK, diputuskan kepala sekolah)
  daftarPengembalian: (params) => axiosInstance.get(`${dasar}/pengembalian`, { params }),
  detailPengembalian: (id) => axiosInstance.get(`${dasar}/pengembalian/${id}`),
  ajukanPengembalian: (data) => axiosInstance.post(`${dasar}/pengembalian`, data),
  ubahPengembalian: (id, data) => axiosInstance.put(`${dasar}/pengembalian/${id}`, data),
  putuskanPengembalian: (id, data) => axiosInstance.post(`${dasar}/pengembalian/${id}/keputusan`, data),
  selesaikanPengembalian: (id) => axiosInstance.post(`${dasar}/pengembalian/${id}/selesai`),
  riwayatPengembalian: (id) => axiosInstance.get(`${dasar}/pengembalian/${id}/riwayat`),

  // Lampiran (PDF/JPG/PNG, maks 5 MB)
  daftarLampiran: (params) => axiosInstance.get(`${dasar}/lampiran`, { params }),
  unggahLampiran: (induk, file) => {
    const form = new FormData();
    Object.entries(induk).forEach(([k, v]) => form.append(k, v));
    form.append("file", file);
    return axiosInstance.post(`${dasar}/lampiran`, form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
  unduhLampiran: (id) => axiosInstance.get(`${dasar}/lampiran/${id}`, { responseType: "blob" }),

  // Surat dari template + arsip read-only (K-11)
  pratinjauSurat: (params) => axiosInstance.get(`${dasar}/surat/pratinjau`, { params }),
  terbitkanSurat: (data) => axiosInstance.post(`${dasar}/surat`, data),
  daftarSurat: (params) => axiosInstance.get(`${dasar}/surat`, { params }),
};

/** Pesan error dari server, atau pesan cadangan. */
export const pesanError = (err, cadangan) => err?.response?.data?.message || cadangan;

/**
 * Semua siswa aktif yang boleh diakses akun ini. API membatasi 200 per
 * halaman, jadi diambil per halaman sampai habis.
 */
export const ambilSemuaSiswa = async () => {
  const semua = [];
  for (let halaman = 1; halaman <= 20; halaman += 1) {
    const res = await bkApi.cariSiswa({ batas: 200, halaman });
    const data = res.data?.data || [];
    semua.push(...data);
    if (data.length < 200) break;
  }
  return semua;
};

export default bkApi;
