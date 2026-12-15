import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "riwayat_nilai";
const DataModel = db.define(
  TABLE_NAME,
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    nilai_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    komponen: {
      type: DataTypes.STRING(20),
      allowNull: false,
    },
    nilai_lama: {
      type: DataTypes.STRING(10),
      allowNull: true,
    },
    nilai_baru: {
      type: DataTypes.STRING(10),
      allowNull: true,
    },
    diubah_oleh: {
      type: DataTypes.UUID,
      allowNull: true,
    },
  },
  {
    tableName: TABLE_NAME,
    createdAt: "diubah_pada",
    updatedAt: false,
    timestamps: true,
  }
);

export default DataModel;
