const pool = require("./db");
const sandi = require("../services/sandi");

/**
 * Penyiapan akun saat auth-service start.
 *
 * 1. Akun Tata Usaha awal (admin dari .env).
 *    Tanpa akun ini sistem tidak bisa dimasuki sama sekali: akun dibuat oleh
 *    Tata Usaha, tapi Tata Usaha sendiri butuh akun untuk masuk. Kredensialnya
 *    diambil dari .env dan akun langsung ditandai wajib ganti password saat
 *    login pertama.
 *
 *    Mengikuti aturan 1 akun = 1 role (K-30), akun ini hanya memegang role
 *    `tata-usaha`. Dengan begitu tidak ada satu akun pun yang bisa, misalnya,
 *    mengajukan sekaligus menyetujui pengembalian siswa (K-14). Kalau akun
 *    admin di database masih memegang role lain (dari versi seed sebelumnya),
 *    role itu dicabut setiap auth-service start dan dicatat di audit_log.
 *
 * 2. Akun demo, satu per role, HANYA bila SEED_DEMO=true.
 *    Untuk laptop developer dan tester saja. Jangan pernah mengisi
 *    SEED_DEMO=true di server sekolah. Password diambil dari SEED_DEMO_PASSWORD
 *    (minimal 8 karakter), tidak ditulis di kode.
 */
const ROLE_ADMIN = "tata-usaha";

const namaAdmin = () => (process.env.ADMIN_AWAL_USERNAME || "admin").trim();

// Username akun demo untuk setiap role. Role yang tidak ada di daftar ini
// memakai "<nama-role>.demo".
const USERNAME_DEMO = {
  "kepala-sekolah": "kepsek.demo",
  "waka-sekolah": "waka.demo",
  "tata-usaha": "tu.demo",
  "guru-mapel": "guru.demo",
  "wali-kelas": "walikelas.demo",
  bk: "bk.demo",
  pramuka: "pramuka.demo",
  vokasi: "vokasi.demo",
};

const idRoleAdmin = async (klien) => {
  const { rows } = await klien.query("SELECT id FROM roles WHERE nama = $1", [ROLE_ADMIN]);
  return rows[0]?.id || null;
};

const buatAkunAdmin = async () => {
  const username = namaAdmin();
  const password = process.env.ADMIN_AWAL_PASSWORD || "";
  const nama = process.env.ADMIN_AWAL_NAMA || "Administrator Tata Usaha";

  if (password.length < 8) {
    console.error(
      "Tabel users kosong dan ADMIN_AWAL_PASSWORD belum diisi (minimal 8 karakter). " +
        "Isi di .env lalu jalankan ulang auth-service, jika tidak sistem tidak bisa dimasuki.",
    );
    return;
  }

  const klien = await pool.connect();

  try {
    await klien.query("BEGIN");

    const roleId = await idRoleAdmin(klien);
    if (!roleId) {
      throw new Error(`Role "${ROLE_ADMIN}" tidak ada di tabel roles; akun admin tidak dibuat`);
    }

    const { rows } = await klien.query(
      `INSERT INTO users (username, nama_lengkap, password_hash, harus_ganti_password, password_updated_at)
       VALUES ($1, $2, $3, TRUE, NOW())
       RETURNING id`,
      [username, nama, await sandi.hash(password)],
    );

    await klien.query("INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2)", [rows[0].id, roleId]);

    await klien.query(
      `INSERT INTO audit_log (aksi, target_user_id, detail)
       VALUES ('buat_akun_awal', $1, $2)`,
      [rows[0].id, JSON.stringify({ username, peran: ROLE_ADMIN })],
    );

    await klien.query("COMMIT");

    console.log(
      `Akun administrator pertama dibuat: ${username} (role ${ROLE_ADMIN}), ` +
        "wajib ganti password saat login pertama",
    );
  } catch (err) {
    await klien.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    klien.release();
  }
};

/**
 * Database sudah berisi: pastikan akun admin memegang role tata-usaha saja.
 * Role lain dicabut dalam satu transaksi dan dicatat di audit_log.
 */
