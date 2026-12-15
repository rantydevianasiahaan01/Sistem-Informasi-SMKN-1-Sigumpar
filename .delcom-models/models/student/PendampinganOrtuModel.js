import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "pendampingan_ortu";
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
    orang_tua_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    jenis: {
      type: DataTypes.STRING(30),
      allowNull: false,
    },
    tanggal: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    sesi_ke: {
      type: DataTypes.SMALLINT,
      allowNull: true,
    },
    topik: {
      type: DataTypes.STRING(200),
      allowNull: false,
    },
    permasalahan: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    uraian_kegiatan: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    hasil: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    rencana_tindak_lanjut: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    status: {
      type: DataTypes.STRING(30),
      allowNull: false,
      defaultValue: "masih_berjalan",
    },
    dibuat_oleh: {
      type: DataTypes.UUID,
      allowNull: false,
    },
  },
  {
    tableName: TABLE_NAME,
    timestamps: false,
  }
);

export default DataModel;
