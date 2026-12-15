import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "arsip_surat";
const DataModel = db.define(
  TABLE_NAME,
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    nomor_surat: {
      type: DataTypes.STRING(100),
      allowNull: false,
      unique: true,
    },
    judul: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    kategori: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    tanggal_surat: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    file_url: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    file_name: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    file_mime: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    menggantikan_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    diunggah_oleh: {
      type: DataTypes.UUID,
      allowNull: true,
    },
  },
  {
    tableName: TABLE_NAME,
    createdAt: "created_at",
    updatedAt: false,
    timestamps: true,
  }
);

export default DataModel;
