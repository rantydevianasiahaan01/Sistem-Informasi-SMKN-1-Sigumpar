import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

/**
 * Peran tambahan sebuah akun (K-30: satu akun boleh memegang banyak peran).
 *
 * Peran utama tetap disimpan di `users.role_id` (kode lama memakainya).
 * Tabel ini hanya menyimpan peran di luar peran utama, misalnya guru yang
 * juga wali kelas, atau akun `admin` yang memegang semua peran.
 */
const TABLE_NAME = "user_roles";
const DataModel = db.define(
  TABLE_NAME,
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    user_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: "users", key: "id" },
      onDelete: "CASCADE",
    },
    role_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: "roles", key: "id" },
      onDelete: "CASCADE",
    },
  },
  {
    tableName: TABLE_NAME,
    createdAt: "created_at",
    updatedAt: false,
    timestamps: true,
    indexes: [{ unique: true, fields: ["user_id", "role_id"] }],
  }
);

export default DataModel;
