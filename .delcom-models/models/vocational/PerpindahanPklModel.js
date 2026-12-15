import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "perpindahan_pkl";
const DataModel = db.define(
  TABLE_NAME,
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    penempatan_asal_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    penempatan_tujuan_id: {
      type: DataTypes.UUID,
      allowNull: false,
      unique: true,
    },
    urutan: {
      type: DataTypes.SMALLINT,
      allowNull: false,
    },
    tanggal_pindah: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    alasan: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    disetujui_oleh: {
      type: DataTypes.STRING(30),
      allowNull: false,
    },
    dokumen_pendukung: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    dicatat_oleh: {
      type: DataTypes.UUID,
      allowNull: true,
    },
  },
  {
    tableName: TABLE_NAME,
    createdAt: "dicatat_pada",
    updatedAt: false,
    timestamps: true,
  }
);

export default DataModel;
