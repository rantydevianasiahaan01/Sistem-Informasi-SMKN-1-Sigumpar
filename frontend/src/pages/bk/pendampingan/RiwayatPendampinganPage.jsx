import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { ChevronDown, Eye, History, Pencil, Plus, Search } from "lucide-react";
import { bkApi, pesanError } from "../../../api/bkApi";
import { hasRole } from "../../../sesi";
import usePagination from "../../../hooks/usePagination";
import PageLoading from "../../../components/common/PageLoading";
import { DaftarLampiranTersimpan, KartuFilter, KepalaHalaman, LencanaStatus, ModalDasar, Paginasi, SelSiswaOrtu } from "../Komponen";
import { kelasKartu, kelasMasukan, kelasTombolGaris, kelasTombolIkon, kelasTombolUtama } from "../gaya";
import { hitungKartuStatus, JENIS_PENDAMPINGAN, labelDari, labelHubungan, STATUS_PENDAMPINGAN, tanggalPanjang, tanggalPendek } from "../konstanta";

const UKURAN_HALAMAN = 6;
const labelJenis = (v) => JENIS_PENDAMPINGAN.find((j) => j.value === v)?.pendek || v;

function Baris({ label, children }) {
  return (
    <div>
      <div className="text-xs text-gray-500">{label}</div>
      <div className="text-sm text-gray-900 whitespace-pre-line">{children || "–"}</div>
    </div>
  );
}

