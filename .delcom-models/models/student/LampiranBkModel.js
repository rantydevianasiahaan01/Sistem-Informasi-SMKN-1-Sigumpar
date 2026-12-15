import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "lampiran_bk";
const DataModel = db.define(
  TABLE_NAME,
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    pemanggilan_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    pendampingan_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    pengembalian_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    file_path: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    file_mime: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    diunggah_oleh: {
      type: DataTypes.UUID,
      allowNull: true,
    },
  },
  {
    tableName: TABLE_NAME,
    createdAt: "diunggah_pada",
    updatedAt: false,
    timestamps: true,
  }
);

export default DataModel;
