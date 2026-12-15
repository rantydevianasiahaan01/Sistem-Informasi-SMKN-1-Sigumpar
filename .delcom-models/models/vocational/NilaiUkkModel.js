import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "nilai_ukk";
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
    soal_id: {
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
    catatan_penguji: {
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
    indexes: [{ unique: true, fields: ["siswa_id", "soal_id"] }],
  }
);

export default DataModel;
