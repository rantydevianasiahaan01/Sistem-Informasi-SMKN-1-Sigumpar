import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "anggota_regu";
const DataModel = db.define(
  TABLE_NAME,
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    regu_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    siswa_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
  },
  {
    tableName: TABLE_NAME,
    timestamps: false,
    indexes: [{ unique: true, fields: ["regu_id", "siswa_id"] }],
  }
);

export default DataModel;
