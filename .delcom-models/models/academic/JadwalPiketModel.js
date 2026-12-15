import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "jadwal_piket";
const DataModel = db.define(
  TABLE_NAME,
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    tahun_ajaran_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    tanggal: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    guru_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    keterangan: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    dibuat_oleh: {
      type: DataTypes.UUID,
      allowNull: true,
    },
  },
  {
    tableName: TABLE_NAME,
    timestamps: false,
  }
);

export default DataModel;
