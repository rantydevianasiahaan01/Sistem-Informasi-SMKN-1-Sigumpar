import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { History, Lock, Phone, Printer, Save } from "lucide-react";
import { bkApi, pesanError } from "../../../api/bkApi";
import PageLoading from "../../../components/common/PageLoading";
import PilihSiswa from "../PilihSiswa";
import ModalSurat from "../ModalSurat";
import { DaftarFileBaru, DaftarLampiranTersimpan, JudulBagian, KepalaHalaman, KotakUnggah } from "../Komponen";
import { kelasKartu, kelasLabel, kelasMasukan, kelasTombolGaris, kelasTombolUtama } from "../gaya";
import { ALUR_STATUS_PANGGILAN, hariIni, HUBUNGAN, KATEGORI_BK, labelDari, STATUS_PANGGILAN, teksAtauNull } from "../konstanta";

const FORM_KOSONG = {
  nomor_surat: "",
  tanggal_surat: hariIni(),
  tanggal_panggilan: "",
  jam: "09:00",
  tempat: "Ruang BK",
  kategori: "",
  alasan: "",
  status: "dijadwalkan",
  hasil_pertemuan: "",
  kesepakatan: "",
  tindak_lanjut: "",
};
const ORTU_KOSONG = { nama: "", hubungan: "", no_hp: "" };

// Kolom catatan yang dibandingkan saat mengubah
const KOLOM_UBAH = [
  "nomor_surat", "tanggal_surat", "tanggal_panggilan", "jam", "tempat", "kategori", "alasan",
  "status", "hasil_pertemuan", "kesepakatan", "tindak_lanjut",
];

const dariDetail = (d) => ({
  nomor_surat: d.nomor_surat || "",
  tanggal_surat: d.tanggal_surat || "",
  tanggal_panggilan: d.tanggal_panggilan || "",
  jam: d.jam || "",
  tempat: d.tempat || "",
  kategori: d.kategori || "",
  alasan: d.alasan || "",
  status: d.status,
  hasil_pertemuan: d.hasil_pertemuan || "",
  kesepakatan: d.kesepakatan || "",
  tindak_lanjut: d.tindak_lanjut || "",
});

/**
 * Form Pemanggilan Orang Tua (Figma "fitur BK - pemanggilan orang tua",
 * Frame 2–4). Tanpa ?id= untuk membuat baru; dengan ?id= untuk mengubah
 * status dan hasil pertemuan. Status mengikuti alur API; "selesai" mengunci
 * catatan. Tidak ada hapus (K-12).
 */
