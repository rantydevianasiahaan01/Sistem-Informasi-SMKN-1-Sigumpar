import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "audit_log";
const DataModel = db.define(
  TABLE_NAME,
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    actor_user_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    actor_username: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    service: {
      type: DataTypes.STRING(30),
      allowNull: false,
    },
    aksi: {
      type: DataTypes.STRING(60),
      allowNull: false,
    },
    entitas: {
      type: DataTypes.STRING(60),
      allowNull: false,
    },
    entitas_id: {
      type: DataTypes.STRING(64),
      allowNull: true,
    },
    data_lama: {
      type: DataTypes.JSONB,
      allowNull: true,
    },
    data_baru: {
      type: DataTypes.JSONB,
      allowNull: true,
    },
    ip: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    tableName: TABLE_NAME,
    createdAt: "created_at",
    updatedAt: false,
    timestamps: true,
    indexes: [
      { fields: ["created_at"] },
      { fields: ["entitas", "entitas_id"] },
    ],
  }
);

export default DataModel;
