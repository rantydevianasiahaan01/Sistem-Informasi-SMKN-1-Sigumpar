import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { ambilSemuaSiswa, bkApi, pesanError } from "../../api/bkApi";
import { inisial } from "./konstanta";
import { kelasLabel, kelasMasukan } from "./gaya";

/**
 * Bagian "Data Siswa" di form BK: pilih kelas lalu siswa (Figma). Setelah
 * siswa dipilih, profil BK-nya dimuat untuk kartu ringkas ("n catatan BK
 * sebelumnya") dan dikirim ke induk lewat onProfil (berisi orang_tua).
 *
 * Mode ubah (siswaTetap diisi): siswa tidak bisa diganti.
 */
export default function PilihSiswa({ onUbah, onProfil, siswaTetap = null, abaikanCatatanId = null }) {
  const [daftar, setDaftar] = useState([]);
  const [memuat, setMemuat] = useState(!siswaTetap);
  const [kelas, setKelas] = useState("");
  const [siswaId, setSiswaId] = useState("");
  const [profil, setProfil] = useState(null);

  useEffect(() => {
    if (siswaTetap) return undefined;
    let aktif = true;
    ambilSemuaSiswa()
      .then((d) => aktif && setDaftar(d))
      .catch((err) => aktif && toast.error(pesanError(err, "Gagal memuat daftar siswa")))
      .finally(() => aktif && setMemuat(false));
    return () => {
      aktif = false;
    };
  }, [siswaTetap]);

  // Profil siswa yang sudah tetap (mode ubah) dimuat sekali
  useEffect(() => {
    if (!siswaTetap?.siswa_id) return undefined;
    let aktif = true;
    bkApi
      .profilSiswa(siswaTetap.siswa_id)
      .then((res) => {
        if (!aktif) return;
        setProfil(res.data.data);
        onProfil?.(res.data.data);
      })
      .catch(() => {});
    return () => {
      aktif = false;
    };
    // Hanya saat siswa tetap berganti
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siswaTetap?.siswa_id]);

  const daftarKelas = useMemo(
    () => [...new Set(daftar.map((s) => s.nama_kelas).filter(Boolean))].sort(),
    [daftar],
  );
  const siswaKelas = daftar.filter((s) => s.nama_kelas === kelas);

  const pilihSiswa = async (id) => {
    setSiswaId(id);
    setProfil(null);
    const siswa = daftar.find((s) => String(s.siswa_id) === String(id)) || null;
    onUbah(siswa);
    onProfil?.(null);
    if (!siswa) return;
    try {
      const res = await bkApi.profilSiswa(siswa.siswa_id);
      setProfil(res.data.data);
      onProfil?.(res.data.data);
    } catch (err) {
      toast.error(pesanError(err, "Gagal memuat profil siswa"));
    }
  };

  const siswa = siswaTetap || daftar.find((s) => String(s.siswa_id) === String(siswaId));
  const jumlahCatatan = profil
    ? (profil.pemanggilan?.length || 0) + (profil.pendampingan?.length || 0) + (profil.pengembalian?.length || 0)
      - (abaikanCatatanId ? 1 : 0)
    : null;

  return (
    <div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <label className="block">
          <span className={kelasLabel}>
            Kelas <span className="text-red-500">*</span>
          </span>
          {siswaTetap ? (
            <input className={kelasMasukan} value={siswaTetap.nama_kelas || "–"} disabled readOnly />
          ) : (
            <select
              className={kelasMasukan}
              value={kelas}
              disabled={memuat}
              onChange={(e) => {
                setKelas(e.target.value);
                pilihSiswa("");
              }}
            >
              <option value="">{memuat ? "Memuat..." : "-- Pilih kelas --"}</option>
              {daftarKelas.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          )}
        </label>
        <label className="block">
          <span className={kelasLabel}>
            Siswa <span className="text-red-500">*</span>
          </span>
          {siswaTetap ? (
            <input className={kelasMasukan} value={siswaTetap.nama_lengkap} disabled readOnly />
          ) : (
            <select className={kelasMasukan} value={siswaId} disabled={!kelas} onChange={(e) => pilihSiswa(e.target.value)}>
              <option value="">-- Pilih siswa --</option>
              {siswaKelas.map((s) => (
                <option key={s.siswa_id} value={s.siswa_id}>
                  {s.nama_lengkap}
                </option>
              ))}
            </select>
          )}
        </label>
      </div>

      {siswa && (
        <div className="mt-4 inline-flex items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5">
          <span className="w-8 h-8 rounded-full bg-white border border-gray-200 text-gray-600 text-[11px] font-bold flex items-center justify-center">
            {inisial(siswa.nama_lengkap)}
          </span>
          <div>
            <div className="text-sm font-semibold text-gray-900">{siswa.nama_lengkap}</div>
            <div className="text-[11px] text-gray-500">
              {siswa.nama_kelas || "–"} · NISN {siswa.nisn || "–"}
            </div>
          </div>
          {jumlahCatatan !== null && (
            <span className="ml-2 text-[11px] px-2.5 py-1 rounded-full bg-gray-200/70 text-gray-700">
              {jumlahCatatan} catatan BK sebelumnya
            </span>
          )}
        </div>
      )}
    </div>
  );
}
