import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "pengampu";
const DataModel = db.define(
  TABLE_NAME,
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    mapel_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    kelas_tahun_ajaran_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    guru_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
  },
  {
    tableName: TABLE_NAME,
    timestamps: false,
    indexes: [{ unique: true, fields: ["mapel_id", "kelas_tahun_ajaran_id"] }],
  }
);

export default DataModel;
