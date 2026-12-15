import db from "../utils/dbUtil.js";
import RoleModel from "../models/auth/RoleModel.js";
import TahunAjaranModel from "../models/academic/TahunAjaranModel.js";
import GuruModel from "../models/academic/GuruModel.js";
import KelasModel from "../models/academic/KelasModel.js";
import KelasTahunAjaranModel from "../models/academic/KelasTahunAjaranModel.js";
import SiswaModel from "../models/academic/SiswaModel.js";
import SiswaKelasTahunAjaranModel from "../models/academic/SiswaKelasTahunAjaranModel.js";
import MataPelajaranModel from "../models/academic/MataPelajaranModel.js";
import PengampuModel from "../models/academic/PengampuModel.js";
import PengumumanModel from "../models/academic/PengumumanModel.js";
import BobotNilaiModel from "../models/student/BobotNilaiModel.js";
import PengaturanUkkModel from "../models/vocational/PengaturanUkkModel.js";

const ROLES = [
  { nama: "kepala-sekolah", label: "Kepala Sekolah" },
  { nama: "waka-sekolah", label: "Wakil Kepala Sekolah" },
  { nama: "tata-usaha", label: "Tata Usaha" },
  { nama: "wali-kelas", label: "Wali Kelas" },
  { nama: "guru-mapel", label: "Guru Mata Pelajaran" },
  { nama: "pramuka", label: "Pembina Pramuka" },
  { nama: "vokasi", label: "Vokasi" },
  { nama: "bk", label: "Bimbingan Konseling" },
];

const GURU_DEMO = [
  { nip: "DEMO-0001", nama_lengkap: "Mangatas Simanjuntak", email: "kepsek@demo.local", jabatan: "Kepala Sekolah" },
  { nip: "DEMO-0002", nama_lengkap: "Rosmaida Sitorus", email: "waka@demo.local", jabatan: "Wakil Kepala Sekolah" },
  { nip: "DEMO-0003", nama_lengkap: "Hotman Pardede", email: "hotman@demo.local", jabatan: "Guru Informatika" },
  { nip: "DEMO-0004", nama_lengkap: "Lestari Hutapea", email: "bk@demo.local", jabatan: "Guru BK" },
  { nip: "DEMO-0005", nama_lengkap: "Benny Silaban", email: "pramuka@demo.local", jabatan: "Pembina Pramuka" },
  { nip: "DEMO-0006", nama_lengkap: "Juniar Manurung", email: "vokasi@demo.local", jabatan: "Koordinator Vokasi" },
];

const SISWA_DEMO = [
  { nisn: "DEMO000001", nama_lengkap: "Andreas Sinaga", jenis_kelamin: "L" },
  { nisn: "DEMO000002", nama_lengkap: "Debora Panjaitan", jenis_kelamin: "P" },
  { nisn: "DEMO000003", nama_lengkap: "Yohana Situmorang", jenis_kelamin: "P" },
];

async function setupDB() {
  try {
    await db.authenticate();
    console.log("Menjalankan db:setup (idempoten, tanpa duplikat)...");

    // 1. 8 Role
    const roleMap = new Map();
    for (const roleData of ROLES) {
      const [role] = await RoleModel.findOrCreate({
        where: { nama: roleData.nama },
        defaults: roleData,
      });
      roleMap.set(roleData.nama, role);
    }

    // 2. Tahun Ajaran aktif
    let tahunAjaran = await TahunAjaranModel.findOne({ where: { is_active: true } });
    if (!tahunAjaran) {
      [tahunAjaran] = await TahunAjaranModel.findOrCreate({
        where: { label: "2026/2027" },
        defaults: {
          label: "2026/2027",
          tanggal_mulai: "2026-07-13",
          tanggal_selesai: "2027-06-30",
          is_active: true,
        },
      });
    }

    // 3. Pengaturan UKK default (70/30)
    await PengaturanUkkModel.findOrCreate({
      where: { tahun_ajaran_id: tahunAjaran.id },
      defaults: {
        tahun_ajaran_id: tahunAjaran.id,
        bobot_praktik: 70,
        bobot_sikap: 30,
      },
    });

    // 4. Guru Demo
    const guruMap = new Map();
    for (const guruData of GURU_DEMO) {
      const [guru] = await GuruModel.findOrCreate({
        where: { nip: guruData.nip },
        defaults: guruData,
      });
      guruMap.set(guruData.nip, guru);
    }

    const hotman = guruMap.get("DEMO-0003");

    // 5. Kelas & Rombel
    const [kelas] = await KelasModel.findOrCreate({
      where: { nama_kelas: "X TKJ 1" },
      defaults: {
        nama_kelas: "X TKJ 1",
        tingkat: "X",
        jurusan: "Teknik Komputer dan Jaringan",
      },
    });

    const [rombel] = await KelasTahunAjaranModel.findOrCreate({
      where: { kelas_id: kelas.id, tahun_ajaran_id: tahunAjaran.id },
      defaults: {
        kelas_id: kelas.id,
        tahun_ajaran_id: tahunAjaran.id,
        wali_kelas_guru_id: hotman?.id ?? null,
      },
    });

    // 6. Siswa & Rombel Siswa
    for (const siswaData of SISWA_DEMO) {
      const [siswa] = await SiswaModel.findOrCreate({
        where: { nisn: siswaData.nisn },
        defaults: siswaData,
      });
      await SiswaKelasTahunAjaranModel.findOrCreate({
        where: { siswa_id: siswa.id, kelas_tahun_ajaran_id: rombel.id },
        defaults: {
          siswa_id: siswa.id,
          kelas_tahun_ajaran_id: rombel.id,
          status: "aktif",
        },
      });
    }

    // 7. Mata Pelajaran, Pengampu, Bobot Nilai
    const [mapel] = await MataPelajaranModel.findOrCreate({
      where: { kode: "DEMO-INF" },
      defaults: {
        kode: "DEMO-INF",
        nama_mapel: "Informatika",
        kkm: 75,
      },
    });

    if (hotman) {
      const [pengampu] = await PengampuModel.findOrCreate({
        where: { mapel_id: mapel.id, kelas_tahun_ajaran_id: rombel.id },
        defaults: {
          mapel_id: mapel.id,
          kelas_tahun_ajaran_id: rombel.id,
          guru_id: hotman.id,
        },
      });

      await BobotNilaiModel.findOrCreate({
        where: { pengampu_id: pengampu.id, semester: "ganjil" },
        defaults: {
          pengampu_id: pengampu.id,
          semester: "ganjil",
        },
      });
    }

    // 8. Pengumuman awal (akun demo di-seed melalui Laravel `php artisan db:seed`)
    await PengumumanModel.findOrCreate({
      where: { judul: "Selamat Datang di Sistem Informasi Akademik SMKN 1 Sigumpar" },
      defaults: {
        judul: "Selamat Datang di Sistem Informasi Akademik SMKN 1 Sigumpar",
        isi: "Sistem Informasi Akademik SMKN 1 Sigumpar kini berjalan menggunakan Laravel + Inertia + React + TypeScript.",
        tanggal_berakhir: null,
        dibuat_oleh: null,
      },
    });

    console.log("db:setup selesai tanpa duplikat.");
  } catch (error) {
    console.error("Gagal menjalankan db:setup:", error);
    process.exitCode = 1;
  } finally {
    await db.close();
  }
}

await setupDB();
