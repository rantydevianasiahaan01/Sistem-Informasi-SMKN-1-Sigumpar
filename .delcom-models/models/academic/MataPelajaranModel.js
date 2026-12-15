import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "mata_pelajaran";
const DataModel = db.define(
  TABLE_NAME,
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    kode: {
      type: DataTypes.STRING(20),
      allowNull: true,
      unique: true,
    },
    nama_mapel: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    kkm: {
      type: DataTypes.SMALLINT,
      allowNull: false,
      defaultValue: 75,
    },
  },
  {
    tableName: TABLE_NAME,
    timestamps: false,
  }
);

export default DataModel;
