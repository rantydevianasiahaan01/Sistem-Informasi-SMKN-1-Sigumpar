import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { ChevronDown, Eye, History, Pencil, Printer, Search } from "lucide-react";
import { bkApi, pesanError } from "../../../api/bkApi";
import usePagination from "../../../hooks/usePagination";
import PageLoading from "../../../components/common/PageLoading";
import { KartuFilter, LencanaStatus, Paginasi, SelSiswaOrtu } from "../Komponen";
import { kelasKartu, kelasLabel, kelasMasukan, kelasTombolIkon, kelasTombolUtama } from "../gaya";
import {
  hitungKartuStatus,
  JENIS_PENGEMBALIAN,
  labelDari,
  periodeBulanIni,
  periodePendek,
  STATUS_PENGEMBALIAN,
  tanggalPendek,
  WARNA_STATUS_PENGEMBALIAN,
} from "../konstanta";

const UKURAN_HALAMAN = 6;
const labelJenis = (v) => JENIS_PENGEMBALIAN.find((j) => j.value === v)?.pendek || v;

/**
 * Kartu status, filter, dan tabel pengajuan pengembalian. Dipakai di
 * Riwayat Pengembalian (guru BK, Figma Frame 2–3) dan Persetujuan
 * Pengembalian (kepala sekolah). Periode menyaring tanggal pengajuan.
 *
 * mode "bk": aksi lihat, cetak (bila disetujui/selesai), ubah (bila diajukan)
 * mode "kepsek": tombol Tinjau untuk yang diajukan, lihat untuk yang lain
 * mode "lihat": Waka dan Wali Kelas, hanya lihat detail dan riwayat aktivitas
 */
