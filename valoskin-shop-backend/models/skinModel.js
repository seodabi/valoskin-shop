// Database functions used by the routes. They all go through the Sequelize Skin model.
const { Op } = require('sequelize');
const sequelize = require('../db');
const Skin = require('./Skin');

// Convert a Sequelize row into the JSON shape the API returns
function toSkin(row) {
    const s = row.get({ plain: true });
    return {
        id: s.id,
        uuid: s.uuid === undefined ? null : s.uuid,
        name: s.name,
        weapon: s.weapon,
        category: s.category,
        tier: s.tier,
        price: s.price,
        collection: s.collection,
        image: s.image,
        details: { chromasCount: s.chromasCount, levelsCount: s.levelsCount },
        tags: s.tags
    };
}

// READ all  ->  SELECT * FROM skins [WHERE category = ? AND tier = ?] ORDER BY id
async function getAll(filters = {}) {
    const where = {};
    if (filters.category) where.category = filters.category;
    if (filters.tier) where.tier = filters.tier;
    const rows = await Skin.findAll({ where, order: [['id', 'ASC']] });
    return rows.map(toSkin);
}

async function count() {
    return Skin.count();
}

// READ one  ->  SELECT * FROM skins WHERE id = ?
async function getById(id) {
    const row = await Skin.findByPk(id);
    return row ? toSkin(row) : null;
}

// SEARCH  ->  ILIKE on the text columns and on the tags array
async function search(keyword) {
    // escape % and _ so they are searched as normal characters
    const pattern = `%${keyword.replace(/[\\%_]/g, '\\$&')}%`;
    const rows = await Skin.findAll({
        where: {
            [Op.or]: [
                { name: { [Op.iLike]: pattern } },
                { weapon: { [Op.iLike]: pattern } },
                { collection: { [Op.iLike]: pattern } },
                { tier: { [Op.iLike]: pattern } },
                { category: { [Op.iLike]: pattern } },
                sequelize.literal(
                    `EXISTS (SELECT 1 FROM unnest("Skin"."tags") AS t WHERE t ILIKE ${sequelize.escape(pattern)})`
                )
            ]
        },
        order: [['id', 'ASC']]
    });
    return rows.map(toSkin);
}

// CREATE  ->  INSERT INTO skins ...
async function create(s) {
    const row = await Skin.create({
        uuid: null,
        name: s.name,
        weapon: s.weapon,
        category: s.category,
        tier: s.tier,
        price: s.price,
        collection: s.collection,
        image: s.image,
        chromasCount: s.chromasCount,
        levelsCount: s.levelsCount,
        tags: s.tags
    });
    return toSkin(row);
}

// UPDATE  ->  UPDATE skins SET ... WHERE id = ?
async function update(id, s) {
    const row = await Skin.findByPk(id);
    if (!row) return null;
    await row.update({
        name: s.name,
        weapon: s.weapon,
        category: s.category,
        tier: s.tier,
        price: s.price,
        collection: s.collection,
        image: s.image,
        chromasCount: s.chromasCount,
        levelsCount: s.levelsCount,
        tags: s.tags
    });
    return toSkin(row);
}

// DELETE  ->  DELETE FROM skins WHERE id = ?
async function remove(id) {
    const row = await Skin.findByPk(id);
    if (!row) return null;
    const deleted = toSkin(row);
    await row.destroy();
    return deleted;
}

module.exports = { getAll, count, getById, search, create, update, remove };
