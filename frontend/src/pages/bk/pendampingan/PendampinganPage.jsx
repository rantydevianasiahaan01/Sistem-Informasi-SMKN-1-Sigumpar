import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { Heart, History, Lock, Save } from "lucide-react";
import { bkApi, pesanError } from "../../../api/bkApi";
import PageLoading from "../../../components/common/PageLoading";
import PilihSiswa from "../PilihSiswa";
import { DaftarFileBaru, DaftarLampiranTersimpan, JudulBagian, KepalaHalaman, KotakUnggah } from "../Komponen";
import { kelasKartu, kelasLabel, kelasMasukan, kelasTombolGaris, kelasTombolUtama } from "../gaya";
import { hariIni, HUBUNGAN, JENIS_PENDAMPINGAN, STATUS_PENDAMPINGAN, teksAtauNull } from "../konstanta";

const FORM_KOSONG = {
  jenis: "pendampingan",
  tanggal: hariIni(),
  sesi_ke: "",
  topik: "",
  permasalahan: "",
  uraian_kegiatan: "",
  hasil: "",
  rencana_tindak_lanjut: "",
  status: "masih_berjalan",
};
const ORTU_KOSONG = { nama: "", hubungan: "" };
const KOLOM_TEKS = ["topik", "permasalahan", "uraian_kegiatan", "hasil", "rencana_tindak_lanjut"];

const dariDetail = (d) => ({
  jenis: d.jenis,
  tanggal: d.tanggal || "",
  sesi_ke: d.sesi_ke ? String(d.sesi_ke) : "",
  topik: d.topik || "",
  permasalahan: d.permasalahan || "",
  uraian_kegiatan: d.uraian_kegiatan || "",
  hasil: d.hasil || "",
  rencana_tindak_lanjut: d.rencana_tindak_lanjut || "",
  status: d.status,
});

/**
 * Form Pendampingan & Pembinaan Orang Tua (Figma "fitur BK - Pendampingan &
 * Pembinaan Orang Tua", Frame 1–3). Tanpa ?id= untuk sesi baru, dengan ?id=
 * untuk mengubah. Sesi Ke- kosong = diisi otomatis oleh server. "Selesai"
 * wajib ada Hasil dan mengunci catatan. Tidak ada hapus (K-12).
 */