/** Modal detail satu sesi beserta lampirannya. */
function DetailPendampingan({ id, onTutup, onUbah, bolehUbah }) {
  const [isi, setIsi] = useState(null);
  useEffect(() => {
    let aktif = true;
    Promise.all([bkApi.detailPendampingan(id), bkApi.daftarLampiran({ pendampingan_id: id }).catch(() => ({ data: { data: [] } }))])
      .then(([d, l]) => aktif && setIsi({ d: d.data.data, lampiran: l.data.data || [] }))
      .catch((err) => {
        if (!aktif) return;
        toast.error(pesanError(err, "Gagal memuat detail sesi"));
        onTutup();
      });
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
      judul="Detail Sesi Pendampingan & Pembinaan"
      subjudul={d ? `${d.nama_siswa} · ${d.nama_kelas || "–"}` : ""}
      lebar="max-w-2xl"
      footer={
        d && (
          <>
            <button type="button" onClick={onTutup} className={kelasTombolGaris}>
              Tutup
            </button>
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
            <LencanaStatus>{labelDari(STATUS_PENDAMPINGAN, d.status)}</LencanaStatus>
            <span className="text-xs text-gray-500">Dicatat oleh {d.nama_pembuat || "–"}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Baris label="Jenis">{labelJenis(d.jenis)}</Baris>
            <Baris label="Tanggal">{tanggalPanjang(d.tanggal)}</Baris>
            <Baris label="Sesi">{d.sesi_ke ? `Ke-${d.sesi_ke}` : null}</Baris>
          </div>
          <Baris label="Topik">{d.topik}</Baris>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Baris label="Permasalahan">{d.permasalahan}</Baris>
            <Baris label="Uraian Kegiatan">{d.uraian_kegiatan}</Baris>
            <Baris label="Hasil">{d.hasil}</Baris>
            <Baris label="Rencana Tindak Lanjut">{d.rencana_tindak_lanjut}</Baris>
          </div>
          <Baris label="Orang Tua / Wali Hadir">
            {d.nama_orang_tua ? `${d.nama_orang_tua} (${labelHubungan(d.hubungan_orang_tua)})` : null}
          </Baris>
          <div>
            <div className="text-xs text-gray-500 mb-2">Lampiran</div>
            {isi.lampiran.length ? <DaftarLampiranTersimpan lampiran={isi.lampiran} /> : <p className="text-sm text-gray-400">Belum ada lampiran</p>}
          </div>
        </div>
      )}
    </ModalDasar>
  );
}

/**
 * Riwayat Pendampingan & Pembinaan Orang Tua (Figma Frame 4). Tombol hapus
 * di Figma tidak dibuat karena data BK tidak boleh dihapus (K-12).
 */
export default function RiwayatPendampinganPage() {
  const navigate = useNavigate();
  // K-13: hanya Guru BK yang membuat dan mengubah sesi. Waka dan Wali Kelas melihat saja.
  const bolehUbah = hasRole("bk");
  const [hasil, setHasil] = useState(null);
  // Jumlah per status dari server (tidak terbatas 200 baris yang dimuat)
  const [ringkasan, setRingkasan] = useState(null);
  const [status, setStatus] = useState("");
  const [cari, setCari] = useState("");
  const [terbaru, setTerbaru] = useState(true);
  const [detailId, setDetailId] = useState(null);

  useEffect(() => {
    let aktif = true;
    bkApi
      .daftarPendampingan({ batas: 200 })
      .then((res) => {
        if (!aktif) return;
        setHasil(res.data?.data || []);
        setRingkasan(res.data?.ringkasan || null);
      })
      .catch((err) => {
        if (!aktif) return;
        toast.error(pesanError(err, "Gagal memuat riwayat pendampingan"));
        setHasil([]);
        setRingkasan(null);
      });
    return () => {
      aktif = false;
    };
  }, []);

  const dasar = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return (hasil || []).filter(
      (p) => !q || [p.nama_siswa, p.topik, p.nama_orang_tua, p.nama_kelas].some((v) => String(v || "").toLowerCase().includes(q)),
    );
  }, [hasil, cari]);

  // Kartu status memakai ringkasan server; saat pencarian dipakai, angka dihitung
  // dari baris supaya cocok dengan tabel.
  const adaPencarian = Boolean(cari.trim());
  const hitung = useMemo(
    () => hitungKartuStatus(STATUS_PENDAMPINGAN, dasar, ringkasan, () => !adaPencarian),
    [dasar, ringkasan, adaPencarian],
  );

  const tampil = useMemo(() => {
    const list = status ? dasar.filter((p) => p.status === status) : [...dasar];
    list.sort((a, b) => {
      const x = `${a.tanggal} ${String(a.id).padStart(9, "0")}`;
      const y = `${b.tanggal} ${String(b.id).padStart(9, "0")}`;
      return terbaru ? y.localeCompare(x) : x.localeCompare(y);
    });
    return list;
  }, [dasar, status, terbaru]);
  const pg = usePagination(tampil, UKURAN_HALAMAN);

  const ubah = (id) => navigate(`/bk/pendampingan?id=${id}`);

  return (
    <div className="w-full space-y-5">
      <KepalaHalaman
        ikon={History}
        judul="Riwayat Pendampingan & Pembinaan Orang Tua"
        subjudul="Seluruh sesi pendampingan dan pembinaan bersama orang tua/wali."
        catatanRahasia={false}
        kanan={
          bolehUbah && (
            <button type="button" onClick={() => navigate("/bk/pendampingan")} className={kelasTombolUtama}>
              <Plus className="w-4 h-4" /> Buat Sesi Baru
            </button>
          )
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <KartuFilter label="Semua" jumlah={hitung[""]} aktif={status === ""} onKlik={() => setStatus("")} />
        {STATUS_PENDAMPINGAN.map((s) => (
          <KartuFilter key={s.value} label={s.label} jumlah={hitung[s.value]} aktif={status === s.value} onKlik={() => setStatus(s.value)} />
        ))}
      </div>

      <div className={`${kelasKartu} overflow-hidden`}>
        <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-bold text-gray-900 flex items-center gap-2">
            Daftar Pendampingan &amp; Pembinaan Orang Tua
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-600">{tampil.length} data</span>
          </h2>
          <div className="flex items-center gap-4">
            <span className="relative block w-64">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input type="search" className={`${kelasMasukan} pl-9 py-2`} value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari siswa atau topik" />
            </span>
            <button type="button" onClick={() => setTerbaru((t) => !t)} className="text-sm text-gray-500 inline-flex items-center gap-1">
              Urutkan: <span className="font-semibold text-[var(--smk-primary)]">{terbaru ? "Terbaru" : "Terlama"}</span>
              <ChevronDown className="w-4 h-4 text-[var(--smk-primary)]" />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 text-[11px] font-semibold text-gray-600 uppercase tracking-wide">
                <th className="px-4 py-3 text-left min-w-[200px]">Siswa &amp; Orang Tua</th>
                <th className="px-4 py-3 text-left">Tanggal</th>
                <th className="px-4 py-3 text-left">Jenis</th>
                <th className="px-4 py-3 text-left min-w-[200px]">Topik</th>
                <th className="px-4 py-3 text-left">Sesi</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-left">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {hasil === null ? (
                <tr>
                  <td colSpan={7}>
                    <PageLoading label="Memuat riwayat pendampingan..." />
                  </td>
                </tr>
              ) : pg.items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-14 text-center text-gray-400">
                    {hasil.length ? "Tidak ada sesi yang cocok" : "Belum ada sesi pendampingan"}
                  </td>
                </tr>
              ) : (
                pg.items.map((p) => (
                  <tr key={p.id} className="hover:bg-gray-50/70">
                    <td className="px-4 py-3">
                      <SelSiswaOrtu nama={p.nama_siswa} kelas={p.nama_kelas} namaOrtu={p.nama_orang_tua} hubungan={p.hubungan_orang_tua} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap font-semibold text-gray-900">{tanggalPendek(p.tanggal)}</td>
                    <td className="px-4 py-3 text-gray-700">{labelJenis(p.jenis)}</td>
                    <td className="px-4 py-3 text-gray-700">
                      <span className="line-clamp-1" title={p.topik}>
                        {p.topik}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-semibold text-gray-900">{p.sesi_ke ? `Ke-${p.sesi_ke}` : "–"}</td>
                    <td className="px-4 py-3">
                      <LencanaStatus>{labelDari(STATUS_PENDAMPINGAN, p.status)}</LencanaStatus>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1.5">
                        <button type="button" className={kelasTombolIkon} onClick={() => setDetailId(p.id)} title="Lihat detail" aria-label="Lihat detail">
                          <Eye className="w-4 h-4" />
                        </button>
                        <button type="button" className={kelasTombolIkon} onClick={() => setDetailId(p.id)} title="Riwayat dan lampiran" aria-label="Riwayat dan lampiran">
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

      {detailId && <DetailPendampingan id={detailId} bolehUbah={bolehUbah} onTutup={() => setDetailId(null)} onUbah={ubah} />}
    </div>
  );
}
