import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "konversi_perilaku";
const DataModel = db.define(
  TABLE_NAME,
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    pengampu_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    predikat: {
      type: DataTypes.STRING(30),
      allowNull: false,
    },
    nilai_angka: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: false,
    },
  },
  {
    tableName: TABLE_NAME,
    timestamps: false,
    indexes: [{ unique: true, fields: ["pengampu_id", "predikat"] }],
  }
);

export default DataModel;