export default function PendampinganPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const idUbah = params.get("id");

  const [detail, setDetail] = useState(null);
  const [memuat, setMemuat] = useState(Boolean(idUbah));
  const [siswa, setSiswa] = useState(null);
  const [form, setForm] = useState(FORM_KOSONG);
  const [ortu, setOrtu] = useState(ORTU_KOSONG);
  const [fileBaru, setFileBaru] = useState([]);
  const [lampiran, setLampiran] = useState([]);
  const [menyimpan, setMenyimpan] = useState(false);
  const [jumlahRiwayat, setJumlahRiwayat] = useState(null);
  const [versi, setVersi] = useState(0);

  const muatDetail = useCallback(async (id) => {
    const [res, lamp] = await Promise.all([
      bkApi.detailPendampingan(id),
      bkApi.daftarLampiran({ pendampingan_id: id }),
    ]);
    const d = res.data.data;
    setDetail(d);
    setSiswa({ siswa_id: d.siswa_id, nama_lengkap: d.nama_siswa, nama_kelas: d.nama_kelas, nisn: d.nisn });
    setForm(dariDetail(d));
    setOrtu({ nama: d.nama_orang_tua || "", hubungan: d.hubungan_orang_tua || "" });
    setLampiran(lamp.data.data || []);
    setFileBaru([]);
  }, []);

  useEffect(() => {
    let aktif = true;
    bkApi
      .daftarPendampingan({ batas: 1 })
      .then((res) => aktif && setJumlahRiwayat(res.data?.paging?.total ?? null))
      .catch(() => {});
    if (idUbah) {
      muatDetail(idUbah)
        .catch((err) => {
          if (!aktif) return;
          toast.error(pesanError(err, "Gagal memuat catatan pendampingan"));
          navigate("/bk/pendampingan", { replace: true });
        })
        .finally(() => aktif && setMemuat(false));
    }
    return () => {
      aktif = false;
    };
  }, [idUbah, muatDetail, navigate, versi]);

  const ubah = (kunci) => (e) => setForm((f) => ({ ...f, [kunci]: e.target.value }));
  const ubahOrtu = (kunci) => (e) => setOrtu((o) => ({ ...o, [kunci]: e.target.value }));

  const terimaProfil = (profil) => {
    if (detail) return;
    const pertama = profil?.orang_tua?.[0];
    setOrtu(pertama ? { nama: pertama.nama, hubungan: pertama.hubungan } : ORTU_KOSONG);
  };

  const terkunci = detail?.status === "selesai";
  const nonaktif = terkunci || menyimpan;

  const reset = () => {
    if (detail) {
      setVersi((v) => v + 1);
      return;
    }
    setForm({ ...FORM_KOSONG, tanggal: hariIni() });
    setOrtu(ORTU_KOSONG);
    setFileBaru([]);
  };

  const simpan = async () => {
    if (!siswa) return void toast.error("Pilih kelas dan siswa terlebih dahulu");
    if (!form.tanggal) return void toast.error("Tanggal wajib diisi");
    if (!form.topik.trim()) return void toast.error("Topik wajib diisi");
    if (form.sesi_ke && (!Number.isInteger(Number(form.sesi_ke)) || Number(form.sesi_ke) < 1)) {
      return void toast.error("Sesi Ke- harus angka 1 atau lebih");
    }
    if (ortu.nama.trim() && !ortu.hubungan) return void toast.error("Pilih hubungan orang tua dengan siswa");
    if (form.status === "selesai" && !form.hasil.trim()) {
      return void toast.error("Isi Hasil sebelum menandai sesi selesai");
    }

    setMenyimpan(true);
    try {
      let orangTuaId = null;
      if (ortu.nama.trim()) {
        const r = await bkApi.simpanOrangTua(siswa.siswa_id, { nama: ortu.nama.trim(), hubungan: ortu.hubungan });
        orangTuaId = r.data.data.id;
      }

      let id = detail?.id;
      if (!detail) {
        const data = {
          siswa_id: siswa.siswa_id,
          orang_tua_id: orangTuaId,
          jenis: form.jenis,
          tanggal: form.tanggal,
          sesi_ke: form.sesi_ke ? Number(form.sesi_ke) : null,
        };
        KOLOM_TEKS.forEach((k) => {
          data[k] = teksAtauNull(form[k]);
        });
        const res = await bkApi.buatPendampingan(data);
        id = res.data.data.id;
        // Status awal dari API selalu "masih berjalan"
        if (form.status === "selesai") await bkApi.ubahPendampingan(id, { status: "selesai" });
      } else {
        const lama = dariDetail(detail);
        const kirim = {};
        ["jenis", "tanggal", "status"].forEach((k) => {
          if (form[k] !== lama[k]) kirim[k] = form[k];
        });
        if (form.sesi_ke !== lama.sesi_ke) kirim.sesi_ke = form.sesi_ke ? Number(form.sesi_ke) : null;
        KOLOM_TEKS.forEach((k) => {
          if ((form[k] || "") !== (lama[k] || "")) kirim[k] = teksAtauNull(form[k]);
        });
        if ((orangTuaId || null) !== (detail.orang_tua_id || null)) kirim.orang_tua_id = orangTuaId;
        if (Object.keys(kirim).length) await bkApi.ubahPendampingan(id, kirim);
        else if (!fileBaru.length) {
          toast("Tidak ada perubahan");
          return;
        }
      }

      let gagalUnggah = 0;
      for (const f of fileBaru) {
        try {
          await bkApi.unggahLampiran({ pendampingan_id: id }, f);
        } catch (err) {
          gagalUnggah += 1;
          toast.error(pesanError(err, `Gagal mengunggah ${f.name}`));
        }
      }

      toast.success(detail ? "Perubahan sesi disimpan" : "Sesi pendampingan disimpan");
      if (gagalUnggah) toast.error(`${gagalUnggah} lampiran gagal diunggah. Coba unggah lagi lewat Ubah.`);
      if (!detail) navigate(`/bk/pendampingan?id=${id}`, { replace: true });
      else setVersi((v) => v + 1);
    } catch (err) {
      toast.error(pesanError(err, "Gagal menyimpan sesi pendampingan"));
    } finally {
      setMenyimpan(false);
    }
  };

  if (memuat) {
    return (
      <div className={kelasKartu}>
        <PageLoading label="Memuat catatan pendampingan..." />
      </div>
    );
  }

  return (
    <div className="w-full space-y-5">
      <KepalaHalaman
        ikon={Heart}
        judul={detail ? "Ubah Sesi Pendampingan & Pembinaan" : "Pendampingan & Pembinaan Orang Tua"}
        subjudul="Catat sesi pendampingan dan pembinaan bersama orang tua/wali beserta hasil dan rencana tindak lanjutnya."
        kanan={
          <button type="button" onClick={() => navigate("/bk/pendampingan/riwayat")} className={kelasTombolGaris}>
            <History className="w-4 h-4" /> Riwayat Pendampingan{jumlahRiwayat !== null ? ` (${jumlahRiwayat})` : ""}
          </button>
        }
      />

      {terkunci && (
        <p className="flex items-center gap-2 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
          <Lock className="w-4 h-4" /> Sesi ini sudah selesai dan terkunci. Data hanya dapat dilihat.
        </p>
      )}

      <div className={`${kelasKartu} px-5 md:px-6 py-6 space-y-7`}>
        <section>
          <JudulBagian nomor={1} judul="Data Siswa" keterangan="Pilih kelas dan siswa yang bersangkutan" />
          <PilihSiswa
            key={detail ? `tetap-${detail.id}-${versi}` : "baru"}
            siswaTetap={detail ? siswa : null}
            abaikanCatatanId={detail?.id}
            onUbah={setSiswa}
            onProfil={terimaProfil}
          />
        </section>

        <section>
          <JudulBagian nomor={2} judul="Detail Kegiatan" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="block">
              <span className={kelasLabel}>
                Jenis Kegiatan <span className="text-red-500">*</span>
              </span>
              <select className={kelasMasukan} value={form.jenis} onChange={ubah("jenis")} disabled={nonaktif}>
                {JENIS_PENDAMPINGAN.map((j) => (
                  <option key={j.value} value={j.value}>
                    {j.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className={kelasLabel}>
                Tanggal <span className="text-red-500">*</span>
              </span>
              <input type="date" className={kelasMasukan} value={form.tanggal} onChange={ubah("tanggal")} disabled={nonaktif} />
            </label>
            <label className="block">
              <span className={kelasLabel}>Sesi Ke-</span>
              <input
                type="number"
                min="1"
                className={kelasMasukan}
                value={form.sesi_ke}
                onChange={ubah("sesi_ke")}
                disabled={nonaktif}
                placeholder="Kosongkan = otomatis"
              />
            </label>
          </div>
          <label className="block mt-4">
            <span className={kelasLabel}>
              Topik <span className="text-red-500">*</span>
            </span>
            <input className={kelasMasukan} value={form.topik} onChange={ubah("topik")} disabled={nonaktif} maxLength={200} />
          </label>
        </section>

        <section>
          <JudulBagian nomor={3} judul="Uraian Sesi" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              ["permasalahan", "Permasalahan"],
              ["uraian_kegiatan", "Uraian Kegiatan"],
              ["hasil", "Hasil"],
              ["rencana_tindak_lanjut", "Rencana Tindak Lanjut"],
            ].map(([k, label]) => (
              <label key={k} className="block">
                <span className={kelasLabel}>
                  {label} {k === "hasil" && form.status === "selesai" && <span className="text-red-500">*</span>}
                </span>
                <textarea rows={3} className={`${kelasMasukan} resize-none`} value={form[k]} onChange={ubah(k)} disabled={nonaktif} />
              </label>
            ))}
          </div>
        </section>

        <section>
          <JudulBagian nomor={4} judul="Orang Tua / Wali & Status" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="block">
              <span className={kelasLabel}>Nama Orang Tua/Wali Hadir</span>
              <input className={kelasMasukan} value={ortu.nama} onChange={ubahOrtu("nama")} disabled={nonaktif} maxLength={150} />
            </label>
            <label className="block">
              <span className={kelasLabel}>
                Hubungan dengan Siswa {ortu.nama.trim() && <span className="text-red-500">*</span>}
              </span>
              <select className={kelasMasukan} value={ortu.hubungan} onChange={ubahOrtu("hubungan")} disabled={nonaktif}>
                <option value="">-- Pilih --</option>
                {HUBUNGAN.map((h) => (
                  <option key={h.value} value={h.value}>
                    {h.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className={kelasLabel}>Status</span>
              <select className={kelasMasukan} value={form.status} onChange={ubah("status")} disabled={nonaktif}>
                {STATUS_PENDAMPINGAN.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.value === "masih_berjalan" ? "Masih berjalan" : s.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {form.status === "selesai" && !terkunci && (
            <p className="mt-2 text-xs text-amber-800 bg-amber-50 rounded-lg px-3 py-2">
              Sesi yang ditandai Selesai akan terkunci dan tidak dapat diubah lagi.
            </p>
          )}
        </section>

        <section>
          <JudulBagian nomor={5} judul="Lampiran" />
          <div className="space-y-3">
            <DaftarLampiranTersimpan lampiran={lampiran} />
            {!terkunci && <KotakUnggah nonaktif={menyimpan} onPilih={(f) => setFileBaru((l) => [...l, ...f])} />}
            <DaftarFileBaru files={fileBaru} onHapus={(i) => setFileBaru((l) => l.filter((_, j) => j !== i))} />
          </div>
        </section>

        {!terkunci && (
          <div className="flex flex-wrap justify-end gap-3 pt-4 border-t border-gray-100">
            <button type="button" onClick={reset} disabled={menyimpan} className={kelasTombolGaris}>
              Reset
            </button>
            <button type="button" onClick={simpan} disabled={menyimpan} className={kelasTombolUtama}>
              <Save className="w-4 h-4" /> {menyimpan ? "Menyimpan..." : detail ? "Simpan Perubahan" : "Simpan Sesi"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
