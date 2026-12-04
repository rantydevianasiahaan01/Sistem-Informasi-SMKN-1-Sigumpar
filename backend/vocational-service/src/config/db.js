const { Sequelize, QueryTypes } = require('sequelize');
const { getDbConfig } = require('./dbEnv');

const db = getDbConfig('VOCATIONAL');
const sequelize = new Sequelize(db.database, db.user, db.password, {
  host: db.host,
  port: db.port,
  dialect: 'postgres',
  logging: false,
  pool: { max: 10, min: 0, acquire: 30000, idle: 10000 },
});
sequelize.authenticate()
  .then(() => console.log(`Koneksi Database Berhasil (Sequelize) — vocational-service (${db.user}@${db.host}:${db.port}/${db.database})`))
  .catch(err => console.error('Koneksi Database Gagal:', err));

const KOSONG = { rows: [], rowCount: 0 };
const kendaliTransaksi = (text) => {
  const k = text.trim().replace(/;$/, '').trim().toUpperCase();
  return k === 'BEGIN' || k === 'COMMIT' || k === 'ROLLBACK' ? k : null;
};

const runQuery = async (text, params, t) => {
  const isSelect = text.trim().toUpperCase().startsWith('SELECT');
  const hasParams = Array.isArray(params) && params.length > 0;
  const opts = hasParams ? { bind: params, transaction: t } : { transaction: t };
  if (isSelect) {
    const rows = await sequelize.query(text, { ...opts, type: QueryTypes.SELECT });
    return { rows, rowCount: rows.length };
  }
  const [rows, meta] = await sequelize.query(text, { ...opts, type: QueryTypes.RAW });
  return { rows: rows || [], rowCount: meta?.rowCount || 0 };
};

/**
 * Pembungkus bergaya `pg.Pool` di atas Sequelize.
 *
 * - `pool.query(sql, params)`: query biasa, tanpa transaksi.
 * - `pool.connect()`: membuka SATU transaksi Sequelize. Pola pemakaiannya sama
 *   seperti pg:
 *
 *     const klien = await pool.connect();
 *     try {
 *       await klien.query('BEGIN');     // transaksi sudah dimulai saat connect
 *       await klien.query('INSERT ...');
 *       await klien.query('COMMIT');    // menjalankan commit
 *     } catch (err) {
 *       await klien.query('ROLLBACK');  // menjalankan rollback
 *       throw err;
 *     } finally {
 *       klien.release();                // belum COMMIT/ROLLBACK -> rollback otomatis
 *     }
 *
 *   COMMIT/ROLLBACK kedua kalinya tidak berbuat apa-apa. Query setelah
 *   transaksi selesai ditolak, karena tidak lagi berada di dalam transaksi itu.
 */
const pool = {
  query: (text, params) => (kendaliTransaksi(text) ? KOSONG : runQuery(text, params, null)),
  connect: async () => {
    const t = await sequelize.transaction();
    let selesai = false;

    const tutup = async (aksi) => {
      if (selesai) return;
      selesai = true;
      if (aksi === 'COMMIT') await t.commit();
      else await t.rollback();
    };

    return {
      query: async (text, params) => {
        const kendali = kendaliTransaksi(text);
        if (kendali === 'BEGIN') return KOSONG;
        if (kendali) {
          await tutup(kendali);
          return KOSONG;
        }
        if (selesai) {
          throw new Error('Transaksi sudah selesai (COMMIT/ROLLBACK). Panggil db.connect() lagi untuk transaksi baru.');
        }
        return runQuery(text, params, t);
      },
      // Mengembalikan koneksi ke pool. Transaksi yang belum ditutup dibatalkan
      // supaya koneksi dan kunci baris tidak tertahan.
      release: () => {
        if (!selesai) tutup('ROLLBACK').catch(() => {});
      },
    };
  },
};

module.exports = pool;
module.exports.sequelize = sequelize;
