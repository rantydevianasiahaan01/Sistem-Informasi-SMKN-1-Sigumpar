import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "laporan_pramuka";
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
      allowNull: true,
    },
    judul: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    deskripsi: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    tanggal: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    file_path: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    file_nama: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    file_mime: {
      type: DataTypes.STRING(100),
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
