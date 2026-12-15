import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "kelas_pramuka";
const DataModel = db.define(
  TABLE_NAME,
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    nama_regu: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    tahun_ajaran_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
  },
  {
    tableName: TABLE_NAME,
    timestamps: false,
  }
);

export default DataModel;