const rapikanRoleAdmin = async () => {
  const { rows: admin } = await pool.query(
    "SELECT id FROM users WHERE LOWER(username) = LOWER($1)",
    [namaAdmin()],
  );

  if (admin.length === 0) return;
  const adminId = admin[0].id;

  const klien = await pool.connect();

  try {
    await klien.query("BEGIN");

    const roleId = await idRoleAdmin(klien);
    if (!roleId) {
      // Tanpa role tata-usaha, mencabut role lain bisa membuat admin tanpa akses.
      await klien.query("ROLLBACK");
      console.error(`Role "${ROLE_ADMIN}" tidak ada di tabel roles; role akun ${namaAdmin()} tidak diubah`);
      return;
    }

    await klien.query(
      `INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2)
       ON CONFLICT (user_id, role_id) DO NOTHING`,
      [adminId, roleId],
    );

    const { rows: dicabut } = await klien.query(
      `DELETE FROM user_roles ur
       USING roles r
       WHERE ur.role_id = r.id AND ur.user_id = $1 AND ur.role_id <> $2
       RETURNING r.nama`,
      [adminId, roleId],
    );

    if (dicabut.length > 0) {
      const daftar = dicabut.map((r) => r.nama).sort();
      await klien.query(
        `INSERT INTO audit_log (aksi, target_user_id, detail)
         VALUES ('batasi_peran_admin', $1, $2)`,
        [adminId, JSON.stringify({ username: namaAdmin(), peran_dicabut: daftar, peran_tersisa: ROLE_ADMIN, aturan: "K-30" })],
      );
    }

    await klien.query("COMMIT");

    if (dicabut.length > 0) {
      console.log(
        `Akun ${namaAdmin()}: role ${dicabut.map((r) => r.nama).join(", ")} dicabut; ` +
          `sekarang hanya ${ROLE_ADMIN} (1 akun = 1 role)`,
      );
    }
  } catch (err) {
    await klien.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    klien.release();
  }
};

/**
 * Akun demo satu per role. Hanya berjalan bila SEED_DEMO=true (persis).
 * Akun yang sudah ada tidak diubah: password dan rolenya dibiarkan.
 */
const buatAkunDemo = async () => {
  if (process.env.SEED_DEMO !== "true") return;

  const password = process.env.SEED_DEMO_PASSWORD || "";
  if (password.length < 8) {
    console.error(
      "SEED_DEMO=true tetapi SEED_DEMO_PASSWORD belum diisi (minimal 8 karakter). Akun demo tidak dibuat.",
    );
    return;
  }

  console.warn(
    "SEED_DEMO=true: membuat akun demo satu per role. Jangan aktifkan ini di server sekolah.",
  );

  const { rows: roles } = await pool.query("SELECT id, nama, label FROM roles ORDER BY nama");
  const hash = await sandi.hash(password);
  const dibuat = [];

  for (const role of roles) {
    const username = USERNAME_DEMO[role.nama] || `${role.nama}.demo`;
    const klien = await pool.connect();

    try {
      await klien.query("BEGIN");

      const { rows: ada } = await klien.query(
        "SELECT id FROM users WHERE LOWER(username) = LOWER($1)",
        [username],
      );

      if (ada.length > 0) {
        await klien.query("ROLLBACK");
        continue;
      }

      const { rows } = await klien.query(
        `INSERT INTO users (username, nama_lengkap, password_hash, harus_ganti_password, password_updated_at)
         VALUES ($1, $2, $3, FALSE, NOW())
         RETURNING id`,
        [username, `${role.label} (Demo)`, hash],
      );

      await klien.query("INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2)", [rows[0].id, role.id]);

      await klien.query(
        `INSERT INTO audit_log (aksi, target_user_id, detail)
         VALUES ('buat_akun_demo', $1, $2)`,
        [rows[0].id, JSON.stringify({ username, peran: role.nama, sumber: "SEED_DEMO" })],
      );

      await klien.query("COMMIT");
      dibuat.push(`${username} (${role.nama})`);
    } catch (err) {
      await klien.query("ROLLBACK").catch(() => {});
      console.error(`Akun demo ${username} gagal dibuat:`, err.message);
    } finally {
      klien.release();
    }
  }

  if (dibuat.length > 0) {
    console.log(`Akun demo dibuat: ${dibuat.join(", ")}`);
  } else {
    console.log("Akun demo sudah lengkap, tidak ada yang dibuat");
  }
};

const siapkanAkunAwal = async () => {
  const { rows } = await pool.query("SELECT COUNT(*)::INT AS jumlah FROM users");

  if (rows[0].jumlah === 0) {
    await buatAkunAdmin();
  } else {
    await rapikanRoleAdmin();
  }

  await buatAkunDemo();
};

module.exports = { siapkanAkunAwal, namaAdmin, USERNAME_DEMO };
