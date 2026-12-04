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
 *    Akun ini memegang SELURUH peran, supaya bisa membuka setiap menu saat
 *    menyiapkan dan menelusuri masalah sistem, dan menentukan lewat halaman
 *    Data Guru siapa saja yang memegang Tata Usaha dan peran lain (K-30).
 *    Peran dipasang ulang setiap auth-service start, jadi akun admin tidak
 *    bisa tertinggal dengan hak yang berkurang, dan peran baru otomatis ikut.
 *
 * 2. Akun demo, satu per role, HANYA bila SEED_DEMO=true.
 *    Untuk laptop developer dan tester saja. Jangan pernah mengisi
 *    SEED_DEMO=true di server sekolah. Password diambil dari SEED_DEMO_PASSWORD
 *    (minimal 8 karakter), tidak ditulis di kode.
 */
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

const pasangSemuaPeran = async (klien, userId) => {
  const { rowCount } = await klien.query(
    `INSERT INTO user_roles (user_id, role_id)
     SELECT $1, id FROM roles
     ON CONFLICT (user_id, role_id) DO NOTHING`,
    [userId],
  );

  return rowCount;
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

    const { rows } = await klien.query(
      `INSERT INTO users (username, nama_lengkap, password_hash, harus_ganti_password, password_updated_at)
       VALUES ($1, $2, $3, TRUE, NOW())
       RETURNING id`,
      [username, nama, await sandi.hash(password)],
    );

    await pasangSemuaPeran(klien, rows[0].id);

    await klien.query(
      `INSERT INTO audit_log (aksi, target_user_id, detail)
       VALUES ('buat_akun_awal', $1, $2)`,
      [rows[0].id, JSON.stringify({ username, peran: "semua" })],
    );

    await klien.query("COMMIT");

    console.log(
      `Akun administrator pertama dibuat: ${username} — memegang seluruh peran, ` +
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
 * Database sudah berisi: pastikan akun admin tetap memegang semua peran.
 * Ini juga yang menambahkan peran baru ke akun admin lama setelah daftar
 * peran bertambah, dan mengembalikan peran yang sempat dicabut.
 */
const lengkapiPeranAdmin = async () => {
  const { rows: admin } = await pool.query(
    "SELECT id FROM users WHERE LOWER(username) = LOWER($1)",
    [namaAdmin()],
  );

  if (admin.length === 0) return;

  const klien = await pool.connect();

  try {
    const ditambah = await pasangSemuaPeran(klien, admin[0].id);

    if (ditambah > 0) {
      console.log(
        `Akun ${namaAdmin()}: ${ditambah} peran dipasangkan supaya lengkap kembali`,
      );
    }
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
    await lengkapiPeranAdmin();
  }

  await buatAkunDemo();
};

module.exports = { siapkanAkunAwal, namaAdmin, USERNAME_DEMO };
