import { useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { AlertCircle, AlertTriangle, ArrowLeftRight, ArrowRight, Building2, Check, FileText, Info, Lock, Upload, X } from "lucide-react";
import { vocationalApi } from "../../../api/vocationalApi";
import { hariIni, labelPenyetuju, PENYETUJU_PINDAH, pesanError, statusLokasi, tanggalDari, tanggalPendek } from "./pkl";

const kelasMasukan = (salah) =>
  `w-full px-3 py-2.5 rounded-xl border text-sm bg-white focus:outline-none focus:ring-2 disabled:bg-gray-50 disabled:text-gray-500 ${
    salah ? "border-red-400 focus:ring-red-300" : "border-gray-200 focus:ring-blue-400"
  }`;
const kelasLabel = "block text-[11px] font-bold text-gray-700 uppercase tracking-wide mb-1.5";

const FORM_KOSONG = {
  kelas_id: "",
  siswa_id: "",
  nama_perusahaan: "",
  posisi: "",
  tanggal_pindah: hariIni(),
  alamat: "",
  pembimbing_industri: "",
  kontak_pembimbing: "",
  disetujui_oleh: "koordinator_pkl",
  alasan: "",
};

function Petunjuk({ children, salah }) {
  return (
    <p className={`mt-1.5 flex items-start gap-1.5 text-xs ${salah ? "text-red-600" : "text-gray-500"}`}>
      {salah ? <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" /> : <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />}
      {children}
    </p>
  );
}

function JudulBagian({ children }) {
  return (
    <div className="flex items-center gap-3 mb-3">
      <span className="text-[11px] font-bold text-[var(--smk-primary)] uppercase tracking-wide whitespace-nowrap">{children}</span>
      <span className="flex-1 h-px bg-gray-200" />
    </div>
  );
}

/**
 * Form "Tambah Perpindahan Lokasi PKL" (Figma 02–04). Hanya siswa dengan
 * lokasi berstatus Aktif yang bisa dipindahkan. Saat disimpan: lokasi tujuan
 * dibuat lewat API lokasi yang sudah ada, lalu perpindahan dicatat lewat API
 * perpindahan (Sprint 5). Data perpindahan permanen (K-21).
 */
export default function CatatPerpindahan({ kelasList, lokasiList, perpindahan, tersedia, lokasiAwal, onTersimpan }) {
  const awal = lokasiAwal ? lokasiList.find((l) => String(l.id) === String(lokasiAwal)) : null;
  const [form, setForm] = useState(() =>
    awal ? { ...FORM_KOSONG, kelas_id: String(awal.kelas_id || ""), siswa_id: String(awal.siswa_id) } : FORM_KOSONG,
  );
  const [dokumen, setDokumen] = useState(null);
  const [dicoba, setDicoba] = useState(false);
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [paham, setPaham] = useState(false);
  const [menyimpan, setMenyimpan] = useState(false);
  const masukanFile = useRef(null);

  const ubah = (kunci) => (e) => setForm((f) => ({ ...f, [kunci]: e.target.value }));

  // Lokasi aktif per siswa (penempatan terbaru yang masih aktif)
  const aktifPerSiswa = useMemo(() => {
    const peta = new Map();
    [...lokasiList]
      .filter((l) => statusLokasi(l, perpindahan) === "aktif")
      .sort((a, b) => tanggalDari(a.tanggal).localeCompare(tanggalDari(b.tanggal)))
      .forEach((l) => peta.set(String(l.siswa_id), l));
    return peta;
  }, [lokasiList, perpindahan]);

  const siswaAktif = [...aktifPerSiswa.values()]
    .filter((l) => !form.kelas_id || String(l.kelas_id) === String(form.kelas_id))
    .sort((a, b) => String(a.nama_siswa).localeCompare(String(b.nama_siswa)));
  const asal = form.siswa_id ? aktifPerSiswa.get(String(form.siswa_id)) : null;

  // Mitra yang sudah pernah dipakai, untuk pilihan "Lokasi tujuan baru"
  const mitra = useMemo(() => {
    const peta = new Map();
    lokasiList.forEach((l) => {
      const nama = String(l.nama_perusahaan || "").trim();
      if (nama && !peta.has(nama.toLowerCase())) peta.set(nama.toLowerCase(), l);
    });
    return [...peta.values()].sort((a, b) => a.nama_perusahaan.localeCompare(b.nama_perusahaan));
  }, [lokasiList]);

  const pilihMitra = (e) => {
    const nama = e.target.value;
    const m = mitra.find((x) => x.nama_perusahaan.toLowerCase() === nama.trim().toLowerCase());
    setForm((f) => ({
      ...f,
      nama_perusahaan: nama,
      alamat: m && !f.alamat ? m.alamat || "" : f.alamat,
      pembimbing_industri: m && !f.pembimbing_industri ? m.pembimbing_industri || "" : f.pembimbing_industri,
      kontak_pembimbing: m && !f.kontak_pembimbing ? m.kontak_pembimbing || "" : f.kontak_pembimbing,
    }));
  };

  const salah = {};
  if (!form.kelas_id) salah.kelas_id = "Pilih kelas";
  if (!form.siswa_id) salah.siswa_id = "Pilih siswa";
  if (!form.nama_perusahaan.trim()) salah.nama_perusahaan = "Lokasi tujuan wajib diisi";
  else if (asal && form.nama_perusahaan.trim().toLowerCase() === String(asal.nama_perusahaan || "").trim().toLowerCase()) {
    salah.nama_perusahaan = "Lokasi tujuan tidak boleh sama dengan lokasi asal.";
  }
  if (!form.posisi.trim()) salah.posisi = "Posisi baru wajib diisi";
  if (!form.tanggal_pindah) salah.tanggal_pindah = "Tanggal pindah wajib diisi";
  else if (asal && form.tanggal_pindah < tanggalDari(asal.tanggal)) {
    salah.tanggal_pindah = `Tanggal pindah tidak boleh sebelum tanggal mulai lokasi asal (${tanggalPendek(asal.tanggal)}).`;
  }
  if (!form.alamat.trim()) salah.alamat = "Alamat perusahaan tujuan wajib diisi";
  if (!form.disetujui_oleh) salah.disetujui_oleh = "Pilih pihak yang menyetujui";
  if (!form.alasan.trim()) salah.alasan = "Alasan perpindahan wajib diisi";
  const jumlahSalah = Object.keys(salah).length;
  const tampilSalah = (k) => (dicoba ? salah[k] : null);

  const reset = () => {
    setForm({ ...FORM_KOSONG, tanggal_pindah: hariIni() });
    setDokumen(null);
    setDicoba(false);
  };

  const ajukan = () => {
    setDicoba(true);
    if (jumlahSalah) {
      toast.error(`Periksa kembali ${jumlahSalah} isian yang belum valid`);
      return;
    }
    setPaham(false);
    setKonfirmasi(true);
  };

  const simpan = async () => {
    setMenyimpan(true);
    let tujuanId = null;
    try {
      const kelas = kelasList.find((k) => String(k.id) === String(form.kelas_id));
      const fd = new FormData();
      fd.append("kelas_id", form.kelas_id);
      fd.append("nama_kelas", kelas?.nama_kelas || asal.nama_kelas || "");
      fd.append("siswa_id", asal.siswa_id);
      fd.append("nama_siswa", asal.nama_siswa || "");
      fd.append("nisn", asal.nisn || "");
      fd.append("nama_perusahaan", form.nama_perusahaan.trim());
      fd.append("alamat", form.alamat.trim());
      fd.append("posisi", form.posisi.trim());
      fd.append("deskripsi_pekerjaan", "");
      fd.append("pembimbing_industri", form.pembimbing_industri.trim());
      fd.append("kontak_pembimbing", form.kontak_pembimbing.trim());
      fd.append("tanggal", form.tanggal_pindah);
      fd.append("tanggal_selesai", tanggalDari(asal.tanggal_selesai));
      const res = await vocationalApi.createLokasiPKL(fd);
      tujuanId = res.data?.data?.id;

      await vocationalApi.createPerpindahanPKL({
        siswa_id: Number(asal.siswa_id) || asal.siswa_id,
        lokasi_asal_id: asal.id,
        lokasi_tujuan_id: tujuanId,
        tanggal_pindah: form.tanggal_pindah,
        alasan: form.alasan.trim(),
        disetujui_oleh: form.disetujui_oleh,
        // Unggah dokumen pendukung menunggu endpoint berkas di Sprint 5
        dokumen_pendukung: null,
      });
      toast.success("Perpindahan lokasi PKL disimpan");
      setKonfirmasi(false);
      reset();
      onTersimpan?.();
    } catch (err) {
      // Batalkan lokasi tujuan bila perpindahan gagal dicatat
      if (tujuanId) await vocationalApi.deleteLokasiPKL(tujuanId).catch(() => {});
      toast.error(pesanError(err, "Gagal menyimpan perpindahan"));
    } finally {
      setMenyimpan(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 px-5 md:px-6 py-5">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-bold text-gray-900">Tambah Perpindahan Lokasi PKL</h2>
          <p className="text-xs text-gray-500">
            Hanya siswa dengan status PKL Aktif yang dapat dipindahkan. Kolom bertanda * wajib diisi.
          </p>
        </div>
      </div>

      {!tersedia && (
        <p className="mb-4 flex items-start gap-2 text-xs text-blue-800 bg-blue-50 border border-blue-200 rounded-xl px-4 py-3">
          <Info className="w-4 h-4 shrink-0" />
          Penyimpanan perpindahan memakai API yang dijadwalkan di Sprint 5. Form dan validasinya sudah bisa dicoba;
          tombol simpan aktif otomatis setelah API tersedia.
        </p>
      )}

      {dicoba && jumlahSalah > 0 && (
        <div className="mb-4 flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <div>
            <div className="font-semibold">Data perpindahan belum valid</div>
            <div className="text-xs">Periksa kembali {jumlahSalah} isian yang belum valid sebelum menyimpan perpindahan.</div>
          </div>
        </div>
      )}

      <div className="space-y-6">
        <section>
          <JudulBagian>Data Siswa</JudulBagian>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="block">
              <span className={kelasLabel}>Kelas</span>
              <select
                className={kelasMasukan(tampilSalah("kelas_id"))}
                value={form.kelas_id}
                onChange={(e) => setForm((f) => ({ ...f, kelas_id: e.target.value, siswa_id: "" }))}
              >
                <option value="">-- Pilih Kelas --</option>
                {kelasList.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.nama_kelas}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className={kelasLabel}>Nama Siswa</span>
              <select className={kelasMasukan(tampilSalah("siswa_id"))} value={form.siswa_id} onChange={ubah("siswa_id")} disabled={!form.kelas_id}>
                <option value="">-- Pilih Siswa --</option>
                {siswaAktif.map((l) => (
                  <option key={l.siswa_id} value={l.siswa_id}>
                    {l.nama_siswa}
                  </option>
                ))}
              </select>
              <Petunjuk>
                {form.kelas_id && !siswaAktif.length ? "Tidak ada siswa berstatus PKL Aktif di kelas ini" : "Hanya menampilkan siswa berstatus PKL Aktif"}
              </Petunjuk>
            </label>
            <label className="block">
              <span className={kelasLabel}>NISN</span>
              <span className="relative block">
                <input className={kelasMasukan(false)} value={asal?.nisn || ""} placeholder="Otomatis" disabled readOnly />
                <Lock className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2" />
              </span>
            </label>
          </div>
        </section>

        <section>
          <JudulBagian>Lokasi Asal</JudulBagian>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block">
              <span className={kelasLabel}>Lokasi Asal (Saat Ini)</span>
              <span className="relative block">
                <Building2 className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  className={`${kelasMasukan(false)} pl-9`}
                  value={asal ? `${asal.nama_perusahaan}${asal.alamat ? ` — ${asal.alamat}` : ""}` : ""}
                  placeholder="Pilih siswa terlebih dahulu"
                  disabled
                  readOnly
                />
                <Lock className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2" />
              </span>
            </label>
            <label className="block">
              <span className={kelasLabel}>Tanggal Mulai Penempatan Asal</span>
              <input type="date" className={kelasMasukan(false)} value={tanggalDari(asal?.tanggal)} disabled readOnly />
              <Petunjuk>Acuan validasi tanggal pindah</Petunjuk>
            </label>
          </div>
        </section>

        <section>
          <JudulBagian>Lokasi Tujuan</JudulBagian>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="block">
              <span className={kelasLabel}>
                Lokasi Tujuan Baru <span className="text-red-500">*</span>
              </span>
              <input
                className={kelasMasukan(tampilSalah("nama_perusahaan"))}
                value={form.nama_perusahaan}
                onChange={pilihMitra}
                list="daftar-mitra-pkl"
                placeholder="Pilih mitra atau ketik nama baru"
                maxLength={200}
              />
              <datalist id="daftar-mitra-pkl">
                {mitra.map((m) => (
                  <option key={m.id} value={m.nama_perusahaan} />
                ))}
              </datalist>
              {tampilSalah("nama_perusahaan") ? (
                <Petunjuk salah>{salah.nama_perusahaan}</Petunjuk>
              ) : (
                <Petunjuk>Pilih mitra perusahaan atau ketik nama perusahaan baru</Petunjuk>
              )}
            </label>
            <label className="block">
              <span className={kelasLabel}>
                Posisi Baru <span className="text-red-500">*</span>
              </span>
              <input className={kelasMasukan(tampilSalah("posisi"))} value={form.posisi} onChange={ubah("posisi")} maxLength={150} />
            </label>
            <label className="block">
              <span className={kelasLabel}>
                Tanggal Pindah <span className="text-red-500">*</span>
              </span>
              <input type="date" className={kelasMasukan(tampilSalah("tanggal_pindah"))} value={form.tanggal_pindah} onChange={ubah("tanggal_pindah")} />
              {tampilSalah("tanggal_pindah") && <Petunjuk salah>{salah.tanggal_pindah}</Petunjuk>}
            </label>
            <label className="block">
              <span className={kelasLabel}>
                Alamat Perusahaan Tujuan <span className="text-red-500">*</span>
              </span>
              <input className={kelasMasukan(tampilSalah("alamat"))} value={form.alamat} onChange={ubah("alamat")} />
            </label>
            <label className="block">
              <span className={kelasLabel}>Pembimbing Industri Baru</span>
              <input className={kelasMasukan(false)} value={form.pembimbing_industri} onChange={ubah("pembimbing_industri")} maxLength={150} />
            </label>
            <label className="block">
              <span className={kelasLabel}>Kontak Pembimbing</span>
              <input className={kelasMasukan(false)} value={form.kontak_pembimbing} onChange={ubah("kontak_pembimbing")} maxLength={50} placeholder="No. HP / Email" />
            </label>
          </div>
        </section>

        <section>
          <JudulBagian>Persetujuan &amp; Alasan</JudulBagian>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block">
              <span className={kelasLabel}>
                Pihak yang Menyetujui <span className="text-red-500">*</span>
              </span>
              <select className={kelasMasukan(tampilSalah("disetujui_oleh"))} value={form.disetujui_oleh} onChange={ubah("disetujui_oleh")}>
                {PENYETUJU_PINDAH.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
              <Petunjuk>Pilihan: Koordinator PKL / Waka Humas / Kepala Sekolah</Petunjuk>
            </label>
            <div>
              <span className={kelasLabel}>Dokumen Pendukung (Opsional)</span>
              <input
                ref={masukanFile}
                type="file"
                accept=".pdf,.jpg,.jpeg,application/pdf,image/jpeg"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (!f) return;
                  if (f.size > 5 * 1024 * 1024) return void toast.error("Ukuran dokumen maksimal 5 MB");
                  setDokumen(f);
                }}
              />
              <div className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border border-dashed border-gray-300 text-sm">
                <span className="flex items-center gap-2 min-w-0 text-gray-700">
                  <FileText className="w-4 h-4 text-gray-400 shrink-0" />
                  <span className="truncate">{dokumen ? dokumen.name : "Belum ada dokumen"}</span>
                  {dokumen && <span className="text-xs text-gray-400 shrink-0">{(dokumen.size / 1024 / 1024).toFixed(1)} MB</span>}
                </span>
                <span className="flex gap-2">
                  {dokumen && (
                    <button type="button" onClick={() => setDokumen(null)} className="text-gray-400 hover:text-red-600" aria-label="Batalkan dokumen">
                      <X className="w-4 h-4" />
                    </button>
                  )}
                  <button type="button" onClick={() => masukanFile.current?.click()} className="text-gray-500 hover:text-[var(--smk-primary)]" aria-label="Pilih dokumen">
                    <Upload className="w-4 h-4" />
                  </button>
                </span>
              </div>
              <Petunjuk>Format PDF/JPG, maksimal 5 MB</Petunjuk>
            </div>
          </div>
          <label className="block mt-4">
            <span className={kelasLabel}>
              Alasan Perpindahan <span className="text-red-500">*</span>
            </span>
            <textarea rows={3} className={`${kelasMasukan(tampilSalah("alasan"))} resize-none`} value={form.alasan} onChange={ubah("alasan")} />
          </label>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-gray-100">
          <p className="flex items-center gap-1.5 text-xs text-gray-500">
            <Info className="w-3.5 h-3.5" /> Setelah disimpan, lokasi PKL aktif siswa otomatis diperbarui dan catatan perpindahan
            bersifat permanen.
          </p>
          <div className="flex gap-3">
            <button type="button" onClick={reset} className="px-4 py-2.5 rounded-xl text-sm font-semibold text-gray-700 bg-white border border-gray-200 hover:bg-gray-50">
              Reset
            </button>
            <button
              type="button"
              onClick={ajukan}
              disabled={dicoba && jumlahSalah > 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-[var(--smk-primary)] hover:bg-[var(--smk-primary-dark)] disabled:opacity-50"
            >
              <ArrowLeftRight className="w-4 h-4" /> Simpan Perpindahan Lokasi
            </button>
          </div>
        </div>
      </div>

      {konfirmasi && asal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => !menyimpan && setKonfirmasi(false)}>
          <div role="dialog" aria-modal="true" className="bg-white rounded-2xl shadow-2xl w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <div className="px-6 pt-5 pb-4 flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </span>
              <div>
                <h3 className="text-lg font-bold text-gray-900">Konfirmasi Perpindahan Lokasi</h3>
                <p className="text-xs text-gray-500">Periksa kembali data sebelum disimpan.</p>
              </div>
            </div>
            <div className="px-6 space-y-3 text-sm">
              <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 space-y-1.5">
                {[
                  ["Siswa", `${asal.nama_siswa} · ${asal.nisn || "–"}`],
                  [
                    "Perpindahan",
                    <span key="p" className="inline-flex items-center gap-1.5">
                      {asal.nama_perusahaan} <ArrowRight className="w-3.5 h-3.5 text-amber-600" />
                      <b className="text-[var(--smk-primary)]">{form.nama_perusahaan}</b>
                    </span>,
                  ],
                  ["Tanggal Pindah", tanggalPendek(form.tanggal_pindah)],
                  ["Disetujui oleh", labelPenyetuju(form.disetujui_oleh)],
                ].map(([k, v]) => (
                  <div key={k} className="flex gap-3">
                    <span className="w-28 text-gray-500 shrink-0">{k}</span>
                    <span className="font-medium text-gray-900">{v}</span>
                  </div>
                ))}
              </div>
              <p className="flex items-start gap-2 text-xs text-blue-800 bg-blue-50 border border-blue-200 rounded-xl px-3 py-2.5">
                <Info className="w-4 h-4 shrink-0" />
                Lokasi PKL aktif siswa akan otomatis diperbarui menjadi {form.nama_perusahaan} setelah disimpan.
              </p>
              <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2.5">
                <div className="font-semibold flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" /> Catatan bersifat permanen
                </div>
                Catatan perpindahan tidak dapat dihapus maupun diubah (K-21).
              </div>
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={paham} onChange={(e) => setPaham(e.target.checked)} className="w-4 h-4" />
                Saya memahami bahwa catatan ini bersifat permanen.
              </label>
              {!tersedia && (
                <p className="text-xs text-gray-500">Tombol simpan aktif setelah API perpindahan (Sprint 5) tersedia.</p>
              )}
            </div>
            <div className="px-6 py-4 mt-4 border-t border-gray-100 flex justify-end gap-3">
              <button type="button" onClick={() => setKonfirmasi(false)} disabled={menyimpan} className="px-4 py-2.5 rounded-xl text-sm font-semibold text-gray-700 bg-white border border-gray-200 hover:bg-gray-50">
                Batal
              </button>
              <button
                type="button"
                onClick={simpan}
                disabled={!paham || !tersedia || menyimpan}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-[var(--smk-primary)] hover:bg-[var(--smk-primary-dark)] disabled:opacity-50"
              >
                <Check className="w-4 h-4" /> {menyimpan ? "Menyimpan..." : "Ya, Simpan Perpindahan"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
