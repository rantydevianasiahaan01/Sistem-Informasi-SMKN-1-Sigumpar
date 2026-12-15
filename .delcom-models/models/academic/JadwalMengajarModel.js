import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "jadwal_mengajar";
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
    hari: {
      type: DataTypes.STRING(30),
      allowNull: false,
    },
    jam_ke: {
      type: DataTypes.SMALLINT,
      allowNull: true,
    },
    ruang: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    waktu_mulai: {
      type: DataTypes.TIME,
      allowNull: false,
    },
    waktu_berakhir: {
      type: DataTypes.TIME,
      allowNull: false,
    },
  },
  {
    tableName: TABLE_NAME,
    timestamps: false,
  }
);

export default DataModel;
