import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "cache";
const DataModel = db.define(
  TABLE_NAME,
  {
    key: {
      type: DataTypes.STRING(255),
      primaryKey: true,
    },
    value: {
      type: DataTypes.TEXT,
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
    indexes: [{ fields: ["expiration"] }],
  }
);

export default DataModel;
