import { useEffect } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import toast from "react-hot-toast";
import { hasRole } from "../../sesi";

/**
 * Penjaga rute per role (Sprint 5). Dipakai sebagai rute pembungkus tanpa
 * path di App.jsx:
 *
 *   <Route element={<RuteBerperan peran={["bk"]} />}>
 *     <Route path="/bk/pemanggilan" element={<PemanggilanPage />} />
 *   </Route>
 *
 * Bila akun tidak punya salah satu role di `peran`, pengguna dialihkan ke
 * dashboard dengan pesan singkat. Aturan role harus sama dengan sidebar.
 * Ini hanya lapisan tampilan; hak akses sebenarnya tetap dijaga back end (403).
 */
export default function RuteBerperan({ peran }) {
  const boleh = peran.some((p) => hasRole(p));
  if (boleh) return <Outlet />;
  return <AlihkanKeDashboard />;
}

function AlihkanKeDashboard() {
  const { pathname } = useLocation();

  useEffect(() => {
    // id tetap supaya pesan tidak muncul dua kali (StrictMode, klik berulang)
    toast.error("Halaman ini tidak tersedia untuk peran Anda", { id: "akses-rute-ditolak" });
  }, [pathname]);

  return <Navigate to="/" replace />;
}
