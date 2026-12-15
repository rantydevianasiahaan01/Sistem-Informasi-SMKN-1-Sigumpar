import db from "../utils/dbUtil.js";
import "../models/_index.js";

/**
 * Sinkronkan model Sequelize ke PostgreSQL.
 *
 * PENTING: `alter: true` TIDAK boleh dipakai di sini.
 *
 * `alter: true` menulis ulang tipe kolom menjadi milik model. Karena model
 * mendeklarasikan kolom enum sebagai `STRING`, Sequelize akan mengubah kolom
 * `status_hadir_enum` (tipe ENUM native) menjadi `varchar`, dan efeknya:
 *
 *   1. Validasi nilai enum hilang — PostgreSQL tak lagi menolak 'ngawur'.
 *   2. Kolom yang punya DEFAULT bertipe enum gagal dikonversi:
 *      "default for column X cannot be cast automatically to type enum_..."
 *   3. Skema resmi PDM v2 (65 tabel, 114 FK, 4 trigger, 5 view, 37 kolom enum)
 *      rusak sebagian dan tak pulih sendiri.
 *
 * Skema PDM v2 bersifat OTORITATIF dan dibangun dari skrip SQL di
 * `.delcom-models/v2/` lewat `jalankan_semua.ps1`. Model Sequelize hanya
 * untuk ORM dan seeding — bukan untuk menentukan bentuk skema.
 *
 * `alter: false` hanya membuat tabel yang belum ada, dan tidak mengubah
 * tabel yang sudah ada. Itu perilaku yang aman untuk DB yang sudah dibangun
 * dari skrip SQL.
 */
async function syncDB() {
  try {
    console.log("Sedang melakukan sinkronisasi data...");
    await db.sync({ alter: false });
    console.log("Berhasil melakukan sinkronisasi database.");
  } catch (error) {
    console.error("Gagal melakukan sinkronisasi database: ", error);
    process.exitCode = 1;
  } finally {
    await db.close();
  }
}

await syncDB();
