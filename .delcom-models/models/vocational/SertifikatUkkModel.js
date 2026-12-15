import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "sertifikat_ukk";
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
    nomor_sertifikat: {
      type: DataTypes.STRING(100),
      allowNull: false,
      unique: true,
    },
    tanggal_terbit: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },
    predikat: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    catatan: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    file_path: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    file_nama: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    file_mime: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
  },
  {
    tableName: TABLE_NAME,
    timestamps: false,
  }
);

export default DataModel;
