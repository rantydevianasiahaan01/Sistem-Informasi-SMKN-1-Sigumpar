import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "pemanggilan_ortu";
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
    orang_tua_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    nomor_surat: {
      type: DataTypes.STRING(60),
      allowNull: true,
      unique: true,
    },
    tanggal_surat: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },
    tanggal_panggilan: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    jam: {
      type: DataTypes.TIME,
      allowNull: true,
    },
    tempat: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    kategori: {
      type: DataTypes.STRING(30),
      allowNull: false,
    },
    alasan: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    status: {
      type: DataTypes.STRING(30),
      allowNull: false,
      defaultValue: "dijadwalkan",
    },
    hasil_pertemuan: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    kesepakatan: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    tindak_lanjut: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    dibuat_oleh: {
      type: DataTypes.UUID,
      allowNull: false,
    },
  },
  {
    tableName: TABLE_NAME,
    timestamps: false,
  }
);

export default DataModel;
