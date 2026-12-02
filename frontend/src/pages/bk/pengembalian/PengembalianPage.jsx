import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { AlertTriangle, History, Lock, Send, UserX } from "lucide-react";
import { bkApi, pesanError } from "../../../api/bkApi";
import PageLoading from "../../../components/common/PageLoading";
import PilihSiswa from "../PilihSiswa";
import { DaftarFileBaru, DaftarLampiranTersimpan, JudulBagian, KepalaHalaman, KotakUnggah } from "../Komponen";
import { kelasKartu, kelasLabel, kelasMasukan, kelasTombolGaris, kelasTombolUtama } from "../gaya";
import {
  hariIni,
  HUBUNGAN,
  JENIS_PENGEMBALIAN,
  JENIS_PENDAMPINGAN,
  labelDari,
  labelKategori,
  STATUS_PANGGILAN,
  STATUS_PENDAMPINGAN,
  teksAtauNull,
} from "../konstanta";

const FORM_KOSONG = {
  nomor_surat: "",
  tanggal_pengajuan: hariIni(),
  jenis: "sementara",
  tanggal_mulai: "",
  tanggal_sampai: "",
  alasan: "",
  dasar_pertimbangan: "",
};
const ORTU_KOSONG = { nama: "", hubungan: "" };
const KOLOM = Object.keys(FORM_KOSONG);

const dariDetail = (d) => Object.fromEntries(KOLOM.map((k) => [k, d[k] || ""]));

const tglPendek = (t) => (t ? t.split("-").reverse().join("/") : "");

/** Ringkasan riwayat BK siswa untuk isian awal "Dasar Pertimbangan" (Figma). */
const ringkasRiwayat = (profil) => {
  const baris = [
    ...(profil?.pemanggilan || []).map((p) => ({
      t: p.tanggal_panggilan,
      teks: `pemanggilan orang tua (${labelKategori(p.kategori)}) [${labelDari(STATUS_PANGGILAN, p.status)}]`,
    })),
    ...(profil?.pendampingan || []).map((p) => ({
      t: p.tanggal,
      teks: `${(JENIS_PENDAMPINGAN.find((j) => j.value === p.jenis)?.pendek || p.jenis).toLowerCase()} orang tua: ${p.topik} [${labelDari(STATUS_PENDAMPINGAN, p.status)}]`,
    })),
  ].sort((a, b) => String(a.t).localeCompare(String(b.t)));
  if (!baris.length) return "";
  return `Riwayat pembinaan BK:\n${baris.map((b) => `- ${tglPendek(b.t)}: ${b.teks}`).join("\n")}`;
};

/**
 * Form Pengembalian Siswa ke Orang Tua (Figma "fitur BK - Pengembalian",
 * Frame 1, 4, 5). Pengajuan dikirim ke kepala sekolah dengan status
 * "Diajukan" dan hanya bisa diubah selama belum diputuskan. Surat baru bisa
 * dicetak setelah disetujui.
 */
