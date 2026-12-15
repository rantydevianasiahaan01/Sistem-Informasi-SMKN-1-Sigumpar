import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "perangkat_pembelajaran";
const DataModel = db.define(
  TABLE_NAME,
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    guru_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    mapel_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    nama_dokumen: {
      type: DataTypes.STRING(200),
      allowNull: false,
    },
    jenis_dokumen: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    file_name: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    file_path: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    file_mime: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    versi: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
    },
    parent_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
  },
  {
    tableName: TABLE_NAME,
    createdAt: "tanggal_upload",
    updatedAt: false,
    timestamps: true,
  }
);

export default DataModel;
