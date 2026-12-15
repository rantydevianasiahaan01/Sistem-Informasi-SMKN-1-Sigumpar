import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "users";
const DataModel = db.define(
  TABLE_NAME,
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    username: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true,
    },
    nama_lengkap: {
      type: DataTypes.STRING(150),
      allowNull: false,
    },
    email: {
      type: DataTypes.STRING(150),
      allowNull: true,
    },
    password_hash: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    role_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    guru_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    dibuat_oleh: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    is_aktif: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    harus_ganti_password: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    foto_profil: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    gagal_login: {
      type: DataTypes.SMALLINT,
      allowNull: false,
      defaultValue: 0,
    },
    terkunci_sampai: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    password_updated_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    remember_token: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
  },
  {
    tableName: TABLE_NAME,
    createdAt: "created_at",
    updatedAt: "updated_at",
    timestamps: true,
    indexes: [
      { fields: ["guru_id"] },
      { unique: true, fields: ["guru_id", "role_id"] },
    ],
  }
);

export default DataModel;
