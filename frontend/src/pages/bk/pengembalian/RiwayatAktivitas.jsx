import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { bkApi, pesanError } from "../../../api/bkApi";
import PageLoading from "../../../components/common/PageLoading";
import { ModalDasar } from "../Komponen";
import { kelasTombolGaris } from "../gaya";
import { periodePendek, tanggalPendek } from "../konstanta";

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/** Waktu ISO dari server -> "30 Nov 2026, 11.54" (zona waktu peramban). */
const waktu = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "–";
  return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}, ${String(d.getHours()).padStart(2, "0")}.${String(d.getMinutes()).padStart(2, "0")}`;
};

const LABEL_KOLOM = {
  nomor_surat: "Nomor surat",
  tanggal_pengajuan: "Tanggal pengajuan",
  jenis: "Jenis",
  tanggal_mulai: "Tanggal mulai",
  tanggal_sampai: "Tanggal sampai",
  alasan: "Alasan",
  dasar_pertimbangan: "Dasar pertimbangan",
  orang_tua_id: "Orang tua",
};

const nilai = (k, v) => {
  if (v === null || v === undefined || v === "") return "–";
  if (k.startsWith("tanggal")) return tanggalPendek(v);
  return String(v);
};

/** Judul, warna titik, dan keterangan tiap aksi audit log. */
const uraikan = (a) => {
  const baru = a.data_baru || {};
  const lama = a.data_lama || {};
  switch (a.aksi) {
    case "ajukan_pengembalian":
      return {
        judul: "Pengajuan dibuat",
        warna: "bg-[var(--smk-primary)]",
        isi: `Pengembalian ${baru.jenis || ""} ${periodePendek(baru)}.`.replace(/\s+/g, " "),
      };
    case "ubah_pengembalian":
      return {
        judul: "Pengajuan diubah",
        warna: "bg-amber-500",
        isi: Object.keys(baru)
          .map((k) =>
            ["alasan", "dasar_pertimbangan"].includes(k)
              ? `${LABEL_KOLOM[k] || k} diperbarui`
              : `${LABEL_KOLOM[k] || k}: ${nilai(k, lama[k])} → ${nilai(k, baru[k])}`,
          )
          .join("; "),
      };
    case "unggah_lampiran_bk": {
      const nama = String(baru.file_path || "").split("/").pop();
      const kb = baru.ukuran ? ` (${Math.max(1, Math.round(baru.ukuran / 1024))} KB)` : "";
      return { judul: "Lampiran ditambahkan", warna: "bg-gray-400", isi: `${nama}${kb}` };
    }
    case "pengembalian_disetujui":
      return {
        judul: "Disetujui Kepala Sekolah",
        warna: "bg-green-500",
        isi: baru.catatan_keputusan ? `Catatan: “${baru.catatan_keputusan}”` : "Tanpa catatan.",
      };
    case "pengembalian_ditolak":
      return { judul: "Ditolak Kepala Sekolah", warna: "bg-red-500", isi: `Catatan: “${baru.catatan_keputusan || "–"}”` };
    case "terbitkan_surat_bk":
      return {
        judul: "Surat diterbitkan",
        warna: "bg-[var(--smk-primary)]",
        isi: `Nomor ${baru.nomor_surat || "–"}, disimpan ke arsip (tidak dapat diubah).`,
      };
    case "pengembalian_selesai":
      return { judul: "Ditandai selesai", warna: "bg-blue-400", isi: "Masa pengembalian dinyatakan selesai." };
    default:
      return { judul: a.aksi, warna: "bg-gray-400", isi: "" };
  }
};

/**
 * Panel samping "Riwayat Aktivitas" (Figma "Guru BK · Riwayat · Riwayat
 * Aktivitas"). Data dari GET /pengembalian/{id}/riwayat (audit log), hanya
 * dibaca.
 */
export default function RiwayatAktivitas({ id, onTutup }) {
  const [isi, setIsi] = useState(null);

  useEffect(() => {
    let aktif = true;
    Promise.all([bkApi.detailPengembalian(id), bkApi.riwayatPengembalian(id)])
      .then(([d, r]) => aktif && setIsi({ d: d.data.data, aktivitas: r.data.data || [] }))
      .catch((err) => {
        if (!aktif) return;
        toast.error(pesanError(err, "Gagal memuat riwayat aktivitas"));
        onTutup();
      });
    return () => {
      aktif = false;
    };
    // Dimuat sekali per pembukaan
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const d = isi?.d;
  return (
    <ModalDasar
      terbuka
      samping
      lebar="max-w-md"
      onTutup={onTutup}
      judul="Riwayat Aktivitas"
      subjudul={d ? `${d.nama_siswa} · Pengembalian ${d.jenis} ${periodePendek(d)}` : ""}
      footer={
        <button type="button" onClick={onTutup} className={kelasTombolGaris}>
          Tutup
        </button>
      }
    >
      {!isi ? (
        <PageLoading label="Memuat riwayat aktivitas..." />
      ) : (
        <div className="p-6 space-y-6">
          {isi.aktivitas.length === 0 ? (
            <p className="text-sm text-gray-400">Belum ada aktivitas tercatat.</p>
          ) : (
            <ol className="relative border-l border-gray-200 ml-1.5 space-y-5">
              {isi.aktivitas.map((a) => {
                const u = uraikan(a);
                return (
                  <li key={a.id} className="pl-5 relative">
                    <span className={`absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full ${u.warna}`} />
                    <div className="text-sm font-bold text-gray-900">{u.judul}</div>
                    <div className="text-xs text-gray-500">
                      {a.nama_pelaku || "–"} · {waktu(a.waktu)}
                    </div>
                    {u.isi && <div className="text-sm text-gray-800 mt-0.5">{u.isi}</div>}
                  </li>
                );
              })}
            </ol>
          )}
          <p className="text-xs text-gray-600 bg-gray-50 border border-gray-200 rounded-xl px-4 py-3">
            Riwayat dicatat otomatis dari audit log sistem dan tidak dapat diubah atau dihapus.
          </p>
        </div>
      )}
    </ModalDasar>
  );
}
