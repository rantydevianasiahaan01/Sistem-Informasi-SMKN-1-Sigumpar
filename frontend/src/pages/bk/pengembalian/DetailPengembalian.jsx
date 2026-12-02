import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { CheckCircle2, FileText, Pencil, Printer, XCircle } from "lucide-react";
import { bkApi, pesanError } from "../../../api/bkApi";
import PageLoading from "../../../components/common/PageLoading";
import { DaftarLampiranTersimpan, LencanaStatus, ModalDasar } from "../Komponen";
import { kelasTombolGaris, kelasTombolUtama } from "../gaya";
import {
  JENIS_PENGEMBALIAN,
  labelDari,
  labelHubungan,
  lamaHari,
  periodePendek,
  STATUS_PENGEMBALIAN,
  tanggalPanjang,
  WARNA_STATUS_PENGEMBALIAN,
  waktuLokal,
} from "../konstanta";

function Baris({ label, children }) {
  return (
    <div>
      <div className="text-xs text-gray-500">{label}</div>
      <div className="text-sm text-gray-900 whitespace-pre-line">{children || "–"}</div>
    </div>
  );
}

/**
 * Panel samping "Detail Pengembalian Siswa" (Figma "Guru BK · Detail &
 * Riwayat Pengembalian"): keputusan kepala sekolah, data siswa, pengajuan,
 * lampiran, dan surat yang sudah diterbitkan. Guru BK dapat menandai selesai
 * dan mencetak surat setelah disetujui.
 */
