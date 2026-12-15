import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "kelas";
const DataModel = db.define(
  TABLE_NAME,
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    nama_kelas: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    tingkat: {
      type: DataTypes.STRING(10),
      allowNull: false,
    },
    jurusan: {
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