export default function DaftarPengembalian({ mode, versi = 0, onLihat, onCetak, onUbah, onTinjau, onRiwayat }) {
  const kepsek = mode === "kepsek";
  const modeBk = mode === "bk";
  const [hasil, setHasil] = useState(null);
  // Jumlah per status dari server (tidak terbatas 200 baris yang dimuat)
  const [ringkasan, setRingkasan] = useState(null);
  const [periode, setPeriode] = useState(periodeBulanIni);
  const [kelas, setKelas] = useState("");
  const [status, setStatus] = useState(kepsek ? "diajukan" : "");
  const [cari, setCari] = useState("");
  const [terbaru, setTerbaru] = useState(true);

  useEffect(() => {
    let aktif = true;
    bkApi
      .daftarPengembalian({ batas: 200 })
      .then((res) => {
        if (!aktif) return;
        setHasil(res.data?.data || []);
        setRingkasan(res.data?.ringkasan || null);
      })
      .catch((err) => {
        if (!aktif) return;
        toast.error(pesanError(err, "Gagal memuat data pengembalian"));
        setHasil([]);
        setRingkasan(null);
      });
    return () => {
      aktif = false;
    };
  }, [versi]);

  const daftarKelas = useMemo(() => [...new Set((hasil || []).map((p) => p.nama_kelas).filter(Boolean))].sort(), [hasil]);

  const dasar = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return (hasil || []).filter(
      (p) =>
        // yang masih diajukan selalu tampil agar tidak terlewat
        (p.status === "diajukan" ||
          ((!periode.dari || p.tanggal_pengajuan >= periode.dari) && (!periode.sampai || p.tanggal_pengajuan <= periode.sampai))) &&
        (!kelas || p.nama_kelas === kelas) &&
        (!q || [p.nama_siswa, p.alasan, p.nomor_surat, p.nama_orang_tua].some((v) => String(v || "").toLowerCase().includes(q))),
    );
  }, [hasil, periode, kelas, cari]);

  const tampil = useMemo(() => {
    const list = status ? dasar.filter((p) => p.status === status) : [...dasar];
    list.sort((a, b) => {
      const x = `${a.tanggal_pengajuan} ${String(a.id).padStart(9, "0")}`;
      const y = `${b.tanggal_pengajuan} ${String(b.id).padStart(9, "0")}`;
      return terbaru ? y.localeCompare(x) : x.localeCompare(y);
    });
    return list;
  }, [dasar, status, terbaru]);
  const pg = usePagination(tampil, UKURAN_HALAMAN);

  const labelStatus = (s) => (kepsek && s === "diajukan" ? "Menunggu Persetujuan" : labelDari(STATUS_PENGEMBALIAN, s));
  // Angka kartu dari ringkasan server bila saringan halaman sama dengan server.
  // - "Diajukan" selalu tampil tanpa melihat periode, jadi cukup tanpa kelas/pencarian.
  // - Status lain juga butuh periode kosong, karena API pengembalian belum punya
  //   filter periode (periode disaring di peramban).
  const saringanPeramban = Boolean(kelas || cari.trim());
  const adaPeriode = Boolean(periode.dari || periode.sampai);
  const hitung = useMemo(
    () =>
      hitungKartuStatus(
        STATUS_PENGEMBALIAN,
        dasar,
        ringkasan,
        (s) => !saringanPeramban && (s === "diajukan" || !adaPeriode),
      ),
    [dasar, ringkasan, saringanPeramban, adaPeriode],
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <KartuFilter label="Semua" jumlah={hitung[""]} aktif={status === ""} onKlik={() => setStatus("")} />
        {STATUS_PENGEMBALIAN.map((s) => (
          <KartuFilter
            key={s.value}
            label={labelStatus(s.value)}
            jumlah={hitung[s.value]}
            aktif={status === s.value}
            onKlik={() => setStatus(s.value)}
          />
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
          <span className={kelasLabel}>Periode pengajuan</span>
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
            {STATUS_PENGEMBALIAN.map((s) => (
              <option key={s.value} value={s.value}>
                {labelStatus(s.value)}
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
            {kepsek ? "Pengajuan dari Guru BK" : "Daftar Pengembalian Siswa ke Orang Tua"}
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
                <th className="px-4 py-3 text-left">Jenis</th>
                <th className="px-4 py-3 text-left">Periode</th>
                <th className="px-4 py-3 text-left min-w-[180px]">Alasan</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-left">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {hasil === null ? (
                <tr>
                  <td colSpan={6}>
                    <PageLoading label="Memuat data pengembalian..." />
                  </td>
                </tr>
              ) : pg.items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-14 text-center text-gray-400">
                    {hasil.length ? "Tidak ada pengajuan yang cocok dengan filter" : "Belum ada pengajuan pengembalian"}
                  </td>
                </tr>
              ) : (
                pg.items.map((p) => {
                  const bolehCetak = ["disetujui", "selesai"].includes(p.status);
                  return (
                    <tr key={p.id} className="hover:bg-gray-50/70">
                      <td className="px-4 py-3">
                        <SelSiswaOrtu nama={p.nama_siswa} kelas={p.nama_kelas} namaOrtu={p.nama_orang_tua} hubungan={p.hubungan_orang_tua} />
                      </td>
                      <td className="px-4 py-3 text-gray-700">{labelJenis(p.jenis)}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-semibold text-gray-900">{periodePendek(p)}</div>
                        <div className="text-[11px] text-gray-400">Diajukan {tanggalPendek(p.tanggal_pengajuan)}</div>
                      </td>
                      <td className="px-4 py-3 text-gray-700">
                        <span className="line-clamp-1" title={p.alasan}>
                          {p.alasan}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <LencanaStatus warna={WARNA_STATUS_PENGEMBALIAN[p.status]}>{labelDari(STATUS_PENGEMBALIAN, p.status)}</LencanaStatus>
                      </td>
                      <td className="px-4 py-3">
                        {kepsek && p.status === "diajukan" ? (
                          <button type="button" onClick={() => onTinjau(p.id)} className={`${kelasTombolUtama} py-2`}>
                            Tinjau
                          </button>
                        ) : (
                          <div className="flex gap-1.5">
                            <button type="button" className={kelasTombolIkon} onClick={() => onLihat(p.id)} title="Lihat detail" aria-label="Lihat detail">
                              <Eye className="w-4 h-4" />
                            </button>
                            {modeBk && bolehCetak && (
                              <button type="button" className={kelasTombolIkon} onClick={() => onCetak(p.id)} title="Cetak surat" aria-label="Cetak surat">
                                <Printer className="w-4 h-4" />
                              </button>
                            )}
                            <button type="button" className={kelasTombolIkon} onClick={() => (onRiwayat || onLihat)(p.id)} title="Riwayat aktivitas" aria-label="Riwayat aktivitas">
                              <History className="w-4 h-4" />
                            </button>
                            {modeBk && p.status === "diajukan" && (
                              <button type="button" className={kelasTombolIkon} onClick={() => onUbah(p.id)} title="Ubah" aria-label="Ubah">
                                <Pencil className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="px-5 py-4 border-t border-gray-100">
          <Paginasi pagination={pg} />
        </div>
      </div>
    </div>
  );
}
