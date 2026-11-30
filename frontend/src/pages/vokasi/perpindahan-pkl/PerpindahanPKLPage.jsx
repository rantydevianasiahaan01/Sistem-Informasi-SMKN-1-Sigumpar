import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { ArrowRight, History, RefreshCw } from "lucide-react";
import { vocationalApi } from "../../../api/vocationalApi";
import useTahunAjaran from "../../../hooks/useTahunAjaran";
import usePagination from "../../../hooks/usePagination";
import TablePagination from "../../../components/common/TablePagination";
import PageActionsMenu from "../../../components/common/PageActionsMenu";
import PageLoading from "../../../components/common/PageLoading";
import { exportRowsToExcel } from "../../../utils/exportExcel";
import CatatPerpindahan from "./CatatPerpindahan";
import RiwayatLokasiSiswa from "./RiwayatLokasiSiswa";
import { ambilPerpindahan, labelPenyetuju, pesanError, tanggalPendek } from "./pkl";

/**
 * Halaman Perpindahan & Riwayat Lokasi PKL (Sprint 4, PB-06; Figma "Menu
 * PKL" 02–08). Tab Catat Perpindahan dan Riwayat Lokasi Siswa.
 *
 * Query: ?lokasi=<id> membuka form dengan siswa dari lokasi itu (tombol
 * "Pindah" di Lokasi PKL); ?tab=riwayat&siswa=<siswa_id> membuka riwayat
 * siswa (tombol "Riwayat").
 */
