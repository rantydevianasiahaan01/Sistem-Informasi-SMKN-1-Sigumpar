import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "kelas_tahun_ajaran";
const DataModel = db.define(
  TABLE_NAME,
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    kelas_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    tahun_ajaran_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    wali_kelas_guru_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
  },
  {
    tableName: TABLE_NAME,
    timestamps: false,
    indexes: [{ unique: true, fields: ["kelas_id", "tahun_ajaran_id"] }],
  }
);

export default DataModel;
