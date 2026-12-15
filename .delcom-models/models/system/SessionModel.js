import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "sessions";
const DataModel = db.define(
  TABLE_NAME,
  {
    id: {
      type: DataTypes.STRING(255),
      primaryKey: true,
    },
    user_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    ip_address: {
      type: DataTypes.STRING(45),
      allowNull: true,
    },
    user_agent: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    payload: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    last_activity: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
  },
  {
    tableName: TABLE_NAME,
    timestamps: false,
    indexes: [
      { fields: ["user_id"] },
      { fields: ["last_activity"] },
    ],
  }
);

export default DataModel;
