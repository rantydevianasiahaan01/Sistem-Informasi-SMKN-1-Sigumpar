import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "koreksi_perpindahan";
const DataModel = db.define(
  TABLE_NAME,
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    perpindahan_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    versi: {
      type: DataTypes.SMALLINT,
      allowNull: false,
    },
    bagian_dikoreksi: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    nilai_sebelumnya: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    nilai_koreksi: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    alasan_koreksi: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    dikoreksi_oleh: {
      type: DataTypes.UUID,
      allowNull: true,
    },
  },
  {
    tableName: TABLE_NAME,
    createdAt: "dikoreksi_pada",
    updatedAt: false,
    timestamps: true,
    indexes: [{ unique: true, fields: ["perpindahan_id", "versi"] }],
  }
);

export default DataModel;
