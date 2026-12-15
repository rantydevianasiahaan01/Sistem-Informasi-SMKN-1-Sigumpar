import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "nilai_siswa";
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
    pengampu_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    semester: {
      type: DataTypes.STRING(30),
      allowNull: false,
    },
    tugas: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: true,
    },
    kuis: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: true,
    },
    uts: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: true,
    },
    uas: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: true,
    },
    praktik: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: true,
    },
    predikat_perilaku: {
      type: DataTypes.STRING(30),
      allowNull: true,
    },
  },
  {
    tableName: TABLE_NAME,
    createdAt: false,
    updatedAt: "updated_at",
    timestamps: true,
    indexes: [{ unique: true, fields: ["siswa_id", "pengampu_id", "semester"] }],
  }
);

export default DataModel;
