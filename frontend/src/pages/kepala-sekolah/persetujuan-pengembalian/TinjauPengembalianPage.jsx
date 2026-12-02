import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { CheckCircle2, History, XCircle } from "lucide-react";
import { bkApi, pesanError } from "../../../api/bkApi";
import PageLoading from "../../../components/common/PageLoading";
import { DaftarLampiranTersimpan, JudulBagian, KepalaHalaman, LencanaStatus, ModalDasar } from "../../bk/Komponen";
import { kelasKartu, kelasMasukan, kelasTombolGaris } from "../../bk/gaya";
import {
  JENIS_PENDAMPINGAN,
  JENIS_PENGEMBALIAN,
  labelDari,
  labelHubungan,
  labelKategori,
  lamaHari,
  periodePendek,
  STATUS_PANGGILAN,
  STATUS_PENDAMPINGAN,
  STATUS_PENGEMBALIAN,
  tanggalPanjang,
  tanggalPendek,
  WARNA_STATUS_PENGEMBALIAN,
} from "../../bk/konstanta";

function Baris({ label, children }) {
  return (
    <div>
      <div className="text-xs text-gray-500">{label}</div>
      <div className="text-sm font-medium text-gray-900 whitespace-pre-line">{children || "–"}</div>
    </div>
  );
}

/**
 * Tinjau Pengajuan Pengembalian Siswa (Figma "Kepsek · BK · 2–4"). Kepala
 * sekolah menyetujui (catatan opsional) atau menolak (catatan wajib).
 * Keputusan tidak dapat diubah dan tercatat di audit log.
 */
