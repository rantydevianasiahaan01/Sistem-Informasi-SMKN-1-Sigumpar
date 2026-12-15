import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "catatan_mengajar";
const DataModel = db.define(
  TABLE_NAME,
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    pengampu_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    tanggal: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    jam_mulai: {
      type: DataTypes.TIME,
      allowNull: true,
    },
    jam_selesai: {
      type: DataTypes.TIME,
      allowNull: true,
    },
    materi: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    metode: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    kendala: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    tindak_lanjut: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    tableName: TABLE_NAME,
    timestamps: false,
  }
);

export default DataModel;