export default function DetailPengembalian({ id, mode = "bk", onTutup, onCetak, onUbah, onBerubah }) {
  const [isi, setIsi] = useState(null);
  const [proses, setProses] = useState(false);
  const [versi, setVersi] = useState(0);

  useEffect(() => {
    let aktif = true;
    (async () => {
      try {
        const res = await bkApi.detailPengembalian(id);
        const d = res.data.data;
        const [lamp, ortu, surat] = await Promise.all([
          bkApi.daftarLampiran({ pengembalian_id: id }).catch(() => ({ data: { data: [] } })),
          bkApi.profilSiswa(d.siswa_id).catch(() => ({ data: { data: {} } })),
          mode === "bk"
            ? bkApi.daftarSurat({ siswa_id: d.siswa_id, jenis_surat: "pengembalian_siswa", batas: 200 }).catch(() => ({ data: { data: [] } }))
            : Promise.resolve({ data: { data: [] } }),
        ]);
        if (!aktif) return;
        setIsi({
          d,
          lampiran: lamp.data.data || [],
          noHp: (ortu.data.data?.orang_tua || []).find((o) => o.id === d.orang_tua_id)?.no_hp || null,
          arsip: (surat.data.data || []).filter((a) => a.pengembalian_id === d.id),
        });
      } catch (err) {
        if (!aktif) return;
        toast.error(pesanError(err, "Gagal memuat detail pengembalian"));
        onTutup();
      }
    })();
    return () => {
      aktif = false;
    };
    // Dimuat ulang hanya bila id atau versi berubah
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, versi]);

  const tandaiSelesai = async () => {
    if (!window.confirm("Tandai pengembalian ini selesai? Status tidak dapat dikembalikan.")) return;
    setProses(true);
    try {
      await bkApi.selesaikanPengembalian(id);
      toast.success("Pengembalian ditandai selesai");
      onBerubah?.();
      setVersi((v) => v + 1);
    } catch (err) {
      toast.error(pesanError(err, "Gagal menandai selesai"));
    } finally {
      setProses(false);
    }
  };

  const d = isi?.d;
  const hari = d ? lamaHari(d.tanggal_mulai, d.tanggal_sampai) : null;
  const bk = mode === "bk";

  return (
    <ModalDasar
      terbuka
      samping
      lebar="max-w-lg"
      onTutup={onTutup}
      judul="Detail Pengembalian Siswa"
      subjudul={d ? `${d.nama_siswa} · ${d.nama_kelas || "–"} · Diajukan ${tanggalPanjang(d.tanggal_pengajuan)}` : ""}
      kananJudul={d && <LencanaStatus warna={WARNA_STATUS_PENGEMBALIAN[d.status]}>{labelDari(STATUS_PENGEMBALIAN, d.status)}</LencanaStatus>}
      footer={
        d && (
          <>
            <button type="button" onClick={onTutup} className={kelasTombolGaris}>
              Tutup
            </button>
            {bk && d.status === "diajukan" && (
              <button type="button" onClick={() => onUbah(d.id)} className={kelasTombolGaris}>
                <Pencil className="w-4 h-4" /> Ubah
              </button>
            )}
            {bk && d.status === "disetujui" && (
              <button type="button" onClick={tandaiSelesai} disabled={proses} className={`${kelasTombolGaris} text-green-700 bg-green-50 border-green-200 hover:bg-green-100`}>
                Tandai Selesai
              </button>
            )}
            {bk && ["disetujui", "selesai"].includes(d.status) && (
              <button type="button" onClick={() => onCetak(d.id)} className={kelasTombolUtama}>
                <Printer className="w-4 h-4" /> Cetak Surat
              </button>
            )}
          </>
        )
      }
    >
      {!d ? (
        <PageLoading label="Memuat detail..." />
      ) : (
        <div className="p-6 space-y-6">
          {d.status === "diajukan" && (
            <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
              Menunggu persetujuan Kepala Sekolah.
            </p>
          )}
          {["disetujui", "selesai", "ditolak"].includes(d.status) && d.diputuskan_oleh && (
            <div
              className={`rounded-xl border px-4 py-3 text-sm ${
                d.status === "ditolak" ? "bg-red-50 border-red-200 text-red-800" : "bg-green-50 border-green-200 text-green-800"
              }`}
            >
              <div className="font-semibold flex items-center gap-2">
                {d.status === "ditolak" ? <XCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                {d.status === "ditolak" ? "Ditolak Kepala Sekolah" : "Disetujui Kepala Sekolah"}
              </div>
              <div className="text-xs mt-0.5">
                {d.nama_pemutus || "–"} · {waktuLokal(d.tanggal_keputusan)}
              </div>
              {d.catatan_keputusan && <div className="mt-1">Catatan: “{d.catatan_keputusan}”</div>}
            </div>
          )}

          <section className="space-y-3">
            <h3 className="font-bold text-gray-900">Data Siswa</h3>
            <div className="grid grid-cols-2 gap-4">
              <Baris label="Nama Siswa">{d.nama_siswa}</Baris>
              <Baris label="Kelas · NISN">{`${d.nama_kelas || "–"} · ${d.nisn || "–"}`}</Baris>
              <Baris label="Orang Tua / Wali Penerima">
                {d.nama_orang_tua ? `${d.nama_orang_tua} (${labelHubungan(d.hubungan_orang_tua)})` : null}
              </Baris>
              <Baris label="No. HP Orang Tua">{isi.noHp}</Baris>
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="font-bold text-gray-900">Pengajuan</h3>
            <div className="grid grid-cols-2 gap-4">
              <Baris label="Nomor Surat">{d.nomor_surat}</Baris>
              <Baris label="Tanggal Pengajuan">{tanggalPanjang(d.tanggal_pengajuan)}</Baris>
              <Baris label="Jenis">{labelDari(JENIS_PENGEMBALIAN, d.jenis)}</Baris>
              <Baris label="Periode">{`${periodePendek(d)}${hari ? ` (${hari} hari)` : ""}`}</Baris>
            </div>
            <Baris label="Alasan">{d.alasan}</Baris>
            <Baris label="Dasar Pertimbangan">{d.dasar_pertimbangan}</Baris>
            <Baris label="Diajukan oleh">{d.nama_pengaju ? `${d.nama_pengaju} (Guru BK)` : null}</Baris>
          </section>

          <section className="space-y-3">
            <h3 className="font-bold text-gray-900">Lampiran ({isi.lampiran.length})</h3>
            {isi.lampiran.length ? <DaftarLampiranTersimpan lampiran={isi.lampiran} /> : <p className="text-sm text-gray-400">Belum ada lampiran</p>}
          </section>

          {bk && (
            <section className="space-y-3">
              <h3 className="font-bold text-gray-900">Surat Pengembalian</h3>
              {isi.arsip.length ? (
                <ul className="space-y-2">
                  {isi.arsip.map((a) => (
                    <li key={a.id} className="flex items-center gap-3 text-sm border border-gray-200 rounded-xl px-3 py-2">
                      <FileText className="w-4 h-4 text-gray-500" />
                      <div>
                        <div className="font-semibold">{a.nomor_surat || "Tanpa nomor"}</div>
                        <div className="text-xs text-gray-500">Diterbitkan {waktuLokal(a.diterbitkan_pada)} · arsip read-only</div>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-gray-400">
                  {["disetujui", "selesai"].includes(d.status) ? "Belum dicetak" : "Dapat dicetak setelah disetujui"}
                </p>
              )}
            </section>
          )}
        </div>
      )}
    </ModalDasar>
  );
}
