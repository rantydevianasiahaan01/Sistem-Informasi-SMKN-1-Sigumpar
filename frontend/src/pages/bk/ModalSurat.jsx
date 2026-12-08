import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { Download, Printer } from "lucide-react";
import { bkApi, pesanError } from "../../api/bkApi";
import PageLoading from "../../components/common/PageLoading";
import { ModalDasar } from "./Komponen";
import TemplateSurat from "./TemplateSurat";
import { kelasTombolGaris, kelasTombolUtama } from "./gaya";
import { hariIni, hariTanggal, labelKategori, tanggalPanjang, tujuanSurat } from "./konstanta";

const JUDUL = {
  pemanggilan_ortu: "Pratinjau Surat Panggilan Orang Tua",
  pengembalian_siswa: "Pratinjau Surat Pengembalian Siswa",
};

/** Cetak isi elemen surat lewat iframe tersembunyi (style inline ikut terbawa). */
const cetakElemen = (el, judul) => {
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);
  const doc = iframe.contentDocument;
  doc.open();
  doc.write(
    `<!doctype html><html><head><title>${judul}</title><style>@page{size:A4;margin:16mm}body{margin:0}</style></head><body>${el.outerHTML}</body></html>`,
  );
  doc.close();
  const jalan = () => {
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
    setTimeout(() => iframe.remove(), 1000);
  };
  // Tunggu logo termuat dulu
  const img = doc.querySelector("img");
  if (img && !img.complete) img.onload = img.onerror = jalan;
  else setTimeout(jalan, 50);
};

/**
 * Modal "Pratinjau Surat" (Figma Frame 5). Isi surat diambil otomatis dari
 * catatan BK (GET /surat/pratinjau). Saat dicetak atau diunduh, surat
 * diterbitkan ke arsip read-only (POST /surat) bila surat yang sama belum
 * pernah diterbitkan. Unduh PDF memakai dialog cetak peramban ("Simpan
 * sebagai PDF").
 *
 * induk: { pemanggilan_id } | { pendampingan_id } | { pengembalian_id }
 */
