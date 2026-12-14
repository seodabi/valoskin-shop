// Sequelize model: maps the "Skin" model to the existing "skins" table in Neon.
const { DataTypes } = require('sequelize');
const sequelize = require('../db');

const Skin = sequelize.define('Skin', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    uuid: { type: DataTypes.TEXT, unique: true },
    name: { type: DataTypes.TEXT, allowNull: false },
    weapon: { type: DataTypes.TEXT, allowNull: false },
    category: { type: DataTypes.TEXT, allowNull: false },
    tier: { type: DataTypes.TEXT, allowNull: false },
    price: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    collection: { type: DataTypes.TEXT, allowNull: false },
    image: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
    chromasCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0, field: 'chromas_count' },
    levelsCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0, field: 'levels_count' },
    tags: { type: DataTypes.ARRAY(DataTypes.TEXT), allowNull: false, defaultValue: [] }
}, {
    tableName: 'skins',
    timestamps: false   // the table has no createdAt / updatedAt columns
});

module.exports = Skin;
