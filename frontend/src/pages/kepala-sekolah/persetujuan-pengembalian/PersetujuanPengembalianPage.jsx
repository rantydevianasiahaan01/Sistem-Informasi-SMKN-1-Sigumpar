import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { History } from "lucide-react";
import { KepalaHalaman } from "../../bk/Komponen";
import DaftarPengembalian from "../../bk/pengembalian/DaftarPengembalian";
import DetailPengembalian from "../../bk/pengembalian/DetailPengembalian";
import RiwayatAktivitas from "../../bk/pengembalian/RiwayatAktivitas";

/**
 * Persetujuan Pengembalian Siswa untuk kepala sekolah (Figma "Menu Kepala
 * Sekolah · BK", Frame 1 dan 5). Pengajuan yang menunggu ditampilkan lebih
 * dulu; tombol Tinjau membuka halaman keputusan.
 */
export default function PersetujuanPengembalianPage() {
  const navigate = useNavigate();
  const [detailId, setDetailId] = useState(null);
  const [riwayatId, setRiwayatId] = useState(null);

  return (
    <div className="w-full space-y-5">
      <KepalaHalaman
        ikon={History}
        judul="Persetujuan Pengembalian Siswa"
        subjudul="Tinjau pengajuan dari Guru BK. Pengembalian siswa baru berlaku setelah Anda setujui."
        catatanRahasia={false}
      />
      <DaftarPengembalian
        mode="kepsek"
        onLihat={setDetailId}
        onRiwayat={setRiwayatId}
        onTinjau={(id) => navigate(`/kepsek/persetujuan-pengembalian/${id}`)}
      />
      {detailId && <DetailPengembalian id={detailId} mode="kepsek" onTutup={() => setDetailId(null)} />}
      {riwayatId && <RiwayatAktivitas id={riwayatId} onTutup={() => setRiwayatId(null)} />}
    </div>
  );
}
