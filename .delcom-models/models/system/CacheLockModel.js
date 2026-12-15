import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "cache_locks";
const DataModel = db.define(
  TABLE_NAME,
  {
    key: {
      type: DataTypes.STRING(255),
      primaryKey: true,
    },
    owner: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    expiration: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
  },
  {
    tableName: TABLE_NAME,
    timestamps: false,
  }
);

export default DataModel;
