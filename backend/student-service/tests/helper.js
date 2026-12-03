// Alat bantu uji student-service. Dipakai oleh tests/*.test.js lewat `npm test`.
//
// Uji berjalan terhadap database dari env (DB_*), sama seperti service-nya,
// jadi jalankan di laptop/database pengembangan, BUKAN di server sekolah.
// Setiap uji membuat data sendiri dengan awalan "UJI" / "uji.api." lalu
// menghapusnya lagi di akhir. Tidak ada data asli atau password yang dipakai:
// token dibuat dari id acak dan ditandatangani kunci uji, karena service hanya
// membaca isi token (extractIdentity), tidak memverifikasi tanda tangannya.
const net = require("node:net");
const path = require("node:path");
const jwt = require("jsonwebtoken");

if (process.env.NODE_ENV === "production") {
  throw new Error("Uji tidak boleh dijalankan dengan NODE_ENV=production (server sekolah).");
}

const APP_DIR = path.join(__dirname, "..");
const KUNCI_UJI = "kunci-uji-bukan-rahasia";

const portKosong = () =>
  new Promise((resolve, reject) => {
    const s = net.createServer();
    s.on("error", reject);
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });

let alamat = null;

/**
 * Log permintaan (morgan) dan log error server dimatikan selama uji supaya
 * hasil uji mudah dibaca. Jalankan dengan UJI_LOG=1 untuk melihatnya.
 */
const senyapkanLogServer = () => {
  if (process.env.UJI_LOG === "1") return;
  require("morgan");
  require.cache[require.resolve("morgan")].exports = () => (req, res, next) => next();
  console.log = () => {};
  console.error = () => {};
};

/** Menyalakan student-service di port kosong, sekali per file uji. */
const nyalakanServer = async () => {
  if (alamat) return alamat;
  const port = await portKosong();
  process.env.PORT = String(port);
  senyapkanLogServer();
  require("../src/index.js");
  alamat = `http://127.0.0.1:${port}`;

  for (let i = 0; i < 100; i += 1) {
    try {
      const r = await fetch(`${alamat}/health`);
      if (r.ok) return alamat;
    } catch {
      // belum siap
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("student-service tidak menyala untuk diuji");
};

const pool = require("../src/config/db");

/** Satu baris pertama hasil query. */
const satu = async (sql, params) => (await pool.query(sql, params)).rows[0];

/** Token uji untuk satu akun dan satu role. */
// Satu akun boleh memegang lebih dari satu role: token(id, "bk", "kepala-sekolah").
const token = (sub, ...roles) => jwt.sign({ sub, realm_access: { roles } }, KUNCI_UJI);

/** Pemanggil HTTP untuk satu awalan API, mis. "/api/student/bk". */
const pemanggil = (awalan) => async (method, p, tok, body) => {
  const r = await fetch(alamat + awalan + p, {
    method,
    headers: {
      ...(tok ? { Authorization: `Bearer ${tok}` } : {}),
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const teks = await r.text();
  let isi = {};
  try {
    isi = JSON.parse(teks);
  } catch {
    isi = {};
  }
  return { status: r.status, body: isi, teks, headers: r.headers };
};

module.exports = { APP_DIR, nyalakanServer, pool, satu, token, pemanggil };