export default function TinjauPengembalianPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [isi, setIsi] = useState(null);
  const [keputusan, setKeputusan] = useState(null); // disetujui | ditolak
  const [catatan, setCatatan] = useState("");
  const [proses, setProses] = useState(false);

  useEffect(() => {
    let aktif = true;
    (async () => {
      try {
        const res = await bkApi.detailPengembalian(id);
        const d = res.data.data;
        const [lamp, profil] = await Promise.all([
          bkApi.daftarLampiran({ pengembalian_id: id }).catch(() => ({ data: { data: [] } })),
          bkApi.profilSiswa(d.siswa_id).catch(() => ({ data: { data: {} } })),
        ]);
        if (!aktif) return;
        const p = profil.data.data || {};
        const riwayat = [
          ...(p.pemanggilan || []).map((x) => ({
            t: x.tanggal_panggilan,
            teks: `Pemanggilan Orang Tua · ${labelKategori(x.kategori)}`,
            status: labelDari(STATUS_PANGGILAN, x.status),
          })),
          ...(p.pendampingan || []).map((x) => ({
            t: x.tanggal,
            teks: `${JENIS_PENDAMPINGAN.find((j) => j.value === x.jenis)?.pendek || x.jenis} Orang Tua · ${x.topik}`,
            status: labelDari(STATUS_PENDAMPINGAN, x.status),
          })),
        ].sort((a, b) => String(b.t).localeCompare(String(a.t)));
        setIsi({ d, lampiran: lamp.data.data || [], riwayat });
      } catch (err) {
        if (!aktif) return;
        toast.error(pesanError(err, "Gagal memuat pengajuan"));
        navigate("/kepsek/persetujuan-pengembalian", { replace: true });
      }
    })();
    return () => {
      aktif = false;
    };
  }, [id, navigate]);

  const putuskan = async () => {
    if (keputusan === "ditolak" && !catatan.trim()) {
      toast.error("Catatan penolakan wajib diisi");
      return;
    }
    setProses(true);
    try {
      await bkApi.putuskanPengembalian(id, { keputusan, catatan_keputusan: catatan.trim() || null });
      toast.success(keputusan === "disetujui" ? "Pengajuan disetujui" : "Pengajuan ditolak");
      navigate("/kepsek/persetujuan-pengembalian");
    } catch (err) {
      toast.error(pesanError(err, "Gagal menyimpan keputusan"));
    } finally {
      setProses(false);
    }
  };

  if (!isi) {
    return (
      <div className={kelasKartu}>
        <PageLoading label="Memuat pengajuan..." />
      </div>
    );
  }

  const { d } = isi;
  const menunggu = d.status === "diajukan";
  const hari = lamaHari(d.tanggal_mulai, d.tanggal_sampai);

  return (
    <div className="w-full space-y-5">
      <KepalaHalaman
        ikon={History}
        judul="Tinjau Pengajuan Pengembalian Siswa"
        subjudul={`Diajukan oleh Guru BK · ${d.nama_pengaju || "–"} · ${tanggalPendek(d.tanggal_pengajuan)}`}
        catatanRahasia={false}
        kanan={
          <LencanaStatus warna={WARNA_STATUS_PENGEMBALIAN[d.status]}>
            {menunggu ? "Menunggu Persetujuan" : labelDari(STATUS_PENGEMBALIAN, d.status)}
          </LencanaStatus>
        }
      />

      <div className={`${kelasKartu} px-5 md:px-6 py-6 space-y-7`}>
        <section>
          <JudulBagian nomor={1} judul="Data Siswa" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Baris label="Nama Siswa">{d.nama_siswa}</Baris>
            <Baris label="Kelas · NISN">{`${d.nama_kelas || "–"} · ${d.nisn || "–"}`}</Baris>
            <Baris label="Orang Tua / Wali Penerima">
              {d.nama_orang_tua ? `${d.nama_orang_tua} (${labelHubungan(d.hubungan_orang_tua)})` : null}
            </Baris>
            <Baris label="Catatan BK sebelumnya">{`${isi.riwayat.length} catatan`}</Baris>
          </div>
        </section>

        <section>
          <JudulBagian nomor={2} judul="Detail Pengajuan" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Baris label="Nomor Surat">{d.nomor_surat}</Baris>
            <Baris label="Tanggal Pengajuan">{tanggalPanjang(d.tanggal_pengajuan)}</Baris>
            <Baris label="Jenis Pengembalian">{labelDari(JENIS_PENGEMBALIAN, d.jenis)}</Baris>
            <Baris label="Periode">{`${periodePendek(d)}${hari ? ` (${hari} hari)` : ""}`}</Baris>
          </div>
          <div className="mt-4 space-y-4">
            <Baris label="Alasan Pengembalian">{d.alasan}</Baris>
            <Baris label="Dasar Pertimbangan">{d.dasar_pertimbangan}</Baris>
          </div>
        </section>

        <section>
          <JudulBagian nomor={3} judul="Riwayat Pembinaan BK" />
          {isi.riwayat.length ? (
            <ul className="space-y-2">
              {isi.riwayat.map((r, i) => (
                <li key={i} className="flex items-center gap-4 rounded-xl border border-gray-200 bg-gray-50/60 px-4 py-3 text-sm">
                  <span className="text-gray-500 w-24 shrink-0">{tanggalPendek(r.t)}</span>
                  <span className="flex-1 text-gray-900">{r.teks}</span>
                  <LencanaStatus>{r.status}</LencanaStatus>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-gray-400">Belum ada catatan pembinaan BK</p>
          )}
        </section>

        <section>
          <JudulBagian nomor={4} judul="Lampiran" />
          {isi.lampiran.length ? <DaftarLampiranTersimpan lampiran={isi.lampiran} /> : <p className="text-sm text-gray-400">Tidak ada lampiran</p>}
        </section>

        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
          Pengembalian sementara: status siswa tetap aktif. Jika jenisnya permanen, status siswa otomatis menjadi
          "Dikembalikan" setelah disetujui. Keputusan tidak dapat diubah dan tercatat di audit log.
        </p>

        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" onClick={() => navigate("/kepsek/persetujuan-pengembalian")} className={kelasTombolGaris}>
            Kembali
          </button>
          {menunggu && (
            <>
              <button
                type="button"
                onClick={() => setKeputusan("ditolak")}
                className={`${kelasTombolGaris} text-red-700 bg-red-50 border-red-200 hover:bg-red-100`}
              >
                Tolak Pengajuan
              </button>
              <button
                type="button"
                onClick={() => setKeputusan("disetujui")}
                className={`${kelasTombolGaris} text-green-700 bg-green-50 border-green-200 hover:bg-green-100`}
              >
                Setujui Pengembalian
              </button>
            </>
          )}
        </div>
      </div>

      {keputusan && (
        <ModalDasar
          terbuka
          onTutup={() => !proses && setKeputusan(null)}
          judul={keputusan === "disetujui" ? "Setujui pengembalian siswa?" : "Tolak pengajuan pengembalian?"}
          subjudul={
            keputusan === "disetujui"
              ? "Setelah disetujui, Guru BK dapat menerbitkan dan mencetak surat pengembalian. Keputusan tidak dapat diubah."
              : "Siswa tetap mengikuti kegiatan belajar seperti biasa. Catatan penolakan akan diteruskan ke Guru BK."
          }
          footer={
            <>
              <button type="button" onClick={() => setKeputusan(null)} disabled={proses} className={kelasTombolGaris}>
                Batal
              </button>
              <button
                type="button"
                onClick={putuskan}
                disabled={proses}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-60 ${
                  keputusan === "disetujui" ? "bg-[var(--smk-primary)] hover:bg-[var(--smk-primary-dark)]" : "bg-red-600 hover:bg-red-700"
                }`}
              >
                {keputusan === "disetujui" ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                {proses ? "Menyimpan..." : keputusan === "disetujui" ? "Ya, Setujui" : "Tolak Pengajuan"}
              </button>
            </>
          }
        >
          <div className="p-6 space-y-4">
            <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm">
              <div className="font-semibold text-gray-900">
                {d.nama_siswa} · {d.nama_kelas || "–"}
              </div>
              <div className="text-xs text-gray-500">
                {labelDari(JENIS_PENGEMBALIAN, d.jenis)} · {periodePendek(d)}
                {d.nama_orang_tua ? ` · Orang tua: ${d.nama_orang_tua} (${labelHubungan(d.hubungan_orang_tua)})` : ""}
              </div>
            </div>
            <label className="block">
              <span className="block text-xs font-semibold text-gray-700 mb-1.5">
                {keputusan === "disetujui" ? "Catatan keputusan (opsional)" : "Catatan penolakan"}{" "}
                {keputusan === "ditolak" && <span className="text-red-500">*</span>}
              </span>
              <textarea
                rows={3}
                className={`${kelasMasukan} resize-none`}
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder={keputusan === "disetujui" ? "Contoh: Disetujui, orang tua wajib melapor perkembangan siswa setiap minggu." : "Alasan penolakan untuk Guru BK"}
              />
            </label>
          </div>
        </ModalDasar>
      )}
    </div>
  );
}
