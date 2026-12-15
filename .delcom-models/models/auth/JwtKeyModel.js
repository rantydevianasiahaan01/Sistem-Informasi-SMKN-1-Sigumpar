import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "jwt_keys";
const DataModel = db.define(
  TABLE_NAME,
  {
    kid: {
      type: DataTypes.TEXT,
      primaryKey: true,
    },
    private_pem: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    public_pem: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
  },
  {
    tableName: TABLE_NAME,
    createdAt: "created_at",
    updatedAt: false,
    timestamps: true,
  }
);

export default DataModel;
