import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "pengaturan_pkl";
const DataModel = db.define(
  TABLE_NAME,
  {
    tahun_ajaran_id: {
      type: DataTypes.UUID,
      primaryKey: true,
    },
    bobot_praktik: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: false,
    },
    bobot_sikap: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: false,
    },
    bobot_laporan: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: false,
    },
  },
  {
    tableName: TABLE_NAME,
    timestamps: false,
  }
);

export default DataModel;
