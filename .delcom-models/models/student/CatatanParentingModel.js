import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "catatan_parenting";
const DataModel = db.define(
  TABLE_NAME,
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    kelas_tahun_ajaran_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    tanggal: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    kehadiran_ortu: {
      type: DataTypes.SMALLINT,
      allowNull: true,
      defaultValue: 0,
    },
    agenda: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    ringkasan: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    dokumentasi_url: {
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
