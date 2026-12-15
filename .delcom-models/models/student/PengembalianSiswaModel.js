import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "pengembalian_siswa";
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
    tanggal_pengajuan: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    jenis: {
      type: DataTypes.STRING(30),
      allowNull: false,
    },
    tanggal_mulai: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },
    tanggal_sampai: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },
    alasan: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    dasar_pertimbangan: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    status: {
      type: DataTypes.STRING(30),
      allowNull: false,
      defaultValue: "diajukan",
    },
    diajukan_oleh: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    diputuskan_oleh: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    tanggal_keputusan: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    catatan_keputusan: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    tableName: TABLE_NAME,
    timestamps: false,
  }
);

export default DataModel;
