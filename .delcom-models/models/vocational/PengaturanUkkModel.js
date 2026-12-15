import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "pengaturan_ukk";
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
      defaultValue: 70,
    },
    bobot_sikap: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: false,
      defaultValue: 30,
    },
    updated_by: {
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