export default function PerpindahanPKLPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { daftarTahunAjaran, tahunAjaranId } = useTahunAjaran();

  const [tab, setTab] = useState(params.get("tab") === "riwayat" ? "riwayat" : "catat");
  const [kelasList, setKelasList] = useState([]);
  const [lokasiList, setLokasiList] = useState(null);
  const [perpindahan, setPerpindahan] = useState({ tersedia: false, data: [] });
  const [versi, setVersi] = useState(0);
  const [siswaRiwayat, setSiswaRiwayat] = useState(null);

  useEffect(() => {
    let aktif = true;
    vocationalApi
      .getKelasVokasi()
      .then((res) => aktif && setKelasList(Array.isArray(res.data?.data) ? res.data.data : []))
      .catch(() => aktif && toast.error("Gagal memuat kelas"));
    return () => {
      aktif = false;
    };
  }, []);

  const muat = useCallback(async (ta) => {
    const [lok, pin] = await Promise.all([
      vocationalApi.getAllLokasiPKL(ta ? { tahun_ajaran_id: ta } : {}),
      ambilPerpindahan(),
    ]);
    return { lokasi: Array.isArray(lok.data?.data) ? lok.data.data : [], pin };
  }, []);

  useEffect(() => {
    if (!tahunAjaranId) return undefined;
    let aktif = true;
    muat(tahunAjaranId)
      .then(({ lokasi, pin }) => {
        if (!aktif) return;
        setLokasiList(lokasi);
        setPerpindahan(pin);
        // Dibuka dari tombol Riwayat di halaman Lokasi PKL
        const siswaId = params.get("siswa");
        if (siswaId && params.get("tab") === "riwayat") {
          const l = lokasi.find((x) => String(x.siswa_id) === String(siswaId));
          if (l) setSiswaRiwayat({ siswa_id: l.siswa_id, nama_siswa: l.nama_siswa, nisn: l.nisn, kelas_id: l.kelas_id, nama_kelas: l.nama_kelas });
        }
      })
      .catch((err) => {
        if (!aktif) return;
        toast.error(pesanError(err, "Gagal memuat data PKL"));
        setLokasiList([]);
      });
    return () => {
      aktif = false;
    };
    // params hanya dibaca saat memuat
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tahunAjaranId, versi, muat]);

  const terbaru = [...perpindahan.data].sort((a, b) =>
    String(b.tanggal_pindah || "").localeCompare(String(a.tanggal_pindah || "")),
  );
  const pg = usePagination(terbaru, 5);

  const namaSiswa = (p) => lokasiList?.find((l) => String(l.siswa_id) === String(p.siswa_id));

  const lihatRiwayat = (p) => {
    const l = namaSiswa(p);
    setSiswaRiwayat({
      siswa_id: p.siswa_id,
      nama_siswa: l?.nama_siswa || p.nama_siswa || "",
      nisn: l?.nisn || p.nisn,
      kelas_id: l?.kelas_id,
      nama_kelas: l?.nama_kelas,
    });
    setTab("riwayat");
  };

  const ekspor = () =>
    exportRowsToExcel(
      terbaru.map((p, i) => ({
        No: i + 1,
        Siswa: namaSiswa(p)?.nama_siswa || p.siswa_id,
        NISN: namaSiswa(p)?.nisn || "",
        "Lokasi Asal": p.nama_perusahaan_asal,
        "Lokasi Tujuan": p.nama_perusahaan_tujuan,
        "Tanggal Pindah": p.tanggal_pindah,
        "Disetujui Oleh": labelPenyetuju(p.disetujui_oleh),
        Alasan: p.alasan,
      })),
      { sheetName: "Perpindahan PKL", fileName: "Perpindahan_Lokasi_PKL", pesanKosong: "Belum ada perpindahan untuk diekspor" },
    );

  const taAktif = daftarTahunAjaran.find((t) => String(t.id) === String(tahunAjaranId));

  return (
    <div className="w-full space-y-5">
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 px-5 md:px-6 py-5">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
          <div className="flex items-start gap-3">
            <div className="w-1 h-7 bg-[var(--smk-primary)] rounded-full mt-0.5" />
            <div>
              <h1 className="text-xl font-bold text-gray-900">Perpindahan &amp; Riwayat Lokasi PKL</h1>
              <p className="text-sm text-gray-500">
                Catat perpindahan lokasi PKL siswa dan telusuri riwayat penempatan secara kronologis.
              </p>
            </div>
          </div>
          <PageActionsMenu
            tambahLabel="Catat Perpindahan"
            onTambah={() => setTab("catat")}
            onExport={ekspor}
            exportDisabled={!terbaru.length}
            onImportUnavailable={() => toast("Perpindahan dicatat lewat form, tidak lewat impor Excel.")}
          />
        </div>
        <div className="flex gap-2">
          {[
            ["catat", "Catat Perpindahan Lokasi"],
            ["riwayat", "Riwayat Lokasi Siswa"],
          ].map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`px-5 py-2.5 rounded-xl text-sm font-semibold ${
                tab === k ? "bg-[var(--smk-primary)] text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {lokasiList === null ? (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200">
          <PageLoading label="Memuat data PKL..." />
        </div>
      ) : tab === "catat" ? (
        <>
          <CatatPerpindahan
            key={`catat-${versi}`}
            kelasList={kelasList}
            lokasiList={lokasiList}
            perpindahan={perpindahan.data}
            tersedia={perpindahan.tersedia}
            lokasiAwal={versi === 0 ? params.get("lokasi") : null}
            onTersimpan={() => setVersi((v) => v + 1)}
          />

          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="px-5 md:px-6 py-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-gray-900">Perpindahan Terbaru</h2>
                <p className="text-xs text-gray-500">
                  Catatan perpindahan yang tersimpan{taAktif ? ` pada Tahun Ajaran ${taAktif.label}${taAktif.is_active ? " (aktif)" : ""}` : ""}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setVersi((v) => v + 1)}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold text-gray-700 bg-white border border-gray-200 hover:bg-gray-50"
              >
                <RefreshCw className="w-4 h-4" /> Refresh
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 text-[11px] font-bold text-gray-600 uppercase tracking-wide">
                    <th className="px-5 py-3 text-left w-12">No</th>
                    <th className="px-5 py-3 text-left">Siswa</th>
                    <th className="px-5 py-3 text-left">Perpindahan (Asal → Tujuan)</th>
                    <th className="px-5 py-3 text-left">Tanggal Pindah</th>
                    <th className="px-5 py-3 text-left">Disetujui Oleh</th>
                    <th className="px-5 py-3 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {pg.items.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-sm text-gray-400">
                        {perpindahan.tersedia
                          ? "Belum ada perpindahan lokasi yang tercatat."
                          : "Belum ada perpindahan tercatat. Data perpindahan tampil di sini setelah API Sprint 5 tersedia."}
                      </td>
                    </tr>
                  ) : (
                    pg.items.map((p, i) => {
                      const s = namaSiswa(p);
                      return (
                        <tr key={p.id} className="hover:bg-gray-50/70">
                          <td className="px-5 py-3 text-gray-500">{pg.startIndex + i + 1}</td>
                          <td className="px-5 py-3">
                            <div className="font-semibold text-gray-900 uppercase">{s?.nama_siswa || p.siswa_id}</div>
                            <div className="text-xs text-gray-400">
                              {s?.nisn || "–"} · {s?.nama_kelas || "–"}
                            </div>
                          </td>
                          <td className="px-5 py-3">
                            <span className="inline-flex flex-wrap items-center gap-1.5">
                              {p.nama_perusahaan_asal} <ArrowRight className="w-3.5 h-3.5 text-amber-600" />
                              <b className="text-[var(--smk-primary)]">{p.nama_perusahaan_tujuan}</b>
                            </span>
                          </td>
                          <td className="px-5 py-3 whitespace-nowrap">{tanggalPendek(p.tanggal_pindah)}</td>
                          <td className="px-5 py-3">{labelPenyetuju(p.disetujui_oleh)}</td>
                          <td className="px-5 py-3 text-center">
                            <button
                              type="button"
                              onClick={() => lihatRiwayat(p)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[var(--smk-primary)] bg-blue-50 hover:bg-blue-100"
                            >
                              <History className="w-3.5 h-3.5" /> Lihat Riwayat
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            {pg.total > 0 && (
              <div className="px-5 py-3 border-t border-gray-100">
                <TablePagination pagination={pg} />
              </div>
            )}
          </div>
        </>
      ) : (
        <RiwayatLokasiSiswa
          key={siswaRiwayat ? `riwayat-${siswaRiwayat.siswa_id}` : "riwayat"}
          kelasList={kelasList}
          daftarTahunAjaran={daftarTahunAjaran}
          tahunAjaranId={tahunAjaranId}
          siswaAwal={siswaRiwayat}
          onInputLokasi={() => navigate("/vokasi/lokasi-pkl")}
        />
      )}
    </div>
  );
}
