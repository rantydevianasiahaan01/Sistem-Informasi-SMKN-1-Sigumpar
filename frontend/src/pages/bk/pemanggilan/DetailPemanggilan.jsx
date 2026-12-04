import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Pencil, Printer } from "lucide-react";
import { bkApi, pesanError } from "../../../api/bkApi";
import PageLoading from "../../../components/common/PageLoading";
import { DaftarLampiranTersimpan, LencanaStatus, ModalDasar } from "../Komponen";
import { kelasTombolGaris, kelasTombolUtama } from "../gaya";
import { hariTanggal, labelDari, labelHubungan, labelKategori, STATUS_PANGGILAN, tanggalPanjang, waktuLokal } from "../konstanta";

function Baris({ label, children }) {
  return (
    <div>
      <div className="text-xs text-gray-500">{label}</div>
      <div className="text-sm text-gray-900 whitespace-pre-line">{children || "–"}</div>
    </div>
  );
}

/**
 * Modal detail satu pemanggilan: data, hasil pertemuan, lampiran, dan surat
 * yang sudah diterbitkan (arsip read-only). Komponen dipasang ulang tiap
 * dibuka.
 */
export default function DetailPemanggilan({ id, onTutup, onCetak, onUbah, bolehUbah }) {
  const [isi, setIsi] = useState(null);

  useEffect(() => {
    let aktif = true;
    (async () => {
      try {
        const res = await bkApi.detailPemanggilan(id);
        const d = res.data.data;
        const [lamp, surat] = await Promise.all([
          bkApi.daftarLampiran({ pemanggilan_id: id }).catch(() => ({ data: { data: [] } })),
          bkApi.daftarSurat({ siswa_id: d.siswa_id, jenis_surat: "pemanggilan_ortu", batas: 200 }).catch(() => ({ data: { data: [] } })),
        ]);
        if (!aktif) return;
        setIsi({
          d,
          lampiran: lamp.data.data || [],
          arsip: (surat.data.data || []).filter((a) => a.pemanggilan_id === d.id),
        });
      } catch (err) {
        if (!aktif) return;
        toast.error(pesanError(err, "Gagal memuat detail pemanggilan"));
        onTutup();
      }
    })();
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
      onTutup={onTutup}
      judul="Detail Pemanggilan Orang Tua"
      subjudul={d ? `${d.nama_siswa} · ${d.nama_kelas || "–"}` : ""}
      lebar="max-w-2xl"
      footer={
        d && (
          <>
            <button type="button" onClick={onTutup} className={kelasTombolGaris}>
              Tutup
            </button>
            {bolehUbah && (
              <button type="button" onClick={() => onCetak(d.id)} className={kelasTombolGaris}>
                <Printer className="w-4 h-4" /> Cetak Surat
              </button>
            )}
            {bolehUbah && d.status !== "selesai" && (
              <button type="button" onClick={() => onUbah(d.id)} className={kelasTombolUtama}>
                <Pencil className="w-4 h-4" /> Ubah
              </button>
            )}
          </>
        )
      }
    >
      {!d ? (
        <PageLoading label="Memuat detail..." />
      ) : (
        <div className="p-6 space-y-5">
          <div className="flex items-center gap-2">
            <LencanaStatus>{labelDari(STATUS_PANGGILAN, d.status)}</LencanaStatus>
            <span className="text-xs text-gray-500">Dibuat oleh {d.nama_pembuat || "–"}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Baris label="Nomor Surat">{d.nomor_surat}</Baris>
            <Baris label="Tanggal Surat">{d.tanggal_surat ? tanggalPanjang(d.tanggal_surat) : null}</Baris>
            <Baris label="Jadwal Panggilan">
              {`${hariTanggal(d.tanggal_panggilan)}${d.jam ? ` · ${d.jam} WIB` : ""}${d.tempat ? ` · ${d.tempat}` : ""}`}
            </Baris>
            <Baris label="Kategori">{labelKategori(d.kategori)}</Baris>
            <Baris label="Orang Tua / Wali">
              {d.nama_orang_tua ? `${d.nama_orang_tua} (${labelHubungan(d.hubungan_orang_tua)})` : null}
            </Baris>
          </div>
          <Baris label="Alasan Pemanggilan">{d.alasan}</Baris>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Baris label="Hasil Pertemuan">{d.hasil_pertemuan}</Baris>
            <Baris label="Kesepakatan">{d.kesepakatan}</Baris>
            <Baris label="Tindak Lanjut">{d.tindak_lanjut}</Baris>
          </div>
          <div>
            <div className="text-xs text-gray-500 mb-2">Lampiran</div>
            {isi.lampiran.length ? <DaftarLampiranTersimpan lampiran={isi.lampiran} /> : <p className="text-sm text-gray-400">Belum ada lampiran</p>}
          </div>
          <div>
            <div className="text-xs text-gray-500 mb-2">Surat yang sudah diterbitkan</div>
            {isi.arsip.length ? (
              <ul className="text-sm space-y-1">
                {isi.arsip.map((a) => (
                  <li key={a.id} className="flex justify-between gap-3 border border-gray-200 rounded-xl px-3 py-2">
                    <span>{a.nomor_surat || "Tanpa nomor"} · {tanggalPanjang(a.tanggal_surat)}</span>
                    <span className="text-xs text-gray-500">diterbitkan {waktuLokal(a.diterbitkan_pada)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-gray-400">Belum ada surat yang dicetak</p>
            )}
          </div>
        </div>
      )}
    </ModalDasar>
  );
}
