import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "laporan_progres_pkl";
const DataModel = db.define(
  TABLE_NAME,
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    penempatan_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    minggu_ke: {
      type: DataTypes.SMALLINT,
      allowNull: false,
    },
    deskripsi: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
  },
  {
    tableName: TABLE_NAME,
    createdAt: "created_at",
    updatedAt: false,
    timestamps: true,
    indexes: [{ unique: true, fields: ["penempatan_id", "minggu_ke"] }],
  }
);

export default DataModel;
