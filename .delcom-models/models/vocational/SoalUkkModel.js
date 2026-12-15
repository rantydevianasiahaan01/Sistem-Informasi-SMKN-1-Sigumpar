import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "soal_ukk";
const DataModel = db.define(
  TABLE_NAME,
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    kelas_tahun_ajaran_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    judul_tugas: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    instruksi: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    link_lampiran: {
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
