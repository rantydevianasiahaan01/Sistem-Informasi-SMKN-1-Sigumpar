import { useState } from "react";
import toast from "react-hot-toast";
import { Plus } from "lucide-react";
import { inputNilaiApi, pesanError } from "../../../api/inputNilaiApi";
import { ModalDasar } from "./Komponen";
import { kelasTombolGaris, kelasTombolUtama } from "./gaya";
import { hariIni, JENIS_HARIAN } from "./konstanta";

const kelasMasukan =
  "w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400";

/**
 * Modal "Tambah Penilaian Harian" (Figma). Nomor P dibuat otomatis oleh
 * server (K-01). Komponen dipasang ulang setiap dibuka, jadi form selalu bersih.
 */
export default function ModalTambahHarian({ terbuka, onTutup, mapelId, semester, subjudul, onTersimpan }) {
  const [form, setForm] = useState({ judul: "", jenis: "kuis", tanggal: hariIni(), keterangan: "" });
  const [menyimpan, setMenyimpan] = useState(false);

  const ubah = (kunci) => (e) => setForm((f) => ({ ...f, [kunci]: e.target.value }));

  const simpan = async (e) => {
    e?.preventDefault();
    if (!form.judul.trim()) {
      toast.error("Judul penilaian wajib diisi");
      return;
    }
    if (!form.tanggal) {
      toast.error("Tanggal wajib diisi");
      return;
    }
    setMenyimpan(true);
    try {
      const res = await inputNilaiApi.buatHarian(mapelId, {
        semester,
        judul: form.judul.trim(),
        jenis: form.jenis,
        tanggal: form.tanggal,
        keterangan: form.keterangan.trim() || null,
      });
      toast.success(res.data?.message || "Penilaian harian dibuat");
      onTersimpan?.();
      onTutup();
    } catch (err) {
      toast.error(pesanError(err, "Gagal membuat penilaian harian"));
    } finally {
      setMenyimpan(false);
    }
  };

  return (
    <ModalDasar
      terbuka={terbuka}
      onTutup={onTutup}
      judul="Tambah Penilaian Harian"
      subjudul={subjudul}
      footer={
        <>
          <button type="button" onClick={onTutup} className={kelasTombolGaris}>
            Batal
          </button>
          <button type="button" onClick={simpan} disabled={menyimpan} className={kelasTombolUtama}>
            <Plus className="w-4 h-4" />
            {menyimpan ? "Menyimpan..." : "Tambah & Isi Nilai"}
          </button>
        </>
      }
    >
      <form onSubmit={simpan} className="space-y-4">
        <label className="block">
          <span className="block text-sm font-semibold text-gray-800 mb-1.5">
            Judul Penilaian <span className="text-red-500">*</span>
          </span>
          <input
            type="text"
            maxLength={150}
            value={form.judul}
            onChange={ubah("judul")}
            placeholder="Contoh: Kuis Bab 3 – Array dan Perulangan"
            className={kelasMasukan}
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="block text-sm font-semibold text-gray-800 mb-1.5">
              Jenis <span className="text-red-500">*</span>
            </span>
            <select value={form.jenis} onChange={ubah("jenis")} className={`${kelasMasukan} bg-white`}>
              {JENIS_HARIAN.map((j) => (
                <option key={j.value} value={j.value}>
                  {j.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="block text-sm font-semibold text-gray-800 mb-1.5">
              Tanggal <span className="text-red-500">*</span>
            </span>
            <input type="date" value={form.tanggal} onChange={ubah("tanggal")} className={kelasMasukan} />
          </label>
        </div>

        <label className="block">
          <span className="block text-sm font-semibold text-gray-800 mb-1.5">Keterangan (opsional)</span>
          <textarea
            rows={3}
            value={form.keterangan}
            onChange={ubah("keterangan")}
            placeholder="Materi atau catatan singkat penilaian..."
            className={`${kelasMasukan} resize-none`}
          />
        </label>

        <p className="text-xs text-blue-800 bg-blue-50 rounded-xl px-3 py-2.5">
          Kolom nilai baru akan ditambahkan ke tabel. Jenis yang tersedia: Kuis, Tugas Harian, Ulangan
          Harian, Lisan, Lainnya.
        </p>
      </form>
    </ModalDasar>
  );
}