export default function PengembalianPage() {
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
      bkApi.detailPengembalian(id),
      bkApi.daftarLampiran({ pengembalian_id: id }),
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
      .daftarPengembalian({ batas: 1 })
      .then((res) => aktif && setJumlahRiwayat(res.data?.paging?.total ?? null))
      .catch(() => {});
    if (idUbah) {
      muatDetail(idUbah)
        .catch((err) => {
          if (!aktif) return;
          toast.error(pesanError(err, "Gagal memuat pengajuan"));
          navigate("/bk/pengembalian", { replace: true });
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
    setForm((f) => ({ ...f, dasar_pertimbangan: ringkasRiwayat(profil) }));
  };

  const terkunci = detail && detail.status !== "diajukan";
  const nonaktif = terkunci || menyimpan;
  const sementara = form.jenis === "sementara";

  const reset = () => {
    if (detail) {
      setVersi((v) => v + 1);
      return;
    }
    setForm({ ...FORM_KOSONG, tanggal_pengajuan: hariIni() });
    setOrtu(ORTU_KOSONG);
    setFileBaru([]);
  };

  const simpan = async () => {
    if (!siswa) return void toast.error("Pilih kelas dan siswa terlebih dahulu");
    if (!form.tanggal_pengajuan) return void toast.error("Tanggal pengajuan wajib diisi");
    if (!form.alasan.trim()) return void toast.error("Alasan pengembalian wajib diisi");
    if (sementara && (!form.tanggal_mulai || !form.tanggal_sampai)) {
      return void toast.error("Pengembalian sementara wajib diisi tanggal mulai dan sampai");
    }
    if (sementara && form.tanggal_sampai < form.tanggal_mulai) {
      return void toast.error("Tanggal sampai tidak boleh sebelum tanggal mulai");
    }
    if (ortu.nama.trim() && !ortu.hubungan) return void toast.error("Pilih hubungan orang tua dengan siswa");

    setMenyimpan(true);
    try {
      let orangTuaId = null;
      if (ortu.nama.trim()) {
        const r = await bkApi.simpanOrangTua(siswa.siswa_id, { nama: ortu.nama.trim(), hubungan: ortu.hubungan });
        orangTuaId = r.data.data.id;
      }

      const isi = {
        nomor_surat: teksAtauNull(form.nomor_surat),
        tanggal_pengajuan: form.tanggal_pengajuan,
        jenis: form.jenis,
        tanggal_mulai: form.tanggal_mulai || null,
        tanggal_sampai: sementara ? form.tanggal_sampai || null : null,
        alasan: form.alasan.trim(),
        dasar_pertimbangan: teksAtauNull(form.dasar_pertimbangan),
      };

      let id = detail?.id;
      if (!detail) {
        const res = await bkApi.ajukanPengembalian({ siswa_id: siswa.siswa_id, orang_tua_id: orangTuaId, ...isi });
        id = res.data.data.id;
      } else {
        const lama = dariDetail(detail);
        const kirim = {};
        Object.entries(isi).forEach(([k, v]) => {
          if ((v || "") !== (lama[k] || "")) kirim[k] = v;
        });
        if ((orangTuaId || null) !== (detail.orang_tua_id || null)) kirim.orang_tua_id = orangTuaId;
        if (Object.keys(kirim).length) await bkApi.ubahPengembalian(id, kirim);
        else if (!fileBaru.length) {
          toast("Tidak ada perubahan");
          return;
        }
      }

      let gagalUnggah = 0;
      for (const f of fileBaru) {
        try {
          await bkApi.unggahLampiran({ pengembalian_id: id }, f);
        } catch (err) {
          gagalUnggah += 1;
          toast.error(pesanError(err, `Gagal mengunggah ${f.name}`));
        }
      }

      toast.success(detail ? "Perubahan pengajuan disimpan" : "Pengajuan dikirim ke Kepala Sekolah");
      if (gagalUnggah) toast.error(`${gagalUnggah} lampiran gagal diunggah. Coba unggah lagi lewat Ubah.`);
      if (!detail) navigate("/bk/pengembalian/riwayat");
      else setVersi((v) => v + 1);
    } catch (err) {
      toast.error(pesanError(err, "Gagal menyimpan pengajuan"));
    } finally {
      setMenyimpan(false);
    }
  };

  if (memuat) {
    return (
      <div className={kelasKartu}>
        <PageLoading label="Memuat pengajuan..." />
      </div>
    );
  }

  return (
    <div className="w-full space-y-5">
      <KepalaHalaman
        ikon={UserX}
        judul={detail ? "Ubah Pengajuan Pengembalian Siswa" : "Pengembalian Siswa ke Orang Tua"}
        subjudul="Pengajuan pengembalian siswa kepada orang tua (sementara untuk pembinaan, atau permanen). Wajib disetujui kepala sekolah."
        kanan={
          <button type="button" onClick={() => navigate("/bk/pengembalian/riwayat")} className={kelasTombolGaris}>
            <History className="w-4 h-4" /> Riwayat Pengembalian{jumlahRiwayat !== null ? ` (${jumlahRiwayat})` : ""}
          </button>
        }
      />

      {terkunci && (
        <p className="flex items-center gap-2 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
          <Lock className="w-4 h-4" /> Pengajuan ini sudah {detail.status} dan tidak dapat diubah.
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

        <section>
          <JudulBagian nomor={2} judul="Pengajuan" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block">
              <span className={kelasLabel}>Nomor Surat</span>
              <input className={kelasMasukan} value={form.nomor_surat} onChange={ubah("nomor_surat")} disabled={nonaktif} maxLength={60} placeholder="Contoh: 421.5/BK/021/XI/2026" />
            </label>
            <label className="block">
              <span className={kelasLabel}>
                Tanggal Pengajuan <span className="text-red-500">*</span>
              </span>
              <input type="date" className={kelasMasukan} value={form.tanggal_pengajuan} onChange={ubah("tanggal_pengajuan")} disabled={nonaktif} />
            </label>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
            <label className="block">
              <span className={kelasLabel}>
                Jenis Pengembalian <span className="text-red-500">*</span>
              </span>
              <select className={kelasMasukan} value={form.jenis} onChange={ubah("jenis")} disabled={nonaktif}>
                {JENIS_PENGEMBALIAN.map((j) => (
                  <option key={j.value} value={j.value}>
                    {j.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className={kelasLabel}>Mulai {sementara && <span className="text-red-500">*</span>}</span>
              <input type="date" className={kelasMasukan} value={form.tanggal_mulai} onChange={ubah("tanggal_mulai")} disabled={nonaktif} />
            </label>
            <label className="block">
              <span className={kelasLabel}>Sampai {sementara && <span className="text-red-500">*</span>}</span>
              <input
                type="date"
                className={kelasMasukan}
                value={sementara ? form.tanggal_sampai : ""}
                onChange={ubah("tanggal_sampai")}
                disabled={nonaktif || !sementara}
                title={sementara ? "" : "Pengembalian permanen tidak memiliki tanggal akhir"}
              />
            </label>
          </div>
          <label className="block mt-4">
            <span className={kelasLabel}>
              Alasan Pengembalian <span className="text-red-500">*</span>
            </span>
            <textarea rows={3} className={`${kelasMasukan} resize-none`} value={form.alasan} onChange={ubah("alasan")} disabled={nonaktif} />
          </label>
          <label className="block mt-4">
            <span className={kelasLabel}>Dasar Pertimbangan (riwayat pembinaan sebelumnya)</span>
            <textarea rows={4} className={`${kelasMasukan} resize-y`} value={form.dasar_pertimbangan} onChange={ubah("dasar_pertimbangan")} disabled={nonaktif} />
          </label>
        </section>

        <section>
          <JudulBagian nomor={3} judul="Orang Tua / Wali Penerima" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block">
              <span className={kelasLabel}>Nama Orang Tua/Wali Penerima</span>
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
          </div>
        </section>

        <section>
          <JudulBagian nomor={4} judul="Lampiran" />
          <div className="space-y-3">
            <DaftarLampiranTersimpan lampiran={lampiran} />
            {!terkunci && <KotakUnggah nonaktif={menyimpan} onPilih={(f) => setFileBaru((l) => [...l, ...f])} />}
            <DaftarFileBaru files={fileBaru} onHapus={(i) => setFileBaru((l) => l.filter((_, j) => j !== i))} />
          </div>
          <p className="mt-4 flex items-start gap-2 text-xs text-gray-700 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            Pengajuan berstatus "Diajukan" sampai disetujui atau ditolak Kepala Sekolah di sistem. Surat pengembalian baru
            dapat dicetak setelah disetujui.
          </p>
        </section>

        {!terkunci && (
          <div className="flex flex-wrap justify-end gap-3 pt-4 border-t border-gray-100">
            <button type="button" onClick={reset} disabled={menyimpan} className={kelasTombolGaris}>
              Reset
            </button>
            <button type="button" onClick={simpan} disabled={menyimpan} className={kelasTombolUtama}>
              <Send className="w-4 h-4" /> {menyimpan ? "Menyimpan..." : detail ? "Simpan Perubahan" : "Ajukan ke Kepala Sekolah"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