export default function PemanggilanPage() {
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
  const [suratId, setSuratId] = useState(null);
  const [versi, setVersi] = useState(0);

  const muatDetail = useCallback(async (id) => {
    const [res, lamp] = await Promise.all([
      bkApi.detailPemanggilan(id),
      bkApi.daftarLampiran({ pemanggilan_id: id }),
    ]);
    const d = res.data.data;
    setDetail(d);
    setSiswa({ siswa_id: d.siswa_id, nama_lengkap: d.nama_siswa, nama_kelas: d.nama_kelas, nisn: d.nisn });
    setForm(dariDetail(d));
    setOrtu({ nama: d.nama_orang_tua || "", hubungan: d.hubungan_orang_tua || "", no_hp: "" });
    setLampiran(lamp.data.data || []);
    setFileBaru([]);
  }, []);

  useEffect(() => {
    let aktif = true;
    bkApi
      .daftarPemanggilan({ batas: 1 })
      .then((res) => aktif && setJumlahRiwayat(res.data?.paging?.total ?? null))
      .catch(() => {});
    if (idUbah) {
      muatDetail(idUbah)
        .catch((err) => {
          if (!aktif) return;
          toast.error(pesanError(err, "Gagal memuat pemanggilan"));
          navigate("/bk/pemanggilan", { replace: true });
        })
        .finally(() => aktif && setMemuat(false));
    }
    return () => {
      aktif = false;
    };
  }, [idUbah, muatDetail, navigate, versi]);

  const ubah = (kunci) => (e) => setForm((f) => ({ ...f, [kunci]: e.target.value }));
  const ubahOrtu = (kunci) => (e) => setOrtu((o) => ({ ...o, [kunci]: e.target.value }));

  // Isi orang tua dari profil siswa (data tersimpan sebelumnya)
  const terimaProfil = (profil) => {
    const daftar = profil?.orang_tua || [];
    if (detail) {
      const cocok = daftar.find((o) => o.id === detail.orang_tua_id);
      if (cocok) setOrtu({ nama: cocok.nama, hubungan: cocok.hubungan, no_hp: cocok.no_hp || "" });
      return;
    }
    const pertama = daftar[0];
    setOrtu(pertama ? { nama: pertama.nama, hubungan: pertama.hubungan, no_hp: pertama.no_hp || "" } : ORTU_KOSONG);
  };

  const terkunci = detail?.status === "selesai";
  const pilihanStatus = detail
    ? STATUS_PANGGILAN.filter((s) => s.value === detail.status || ALUR_STATUS_PANGGILAN[detail.status].includes(s.value))
    : STATUS_PANGGILAN.filter((s) => s.value === "dijadwalkan");

  const reset = () => {
    if (detail) {
      setVersi((v) => v + 1);
      return;
    }
    setForm({ ...FORM_KOSONG, tanggal_surat: hariIni() });
    setOrtu(ORTU_KOSONG);
    setFileBaru([]);
  };

  /** Simpan; mengembalikan id pemanggilan, atau null bila gagal. */
  const simpan = async ({ diam = false } = {}) => {
    if (!siswa) return toast.error("Pilih kelas dan siswa terlebih dahulu"), null;
    if (!form.tanggal_panggilan) return toast.error("Tanggal panggilan wajib diisi"), null;
    if (!form.kategori) return toast.error("Kategori masalah wajib dipilih"), null;
    if (!form.alasan.trim()) return toast.error("Alasan pemanggilan wajib diisi"), null;
    if (ortu.nama.trim() && !ortu.hubungan) return toast.error("Pilih hubungan orang tua dengan siswa"), null;
    if (form.status === "selesai" && !form.hasil_pertemuan.trim()) {
      return toast.error("Isi hasil pertemuan sebelum menandai selesai"), null;
    }

    setMenyimpan(true);
    try {
      let orangTuaId = null;
      if (ortu.nama.trim()) {
        const r = await bkApi.simpanOrangTua(siswa.siswa_id, {
          nama: ortu.nama.trim(),
          hubungan: ortu.hubungan,
          no_hp: teksAtauNull(ortu.no_hp),
        });
        orangTuaId = r.data.data.id;
      }

      let id = detail?.id;
      if (!detail) {
        const res = await bkApi.buatPemanggilan({
          siswa_id: siswa.siswa_id,
          orang_tua_id: orangTuaId,
          nomor_surat: teksAtauNull(form.nomor_surat),
          tanggal_surat: form.tanggal_surat || null,
          tanggal_panggilan: form.tanggal_panggilan,
          jam: form.jam || null,
          tempat: teksAtauNull(form.tempat),
          kategori: form.kategori,
          alasan: form.alasan.trim(),
        });
        id = res.data.data.id;
      } else {
        const lama = dariDetail(detail);
        const kirim = {};
        KOLOM_UBAH.forEach((k) => {
          if ((form[k] || "") !== (lama[k] || "")) kirim[k] = k === "status" ? form[k] : teksAtauNull(form[k]);
        });
        if ((orangTuaId || null) !== (detail.orang_tua_id || null)) kirim.orang_tua_id = orangTuaId;
        if (Object.keys(kirim).length) await bkApi.ubahPemanggilan(id, kirim);
        else if (!fileBaru.length) {
          if (!diam) toast("Tidak ada perubahan");
          return id;
        }
      }

      let gagalUnggah = 0;
      for (const f of fileBaru) {
        try {
          await bkApi.unggahLampiran({ pemanggilan_id: id }, f);
        } catch (err) {
          gagalUnggah += 1;
          toast.error(pesanError(err, `Gagal mengunggah ${f.name}`));
        }
      }

      toast.success(detail ? "Perubahan pemanggilan disimpan" : "Pemanggilan orang tua disimpan");
      if (gagalUnggah) toast.error(`${gagalUnggah} lampiran gagal diunggah. Coba unggah lagi lewat Ubah.`);
      if (!detail) navigate(`/bk/pemanggilan?id=${id}`, { replace: true });
      else setVersi((v) => v + 1);
      return id;
    } catch (err) {
      toast.error(pesanError(err, "Gagal menyimpan pemanggilan"));
      return null;
    } finally {
      setMenyimpan(false);
    }
  };

  const cetakSurat = async () => {
    const id = await simpan({ diam: true });
    if (id) setSuratId(id);
  };

  if (memuat) {
    return (
      <div className={kelasKartu}>
        <PageLoading label="Memuat pemanggilan..." />
      </div>
    );
  }

  const nonaktif = terkunci || menyimpan;

  return (
    <div className="w-full space-y-5">
      <KepalaHalaman
        ikon={Phone}
        judul={detail ? "Ubah Pemanggilan Orang Tua" : "Pemanggilan Orang Tua"}
        subjudul="Catat surat panggilan, jadwal pertemuan, kehadiran, dan hasil pertemuan dengan orang tua/wali."
        kanan={
          <button type="button" onClick={() => navigate("/bk/pemanggilan/riwayat")} className={kelasTombolGaris}>
            <History className="w-4 h-4" /> Riwayat Pemanggilan{jumlahRiwayat !== null ? ` (${jumlahRiwayat})` : ""}
          </button>
        }
      />

      {terkunci && (
        <p className="flex items-center gap-2 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
          <Lock className="w-4 h-4" /> Pemanggilan ini sudah selesai dan terkunci. Data hanya dapat dilihat dan suratnya dicetak.
        </p>
      )}

      <div className={`${kelasKartu} px-5 md:px-6 py-6 space-y-7`}>
        <section>
          <JudulBagian nomor={1} judul="Data Siswa" keterangan="Pilih kelas lalu siswa yang bersangkutan" />
          <PilihSiswa
            key={detail ? `tetap-${detail.id}-${versi}` : "baru"}
            siswaTetap={detail ? siswa : null}
            abaikanCatatanId={detail?.id}
            onUbah={setSiswa}
            onProfil={terimaProfil}
          />
        </section>

        <hr className="border-gray-100" />

        <section>
          <JudulBagian nomor={2} judul="Surat & Jadwal Panggilan" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="block">
              <span className={kelasLabel}>Nomor Surat</span>
              <input className={kelasMasukan} value={form.nomor_surat} onChange={ubah("nomor_surat")} disabled={nonaktif} maxLength={60} placeholder="Contoh: 421.5/BK/014/XI/2026" />
            </label>
            <label className="block">
              <span className={kelasLabel}>Tanggal Surat</span>
              <input type="date" className={kelasMasukan} value={form.tanggal_surat} onChange={ubah("tanggal_surat")} disabled={nonaktif} />
            </label>
            <label className="block">
              <span className={kelasLabel}>
                Tanggal Panggilan <span className="text-red-500">*</span>
              </span>
              <input type="date" className={kelasMasukan} value={form.tanggal_panggilan} onChange={ubah("tanggal_panggilan")} disabled={nonaktif} />
            </label>
            <label className="block">
              <span className={kelasLabel}>Jam</span>
              <input type="time" className={kelasMasukan} value={form.jam} onChange={ubah("jam")} disabled={nonaktif} />
            </label>
            <label className="block">
              <span className={kelasLabel}>Tempat</span>
              <input className={kelasMasukan} value={form.tempat} onChange={ubah("tempat")} disabled={nonaktif} maxLength={100} />
            </label>
            <label className="block">
              <span className={kelasLabel}>
                Kategori Masalah <span className="text-red-500">*</span>
              </span>
              <select className={kelasMasukan} value={form.kategori} onChange={ubah("kategori")} disabled={nonaktif}>
                <option value="">-- Pilih kategori --</option>
                {KATEGORI_BK.map((k) => (
                  <option key={k.value} value={k.value}>
                    {k.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="block mt-4">
            <span className={kelasLabel}>
              Alasan Pemanggilan <span className="text-red-500">*</span>
            </span>
            <textarea rows={3} className={`${kelasMasukan} resize-none`} value={form.alasan} onChange={ubah("alasan")} disabled={nonaktif} />
          </label>
          {form.status === "dijadwal_ulang" && detail && (
            <p className="mt-2 text-xs text-blue-800 bg-blue-50 rounded-lg px-3 py-2">
              Untuk menjadwalkan ulang, ganti Tanggal Panggilan dengan tanggal yang baru.
            </p>
          )}
        </section>

        <hr className="border-gray-100" />

        <section>
          <JudulBagian nomor={3} judul="Orang Tua / Wali" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="block">
              <span className={kelasLabel}>Nama Orang Tua/Wali</span>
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
              <span className={kelasLabel}>No. HP Orang Tua</span>
              <input className={kelasMasukan} value={ortu.no_hp} onChange={ubahOrtu("no_hp")} disabled={nonaktif} maxLength={20} placeholder="08xx-xxxx-xxxx" />
            </label>
          </div>
        </section>

        <hr className="border-gray-100" />

        <section>
          <JudulBagian nomor={4} judul="Status & Hasil Pertemuan" keterangan="Diisi setelah pertemuan berlangsung" />
          <label className="block md:w-1/3">
            <span className={kelasLabel}>Status</span>
            <select className={kelasMasukan} value={form.status} onChange={ubah("status")} disabled={nonaktif || !detail}>
              {pilihanStatus.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.value === "dijadwal_ulang" ? "Dijadwalkan Ulang" : labelDari(STATUS_PANGGILAN, s.value)}
                </option>
              ))}
            </select>
          </label>
          {!detail && (
            <p className="mt-2 text-xs text-gray-500">
              Status awal selalu Dijadwalkan. Status dan hasil pertemuan diisi lewat Ubah setelah pemanggilan disimpan.
            </p>
          )}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
            {[
              ["hasil_pertemuan", "Hasil Pertemuan", "Tuliskan ringkasan hasil pertemuan..."],
              ["kesepakatan", "Kesepakatan dengan Orang Tua", "Tuliskan kesepakatan..."],
              ["tindak_lanjut", "Tindak Lanjut", "Rencana tindak lanjut..."],
            ].map(([k, label, ph]) => (
              <label key={k} className="block">
                <span className={kelasLabel}>
                  {label} {k === "hasil_pertemuan" && form.status === "selesai" && <span className="text-red-500">*</span>}
                </span>
                <textarea rows={3} className={`${kelasMasukan} resize-none`} value={form[k]} onChange={ubah(k)} disabled={nonaktif || !detail} placeholder={ph} />
              </label>
            ))}
          </div>
        </section>

        <hr className="border-gray-100" />

        <section>
          <JudulBagian nomor={5} judul="Lampiran" />
          <div className="space-y-3">
            <DaftarLampiranTersimpan lampiran={lampiran} />
            {!terkunci && <KotakUnggah nonaktif={menyimpan} onPilih={(f) => setFileBaru((l) => [...l, ...f])} />}
            <DaftarFileBaru files={fileBaru} onHapus={(i) => setFileBaru((l) => l.filter((_, j) => j !== i))} />
          </div>
        </section>

        <div className="flex flex-wrap justify-end gap-3 pt-2 border-t border-gray-100">
          {!terkunci && (
            <button type="button" onClick={reset} disabled={menyimpan} className={`${kelasTombolGaris} mt-4`}>
              Reset
            </button>
          )}
          <button
            type="button"
            onClick={terkunci ? () => setSuratId(detail.id) : cetakSurat}
            disabled={menyimpan}
            className={`${kelasTombolGaris} mt-4`}
          >
            <Printer className="w-4 h-4" /> Cetak Surat Panggilan
          </button>
          {!terkunci && (
            <button type="button" onClick={() => simpan()} disabled={menyimpan} className={`${kelasTombolUtama} mt-4`}>
              <Save className="w-4 h-4" /> {menyimpan ? "Menyimpan..." : detail ? "Simpan Perubahan" : "Simpan Pemanggilan"}
            </button>
          )}
        </div>
      </div>

      {suratId && <ModalSurat terbuka onTutup={() => setSuratId(null)} induk={{ pemanggilan_id: suratId }} />}
    </div>
  );
}
