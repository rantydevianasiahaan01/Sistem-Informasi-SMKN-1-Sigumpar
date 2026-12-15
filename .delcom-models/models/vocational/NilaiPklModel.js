import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "nilai_pkl";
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
    tahun_ajaran_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    nilai_praktik: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: true,
    },
    nilai_sikap: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: true,
    },
    nilai_laporan: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: true,
    },
    catatan: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    dinilai_oleh: {
      type: DataTypes.UUID,
      allowNull: true,
    },
  },
  {
    tableName: TABLE_NAME,
    timestamps: false,
    indexes: [{ unique: true, fields: ["siswa_id", "tahun_ajaran_id"] }],
  }
);

export default DataModel;
