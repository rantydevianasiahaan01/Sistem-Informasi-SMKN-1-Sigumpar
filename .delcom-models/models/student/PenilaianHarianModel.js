import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "penilaian_harian";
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
    semester: {
      type: DataTypes.STRING(30),
      allowNull: false,
    },
    urutan: {
      type: DataTypes.SMALLINT,
      allowNull: false,
    },
    judul: {
      type: DataTypes.STRING(150),
      allowNull: false,
    },
    jenis: {
      type: DataTypes.STRING(30),
      allowNull: false,
    },
    tanggal: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    keterangan: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    tableName: TABLE_NAME,
    timestamps: false,
    indexes: [{ unique: true, fields: ["pengampu_id", "semester", "urutan"] }],
  }
);

export default DataModel;
