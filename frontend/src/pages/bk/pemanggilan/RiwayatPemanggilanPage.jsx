import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { ChevronDown, Eye, History, Pencil, Plus, Printer, Search } from "lucide-react";
import { bkApi, pesanError } from "../../../api/bkApi";
import usePagination from "../../../hooks/usePagination";
import PageLoading from "../../../components/common/PageLoading";
import { hasRole } from "../../../sesi";
import ModalSurat from "../ModalSurat";
import DetailPemanggilan from "./DetailPemanggilan";
import { KartuFilter, KepalaHalaman, LencanaStatus, Paginasi, SelSiswaOrtu } from "../Komponen";
import { kelasKartu, kelasLabel, kelasMasukan, kelasTombolIkon, kelasTombolUtama } from "../gaya";
import { hitungKartuStatus, labelDari, labelKategori, periodeBulanIni, STATUS_PANGGILAN, tanggalPendek } from "../konstanta";

const UKURAN_HALAMAN = 6;

/**
 * Riwayat Pemanggilan Orang Tua (Figma Frame 1). Data diambil per periode
 * dari API; kelas, status, pencarian, dan urutan disaring di peramban.
 */
export default function RiwayatPemanggilanPage() {
  const navigate = useNavigate();
  // K-13: pencatatan BK hanya oleh Guru BK
  // K-13: hanya Guru BK yang membuat, mengubah, dan mencetak surat.
  // Waka dan Wali Kelas membuka halaman ini untuk melihat saja (Sprint 5).
  const bolehUbah = hasRole("bk");

  const [periode, setPeriode] = useState(periodeBulanIni);
  const [versi, setVersi] = useState(0);
  const kunci = `${periode.dari}|${periode.sampai}|${versi}`;
  const [hasil, setHasil] = useState({ kunci: null, data: [], ringkasan: null });
  const memuat = hasil.kunci !== kunci;

  const [kelas, setKelas] = useState("");
  const [status, setStatus] = useState("");
  const [cari, setCari] = useState("");
  const [terbaru, setTerbaru] = useState(true);
  const [detailId, setDetailId] = useState(null);
  const [suratId, setSuratId] = useState(null);

  useEffect(() => {
    let aktif = true;
    bkApi
      .daftarPemanggilan({ dari: periode.dari || undefined, sampai: periode.sampai || undefined, batas: 200 })
      .then(
        (res) =>
          aktif && setHasil({ kunci, data: res.data?.data || [], ringkasan: res.data?.ringkasan || null }),
      )
      .catch((err) => {
        if (!aktif) return;
        toast.error(pesanError(err, "Gagal memuat riwayat pemanggilan"));
        setHasil({ kunci, data: [], ringkasan: null });
      });
    return () => {
      aktif = false;
    };
  }, [kunci, periode.dari, periode.sampai]);

  const daftarKelas = useMemo(
    () => [...new Set(hasil.data.map((p) => p.nama_kelas).filter(Boolean))].sort(),
    [hasil.data],
  );

  // Disaring kelas dan pencarian (dasar hitungan kartu status)
  const dasar = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return hasil.data.filter(
      (p) =>
        (!kelas || p.nama_kelas === kelas) &&
        (!q ||
          [p.nama_siswa, p.alasan, p.nomor_surat, p.nama_orang_tua, p.nisn].some((v) =>
            String(v || "").toLowerCase().includes(q),
          )),
    );
  }, [hasil.data, kelas, cari]);

  // Kartu status memakai ringkasan server (periode sama dengan server). Bila kelas
  // atau pencarian dipakai, angka dihitung dari baris supaya cocok dengan tabel.
  const saringanPeramban = Boolean(kelas || cari.trim());
  const hitung = useMemo(
    () => hitungKartuStatus(STATUS_PANGGILAN, dasar, hasil.ringkasan, () => !saringanPeramban),
    [dasar, hasil.ringkasan, saringanPeramban],
  );

  const tampil = useMemo(() => {
    const list = status ? dasar.filter((p) => p.status === status) : [...dasar];
    list.sort((a, b) => {
      const x = `${a.tanggal_panggilan} ${String(a.id).padStart(9, "0")}`;
      const y = `${b.tanggal_panggilan} ${String(b.id).padStart(9, "0")}`;
      return terbaru ? y.localeCompare(x) : x.localeCompare(y);
    });
    return list;
  }, [dasar, status, terbaru]);
  const pg = usePagination(tampil, UKURAN_HALAMAN);

  const ubah = (id) => navigate(`/bk/pemanggilan?id=${id}`);

  return (
    <div className="w-full space-y-5">
      <KepalaHalaman
        ikon={History}
        judul="Riwayat Pemanggilan Orang Tua"
        subjudul="Seluruh catatan surat panggilan, kehadiran, dan hasil pertemuan."
        catatanRahasia={false}
        kanan={
          bolehUbah && (
            <button type="button" onClick={() => navigate("/bk/pemanggilan")} className={kelasTombolUtama}>
              <Plus className="w-4 h-4" /> Buat Pemanggilan
            </button>
          )
        }
      />

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <KartuFilter label="Semua" jumlah={hitung[""]} aktif={status === ""} onKlik={() => setStatus("")} />
        {STATUS_PANGGILAN.map((s) => (
          <KartuFilter key={s.value} label={s.label} jumlah={hitung[s.value]} aktif={status === s.value} onKlik={() => setStatus(s.value)} />
        ))}
      </div>

      <div className={`${kelasKartu} px-5 py-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-[1fr_1.4fr_1fr_1.4fr] gap-4`}>
        <label className="block">
          <span className={kelasLabel}>Kelas</span>
          <select className={kelasMasukan} value={kelas} onChange={(e) => setKelas(e.target.value)}>
            <option value="">Semua Kelas</option>
            {daftarKelas.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </label>
        <div>
          <span className={kelasLabel}>Periode</span>
          <div className="flex items-center gap-2">
            <input type="date" className={kelasMasukan} value={periode.dari} onChange={(e) => setPeriode((p) => ({ ...p, dari: e.target.value }))} aria-label="Dari tanggal" />
            <span className="text-gray-400">–</span>
            <input type="date" className={kelasMasukan} value={periode.sampai} onChange={(e) => setPeriode((p) => ({ ...p, sampai: e.target.value }))} aria-label="Sampai tanggal" />
          </div>
        </div>
        <label className="block">
          <span className={kelasLabel}>Status</span>
          <select className={kelasMasukan} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Semua status</option>
            {STATUS_PANGGILAN.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={kelasLabel}>Pencarian</span>
          <span className="relative block">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input type="search" className={`${kelasMasukan} pl-9`} value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari nama siswa, alasan, atau nomor surat" />
          </span>
        </label>
      </div>

      <div className={`${kelasKartu} overflow-hidden`}>
        <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-bold text-gray-900 flex items-center gap-2">
            Daftar Pemanggilan Orang Tua
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-600">{tampil.length} data</span>
          </h2>
          <button type="button" onClick={() => setTerbaru((t) => !t)} className="text-sm text-gray-500 inline-flex items-center gap-1">
            Urutkan: <span className="font-semibold text-[var(--smk-primary)]">{terbaru ? "Terbaru" : "Terlama"}</span>
            <ChevronDown className="w-4 h-4 text-[var(--smk-primary)]" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 text-[11px] font-semibold text-gray-600 uppercase tracking-wide">
                <th className="px-4 py-3 text-left min-w-[200px]">Siswa &amp; Orang Tua</th>
                <th className="px-4 py-3 text-left">Jadwal</th>
                <th className="px-4 py-3 text-left">Kategori</th>
                <th className="px-4 py-3 text-left min-w-[200px]">Alasan</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-left">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {memuat ? (
                <tr>
                  <td colSpan={6}>
                    <PageLoading label="Memuat riwayat pemanggilan..." />
                  </td>
                </tr>
              ) : pg.items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-14 text-center text-gray-400">
                    {hasil.data.length ? "Tidak ada pemanggilan yang cocok dengan filter" : "Belum ada pemanggilan pada periode ini"}
                  </td>
                </tr>
              ) : (
                pg.items.map((p) => (
                  <tr key={p.id} className="hover:bg-gray-50/70">
                    <td className="px-4 py-3">
                      <SelSiswaOrtu nama={p.nama_siswa} kelas={p.nama_kelas} namaOrtu={p.nama_orang_tua} hubungan={p.hubungan_orang_tua} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-semibold text-gray-900">{tanggalPendek(p.tanggal_panggilan)}</div>
                      <div className="text-[11px] text-gray-400">
                        {[p.jam, p.tempat].filter(Boolean).join(" · ") || "–"}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-gray-700">{labelKategori(p.kategori)}</td>
                    <td className="px-4 py-3 text-gray-700">
                      <span className="line-clamp-1" title={p.alasan}>
                        {p.alasan}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <LencanaStatus>{labelDari(STATUS_PANGGILAN, p.status)}</LencanaStatus>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1.5">
                        <button type="button" className={kelasTombolIkon} onClick={() => setDetailId(p.id)} title="Lihat detail" aria-label="Lihat detail">
                          <Eye className="w-4 h-4" />
                        </button>
                        {bolehUbah && (
                          <button type="button" className={kelasTombolIkon} onClick={() => setSuratId(p.id)} title="Cetak surat" aria-label="Cetak surat">
                            <Printer className="w-4 h-4" />
                          </button>
                        )}
                        <button type="button" className={kelasTombolIkon} onClick={() => setDetailId(p.id)} title="Riwayat surat dan lampiran" aria-label="Riwayat surat dan lampiran">
                          <History className="w-4 h-4" />
                        </button>
                        {bolehUbah && p.status !== "selesai" && (
                          <button type="button" className={kelasTombolIkon} onClick={() => ubah(p.id)} title="Ubah" aria-label="Ubah">
                            <Pencil className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="px-5 py-4 border-t border-gray-100">
          <Paginasi pagination={pg} />
        </div>
      </div>

      {detailId && (
        <DetailPemanggilan
          id={detailId}
          bolehUbah={bolehUbah}
          onTutup={() => setDetailId(null)}
          onUbah={(id) => ubah(id)}
          onCetak={(id) => {
            setDetailId(null);
            setSuratId(id);
          }}
        />
      )}
      {suratId && (
        <ModalSurat terbuka induk={{ pemanggilan_id: suratId }} onTutup={() => setSuratId(null)} onTerbit={() => setVersi((v) => v + 1)} />
      )}
    </div>
  );
}
