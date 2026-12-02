import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { Download, FileText, ShieldCheck, Upload, Users, X } from "lucide-react";
import { bukaLampiran } from "./lampiran";
import { inisial, JENIS_LAMPIRAN, labelHubungan, MAKS_LAMPIRAN, waktuLokal } from "./konstanta";
import { kelasKartu } from "./gaya";

/** Kartu judul halaman BK (ikon, judul, subjudul, tombol kanan, catatan rahasia). */
export function KepalaHalaman({ ikon, judul, subjudul, kanan, catatanRahasia = true }) {
  const Ikon = ikon;
  return (
    <div className={`${kelasKartu} px-5 md:px-6 py-5`}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <span className="w-12 h-12 shrink-0 rounded-xl bg-blue-50 text-[var(--smk-primary)] flex items-center justify-center">
            <Ikon className="w-6 h-6" />
          </span>
          <div>
            <h1 className="text-xl font-bold text-gray-900">{judul}</h1>
            <p className="text-sm text-gray-500 mt-0.5 max-w-xl">{subjudul}</p>
          </div>
        </div>
        {kanan}
      </div>
      {catatanRahasia && (
        <p className="mt-4 flex items-center gap-2 text-xs text-gray-600 bg-gray-50 border border-gray-100 rounded-lg px-3 py-2">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          Data BK bersifat rahasia dan tidak dapat dihapus. Setiap penambahan dan perubahan data tercatat otomatis
          beserta pelakunya.
        </p>
      )}
    </div>
  );
}

/** Judul bagian bernomor di form (1 Data Siswa, 2 Surat & Jadwal, ...). */
export function JudulBagian({ nomor, judul, keterangan }) {
  return (
    <div className="flex items-start gap-3 mb-4">
      <span className="w-6 h-6 shrink-0 rounded-full bg-blue-50 text-[var(--smk-primary)] text-xs font-bold flex items-center justify-center mt-0.5">
        {nomor}
      </span>
      <div>
        <h2 className="text-sm font-bold text-gray-900">{judul}</h2>
        {keterangan && <p className="text-xs text-gray-500">{keterangan}</p>}
      </div>
    </div>
  );
}

/** Kerangka modal: header, isi, footer. */
export function ModalDasar({ terbuka, onTutup, judul, subjudul, children, footer, lebar = "max-w-lg", samping = false, kananJudul = null }) {
  useEffect(() => {
    if (!terbuka) return undefined;
    const tekan = (e) => {
      if (e.key === "Escape") onTutup();
    };
    document.addEventListener("keydown", tekan);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", tekan);
      document.body.style.overflow = "unset";
    };
  }, [terbuka, onTutup]);

  if (!terbuka) return null;
  return (
    <div
      className={`fixed inset-0 z-50 flex bg-black/50 ${samping ? "justify-end" : "items-center justify-center p-4"}`}
      onClick={onTutup}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={
          samping
            ? `bg-white shadow-2xl w-full ${lebar} h-full flex flex-col`
            : `bg-white rounded-2xl shadow-2xl w-full ${lebar} max-h-[92vh] flex flex-col`
        }
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 pt-5 pb-4 border-b border-gray-100 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-gray-900">{judul}</h2>
            {subjudul && <p className="text-xs text-gray-500 mt-1">{subjudul}</p>}
          </div>
          <div className="flex items-center gap-3">
            {kananJudul}
            <button type="button" onClick={onTutup} className="text-gray-400 hover:text-gray-600" aria-label="Tutup">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        <div className="overflow-y-auto flex-1">{children}</div>
        {footer && (
          <div className={`px-6 py-4 border-t border-gray-100 bg-gray-50 flex flex-wrap items-center justify-end gap-3 ${samping ? "" : "rounded-b-2xl"}`}>
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

/** Sel siswa di tabel riwayat: inisial, nama, kelas, orang tua. */
export function SelSiswaOrtu({ nama, kelas, namaOrtu, hubungan }) {
  return (
    <div className="flex items-start gap-3">
      <span className="w-8 h-8 shrink-0 rounded-full bg-gray-100 text-gray-600 text-[11px] font-bold flex items-center justify-center">
        {inisial(nama)}
      </span>
      <div className="min-w-0">
        <div className="font-semibold text-gray-900 truncate">{nama}</div>
        <div className="text-[11px] text-gray-400">{kelas || "–"}</div>
        {namaOrtu && (
          <div className="text-[11px] text-gray-600 flex items-center gap-1">
            <Users className="w-3 h-3" /> {namaOrtu} ({labelHubungan(hubungan)})
          </div>
        )}
      </div>
    </div>
  );
}

/** Kartu hitungan per status yang bisa diklik sebagai filter. */
export function KartuFilter({ label, jumlah, aktif, onKlik }) {
  return (
    <button
      type="button"
      onClick={onKlik}
      className={`text-left rounded-2xl border px-4 py-3 transition-colors ${
        aktif ? "bg-blue-50/60 border-[var(--smk-primary)]" : "bg-white border-gray-200 hover:bg-gray-50"
      }`}
    >
      <div className="flex items-center gap-1.5 text-xs text-gray-600">
        <span className="w-1.5 h-1.5 rounded-full bg-gray-400" /> {label}
      </div>
      <div className="text-2xl font-bold text-gray-900 mt-1">{jumlah}</div>
    </button>
  );
}

export function LencanaStatus({ children, warna = "bg-gray-100 border-gray-200 text-gray-700" }) {
  return (
    <span className={`inline-flex px-2.5 py-1 rounded-full border text-xs font-semibold whitespace-nowrap ${warna}`}>
      {children}
    </span>
  );
}

/** Paginasi bernomor seperti di Figma. Dipakai bersama hook usePagination. */
export function Paginasi({ pagination, label = "data" }) {
  const { page, setPage, totalPages, total, startIndex, endIndex } = pagination;
  if (!total) return null;
  const nomor = [];
  const awal = Math.max(1, Math.min(page - 2, totalPages - 4));
  for (let i = awal; i <= Math.min(totalPages, awal + 4); i += 1) nomor.push(i);
  const kelas = "min-w-8 h-8 px-2 text-xs font-semibold rounded-lg border transition-colors disabled:opacity-40";
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 w-full">
      <span className="text-xs text-gray-500">
        Menampilkan {startIndex + 1}–{endIndex} dari {total} {label}
      </span>
      <div className="flex items-center gap-1">
        <button type="button" className={`${kelas} border-gray-200 text-gray-600`} onClick={() => setPage(page - 1)} disabled={page <= 1} aria-label="Halaman sebelumnya">
          ‹
        </button>
        {nomor.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setPage(n)}
            className={`${kelas} ${n === page ? "bg-[var(--smk-primary)] border-[var(--smk-primary)] text-white" : "border-gray-200 text-gray-600 hover:bg-gray-50"}`}
          >
            {n}
          </button>
        ))}
        <button type="button" className={`${kelas} border-gray-200 text-gray-600`} onClick={() => setPage(page + 1)} disabled={page >= totalPages} aria-label="Halaman berikutnya">
          ›
        </button>
      </div>
    </div>
  );
}

