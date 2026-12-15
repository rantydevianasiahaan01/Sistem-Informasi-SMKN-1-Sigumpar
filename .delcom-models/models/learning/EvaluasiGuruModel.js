import { DataTypes } from "sequelize";
import db from "../../utils/dbUtil.js";

const TABLE_NAME = "evaluasi_guru";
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
    tahun_ajaran_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    semester: {
      type: DataTypes.STRING(30),
      allowNull: false,
    },
    evaluator_user_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    perencanaan: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: true,
    },
    pelaksanaan: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: true,
    },
    penilaian: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: true,
    },
    pengembangan: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: true,
    },
    kedisiplinan: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: true,
    },
    catatan: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    tableName: TABLE_NAME,
    createdAt: "created_at",
    updatedAt: false,
    timestamps: true,
  }
);

export default DataModel;
