import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "nilai_harian";
const DataModel = db.define(
  TABLE_NAME,
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    penilaian_harian_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    siswa_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    nilai: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: true,
    },
  },
  {
    tableName: TABLE_NAME,
    timestamps: false,
    indexes: [{ unique: true, fields: ["penilaian_harian_id", "siswa_id"] }],
  }
);

export default DataModel;