/**
 * Kotak unggah lampiran (klik atau seret). File diperiksa jenis dan ukurannya
 * di sini dulu; server memeriksa lagi dari isi file.
 */
export function KotakUnggah({ onPilih, nonaktif = false }) {
  const masukan = useRef(null);
  const [seret, setSeret] = useState(false);

  const terima = (daftar) => {
    const baik = [];
    for (const f of Array.from(daftar || [])) {
      if (!JENIS_LAMPIRAN.includes(f.type)) {
        toast.error(`${f.name}: hanya PDF, JPG, atau PNG`);
      } else if (f.size > MAKS_LAMPIRAN) {
        toast.error(`${f.name}: ukuran maksimal 5 MB`);
      } else {
        baik.push(f);
      }
    }
    if (baik.length) onPilih(baik);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!nonaktif) setSeret(true);
      }}
      onDragLeave={() => setSeret(false)}
      onDrop={(e) => {
        e.preventDefault();
        setSeret(false);
        if (!nonaktif) terima(e.dataTransfer.files);
      }}
      className={`rounded-2xl border-2 border-dashed px-4 py-6 text-center transition-colors ${
        seret ? "border-[var(--smk-primary)] bg-blue-50/50" : "border-gray-200 bg-gray-50/40"
      } ${nonaktif ? "opacity-60" : ""}`}
    >
      <input
        ref={masukan}
        type="file"
        multiple
        accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
        className="hidden"
        onChange={(e) => {
          terima(e.target.files);
          e.target.value = "";
        }}
      />
      <span className="w-9 h-9 mx-auto rounded-lg bg-blue-50 text-[var(--smk-primary)] flex items-center justify-center mb-2">
        <Upload className="w-4 h-4" />
      </span>
      <p className="text-sm">
        <button
          type="button"
          disabled={nonaktif}
          onClick={() => masukan.current?.click()}
          className="font-semibold text-[var(--smk-primary)] hover:underline disabled:no-underline"
        >
          Klik untuk unggah
        </button>{" "}
        <span className="text-gray-600">atau seret file ke sini</span>
      </p>
      <p className="text-[11px] text-gray-400 mt-1">
        Scan surat bertanda tangan / foto kegiatan · PDF, JPG, PNG · maks. 5 MB
      </p>
    </div>
  );
}

const ukuranFile = (b) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

/** Daftar file yang baru dipilih (belum terunggah), bisa dibatalkan satu-satu. */
export function DaftarFileBaru({ files, onHapus }) {
  if (!files.length) return null;
  return (
    <ul className="mt-3 space-y-2">
      {files.map((f, i) => (
        <li key={`${f.name}-${i}`} className="flex items-center justify-between gap-3 text-sm border border-gray-200 rounded-xl px-3 py-2">
          <span className="flex items-center gap-2 min-w-0">
            <FileText className="w-4 h-4 text-gray-500 shrink-0" />
            <span className="truncate">{f.name}</span>
            <span className="text-xs text-gray-400 shrink-0">{ukuranFile(f.size)} · belum diunggah</span>
          </span>
          <button type="button" onClick={() => onHapus(i)} className="text-gray-400 hover:text-red-600" aria-label={`Batalkan ${f.name}`}>
            <X className="w-4 h-4" />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Daftar lampiran yang sudah tersimpan di server (tanpa hapus, K-12). */
export function DaftarLampiranTersimpan({ lampiran }) {
  if (!lampiran?.length) return null;
  return (
    <ul className="space-y-2">
      {lampiran.map((l) => (
        <li key={l.id} className="flex items-center justify-between gap-3 text-sm border border-gray-200 rounded-xl px-3 py-2">
          <span className="flex items-center gap-2 min-w-0">
            <FileText className="w-4 h-4 text-gray-500 shrink-0" />
            <span className="truncate">{l.nama_file}</span>
            <span className="text-xs text-gray-400 shrink-0">
              {l.nama_pengunggah ? `${l.nama_pengunggah} · ` : ""}
              {waktuLokal(l.diunggah_pada)}
            </span>
          </span>
          <button type="button" onClick={() => bukaLampiran(l)} className="text-gray-500 hover:text-[var(--smk-primary)]" aria-label={`Unduh ${l.nama_file}`}>
            <Download className="w-4 h-4" />
          </button>
        </li>
      ))}
    </ul>
  );
}
