import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "kebersihan_kelas";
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
    meja_kursi: {
      type: DataTypes.STRING(30),
      allowNull: true,
    },
    lantai: {
      type: DataTypes.STRING(30),
      allowNull: true,
    },
    papan_tulis: {
      type: DataTypes.STRING(30),
      allowNull: true,
    },
    jendela_pintu: {
      type: DataTypes.STRING(30),
      allowNull: true,
    },
    sampah: {
      type: DataTypes.STRING(30),
      allowNull: true,
    },
    catatan: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    foto_url: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    dinilai_oleh: {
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
