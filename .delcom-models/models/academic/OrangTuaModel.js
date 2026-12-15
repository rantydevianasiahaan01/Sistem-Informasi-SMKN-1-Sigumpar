import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "orang_tua";
const DataModel = db.define(
  TABLE_NAME,
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    siswa_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    nama: {
      type: DataTypes.STRING(150),
      allowNull: false,
    },
    hubungan: {
      type: DataTypes.STRING(30),
      allowNull: false,
    },
    no_hp: {
      type: DataTypes.STRING(20),
      allowNull: true,
    },
  },
  {
    tableName: TABLE_NAME,
    timestamps: false,
  }
);

export default DataModel;
