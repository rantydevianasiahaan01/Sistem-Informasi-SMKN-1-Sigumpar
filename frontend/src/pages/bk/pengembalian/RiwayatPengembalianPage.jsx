import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { History, Plus } from "lucide-react";
import ModalSurat from "../ModalSurat";
import { KepalaHalaman } from "../Komponen";
import { kelasTombolUtama } from "../gaya";
import { hasRole } from "../../../sesi";
import DaftarPengembalian from "./DaftarPengembalian";
import DetailPengembalian from "./DetailPengembalian";
import RiwayatAktivitas from "./RiwayatAktivitas";

/**
 * Riwayat Pengembalian Siswa ke Orang Tua (Figma Frame 2–3).
 * Guru BK: mode "bk" (ajukan, ubah, cetak, tandai selesai).
 * Waka dan Wali Kelas: mode "lihat", tanpa tombol pencatatan (K-13, Sprint 5).
 */
export default function RiwayatPengembalianPage() {
  const navigate = useNavigate();
  const bolehUbah = hasRole("bk");
  const mode = bolehUbah ? "bk" : "lihat";
  const [versi, setVersi] = useState(0);
  const [detailId, setDetailId] = useState(null);
  const [suratId, setSuratId] = useState(null);
  const [riwayatId, setRiwayatId] = useState(null);

  const ubah = (id) => navigate(`/bk/pengembalian?id=${id}`);

  return (
    <div className="w-full space-y-5">
      <KepalaHalaman
        ikon={History}
        judul="Riwayat Pengembalian Siswa ke Orang Tua"
        subjudul="Status pengajuan pengembalian beserta keputusan kepala sekolah."
        catatanRahasia={false}
        kanan={
          bolehUbah && (
            <button type="button" onClick={() => navigate("/bk/pengembalian")} className={kelasTombolUtama}>
              <Plus className="w-4 h-4" /> Ajukan Pengembalian
            </button>
          )
        }
      />

      <DaftarPengembalian mode={mode} versi={versi} onLihat={setDetailId} onCetak={setSuratId} onUbah={ubah} onRiwayat={setRiwayatId} />

      {detailId && (
        <DetailPengembalian
          id={detailId}
          mode={mode}
          onTutup={() => setDetailId(null)}
          onUbah={ubah}
          onBerubah={() => setVersi((v) => v + 1)}
          onCetak={(id) => {
            setDetailId(null);
            setSuratId(id);
          }}
        />
      )}
      {riwayatId && <RiwayatAktivitas id={riwayatId} onTutup={() => setRiwayatId(null)} />}
      {suratId && (
        <ModalSurat terbuka induk={{ pengembalian_id: suratId }} onTutup={() => setSuratId(null)} onTerbit={() => setVersi((v) => v + 1)} />
      )}
    </div>
  );
}
