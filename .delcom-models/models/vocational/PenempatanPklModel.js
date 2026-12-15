import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "penempatan_pkl";
const DataModel = db.define(
  TABLE_NAME,
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    siswa_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    perusahaan_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    tahun_ajaran_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    posisi: {
      type: DataTypes.STRING(150),
      allowNull: true,
    },
    pembimbing_industri: {
      type: DataTypes.STRING(150),
      allowNull: true,
    },
    kontak_pembimbing: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    tanggal_mulai: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    estimasi_selesai: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },
    tanggal_berakhir: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },
    foto_url: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    deskripsi_pekerjaan: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    status: {
      type: DataTypes.STRING(30),
      allowNull: false,
      defaultValue: "aktif",
    },
  },
  {
    tableName: TABLE_NAME,
    timestamps: false,
  }
);

export default DataModel;