export default function ModalSurat({ terbuka, onTutup, induk, onTerbit }) {
  const [data, setData] = useState(null);
  const [memuat, setMemuat] = useState(true);
  const [proses, setProses] = useState(false);
  const kertas = useRef(null);

  const kolom = Object.keys(induk)[0];
  const indukId = induk[kolom];

  useEffect(() => {
    let aktif = true;
    bkApi
      .pratinjauSurat({ [kolom]: indukId })
      .then((res) => {
        if (!aktif) return;
        const d = res.data.data;
        setData({
          ...d,
          nomor_surat: d.catatan?.nomor_surat || null,
          tanggal_surat: d.catatan?.tanggal_surat || d.catatan?.tanggal_pengajuan || hariIni(),
        });
      })
      .catch((err) => {
        if (!aktif) return;
        toast.error(pesanError(err, "Gagal memuat pratinjau surat"));
        onTutup();
      })
      .finally(() => aktif && setMemuat(false));
    return () => {
      aktif = false;
    };
    // Dimuat sekali per pembukaan modal (komponen dipasang ulang tiap dibuka)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Terbitkan ke arsip kecuali surat yang sama sudah ada. */
  const terbitkan = async () => {
    const res = await bkApi.daftarSurat({ siswa_id: data.siswa.siswa_id, jenis_surat: data.jenis_surat, batas: 200 });
    const sudah = (res.data?.data || []).find(
      (a) =>
        String(a[kolom]) === String(indukId) &&
        (a.nomor_surat || null) === (data.nomor_surat || null) &&
        a.tanggal_surat === data.tanggal_surat &&
        a.data_surat?.catatan?.tanggal_panggilan === data.catatan?.tanggal_panggilan,
    );
    if (sudah) return false;
    await bkApi.terbitkanSurat({ [kolom]: indukId, tanggal_surat: data.tanggal_surat, nomor_surat: data.nomor_surat });
    return true;
  };

  const cetak = async (unduh) => {
    setProses(true);
    try {
      const baru = await terbitkan();
      if (baru) {
        toast.success("Surat diterbitkan dan tersimpan di arsip");
        onTerbit?.();
      }
      if (unduh) toast("Pilih \"Simpan sebagai PDF\" di jendela cetak untuk mengunduh.", { duration: 5000 });
      cetakElemen(kertas.current, JUDUL[data.jenis_surat] || "Surat BK");
    } catch (err) {
      toast.error(pesanError(err, "Gagal menerbitkan surat"));
    } finally {
      setProses(false);
    }
  };

  const c = data?.catatan || {};
  const subjudul = data
    ? `${data.siswa?.nama_lengkap} · ${data.siswa?.nama_kelas || "–"}${c.tanggal_panggilan ? ` · Panggilan ${hariTanggal(c.tanggal_panggilan)}` : ""}${c.tanggal_pengajuan ? ` · Diajukan ${tanggalPanjang(c.tanggal_pengajuan)}` : ""}`
    : "";

  return (
    <ModalDasar
      terbuka={terbuka}
      onTutup={onTutup}
      judul={JUDUL[data?.jenis_surat] || "Pratinjau Surat"}
      subjudul={subjudul}
      lebar="max-w-5xl"
      footer={
        data && (
          <>
            <span className="mr-auto text-xs text-gray-500">Setelah dicetak, surat tercatat di arsip surat BK.</span>
            <button type="button" onClick={onTutup} className={kelasTombolGaris}>
              Batal
            </button>
            <button type="button" onClick={() => cetak(true)} disabled={proses} className={kelasTombolGaris}>
              <Download className="w-4 h-4" /> Unduh PDF
            </button>
            <button type="button" onClick={() => cetak(false)} disabled={proses} className={kelasTombolUtama}>
              <Printer className="w-4 h-4" /> Cetak Surat
            </button>
          </>
        )
      }
    >
      {memuat || !data ? (
        <PageLoading label="Menyiapkan pratinjau surat..." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-[260px_1fr]">
          <div className="p-5 border-r border-gray-100 text-sm space-y-3">
            <h3 className="text-xs font-bold text-[var(--smk-primary)] uppercase">Data Surat</h3>
            {[
              ["Nomor Surat", data.nomor_surat || "– (belum diisi)"],
              ["Tanggal Surat", tanggalPanjang(data.tanggal_surat)],
              ["Jadwal Panggilan", c.tanggal_panggilan ? `${hariTanggal(c.tanggal_panggilan)}${c.jam ? ` · ${c.jam.replace(":", ".")} WIB` : ""}` : null],
              ["Tempat", c.tempat],
              ["Ditujukan kepada", tujuanSurat(data.orang_tua)],
              ["Kategori Masalah", c.kategori ? labelKategori(c.kategori) : null],
              ["Jenis Pengembalian", c.jenis && data.jenis_surat === "pengembalian_siswa" ? (c.jenis === "sementara" ? "Sementara" : "Permanen") : null],
              ["Periode", data.jenis_surat === "pengembalian_siswa" && c.tanggal_mulai ? `${tanggalPanjang(c.tanggal_mulai)}${c.tanggal_sampai ? ` – ${tanggalPanjang(c.tanggal_sampai)}` : ""}` : null],
            ]
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k}>
                  <div className="text-xs text-gray-500">{k}</div>
                  <div className="font-semibold text-gray-900">{v}</div>
                </div>
              ))}
            <hr className="border-gray-100" />
            <h3 className="text-xs font-bold text-[var(--smk-primary)] uppercase">Penandatangan</h3>
            <div>
              <div className="text-xs text-gray-500">{data.penandatangan?.jabatan}</div>
              <div className="font-semibold text-gray-900">{data.penandatangan?.nama}</div>
              <div className="text-xs text-gray-600">NIP. {data.penandatangan?.nip || "–"}</div>
            </div>
            <div>
              <div className="text-xs text-gray-500">Mengetahui · Kepala Sekolah</div>
              <div className="font-semibold text-gray-900">
                {data.kepala_sekolah?.nama || c.nama_pemutus || "Belum ditentukan"}
              </div>
              {data.kepala_sekolah && <div className="text-xs text-gray-600">NIP. {data.kepala_sekolah.nip || "–"}</div>}
            </div>
            {data.peringatan_penandatangan?.length > 0 && (
              <ul className="text-xs text-amber-800 bg-amber-50 rounded-xl px-3 py-2.5 space-y-1 list-disc list-inside">
                {data.peringatan_penandatangan.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            )}
            <div>
              <div className="text-xs text-gray-500">Kertas</div>
              <div className="font-semibold text-gray-900">A4 Potret · 1 halaman</div>
            </div>
            <p className="text-xs text-blue-800 bg-blue-50 rounded-xl px-3 py-2.5">
              Isi surat diambil otomatis dari form. Untuk mengubahnya, tutup pratinjau lalu perbaiki form.
            </p>
          </div>
          <div className="bg-slate-100 p-5">
            <p className="text-center text-[11px] font-semibold text-gray-500 uppercase mb-3">Pratinjau Dokumen</p>
            <div className="shadow-md">
              <TemplateSurat ref={kertas} data={data} />
            </div>
            <p className="text-center text-[11px] text-gray-500 mt-3">A4 Potret · Halaman 1 dari 1</p>
          </div>
        </div>
      )}
    </ModalDasar>
  );
}
