import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "bobot_nilai";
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
    bobot_harian: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: false,
      defaultValue: 10,
    },
    bobot_tugas: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: false,
      defaultValue: 10,
    },
    bobot_kuis: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: false,
      defaultValue: 10,
    },
    bobot_uts: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: false,
      defaultValue: 20,
    },
    bobot_uas: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: false,
      defaultValue: 25,
    },
    bobot_praktik: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: false,
      defaultValue: 15,
    },
    bobot_perilaku: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: false,
      defaultValue: 10,
    },
  },
  {
    tableName: TABLE_NAME,
    timestamps: false,
    indexes: [{ unique: true, fields: ["pengampu_id", "semester"] }],
  }
);

export default DataModel;
