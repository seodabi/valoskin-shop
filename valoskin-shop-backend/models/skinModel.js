// All SQL for the skins table lives here, so the routes stay simple.
const pool = require('../db');

// Convert a database row into the same JSON shape the API always used
function toSkin(row) {
    return {
        id: row.id,
        uuid: row.uuid,
        name: row.name,
        weapon: row.weapon,
        category: row.category,
        tier: row.tier,
        collection: row.collection,
        image: row.image,
        details: { chromasCount: row.chromas_count, levelsCount: row.levels_count },
        tags: row.tags
    };
}

async function getAll() {
    const { rows } = await pool.query('SELECT * FROM skins ORDER BY id');
    return rows.map(toSkin);
}

async function count() {
    const { rows } = await pool.query('SELECT COUNT(*) AS total FROM skins');
    return Number(rows[0].total);
}

async function getById(id) {
    const { rows } = await pool.query('SELECT * FROM skins WHERE id = $1', [id]);
    return rows[0] ? toSkin(rows[0]) : null;
}

async function search(keyword) {
    // escape % and _ so they are searched as normal characters
    const pattern = `%${keyword.replace(/[\\%_]/g, '\\$&')}%`;
    const { rows } = await pool.query(
        `SELECT * FROM skins
         WHERE name ILIKE $1 OR weapon ILIKE $1 OR collection ILIKE $1
            OR tier ILIKE $1 OR category ILIKE $1
            OR EXISTS (SELECT 1 FROM unnest(tags) AS t WHERE t ILIKE $1)
         ORDER BY id`,
        [pattern]
    );
    return rows.map(toSkin);
}

async function create(s) {
    const { rows } = await pool.query(
        `INSERT INTO skins (name, weapon, category, tier, collection, image, chromas_count, levels_count, tags)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING *`,
        [s.name, s.weapon, s.category, s.tier, s.collection, s.image, s.chromasCount, s.levelsCount, s.tags]
    );
    return toSkin(rows[0]);
}

async function update(id, s) {
    const { rows } = await pool.query(
        `UPDATE skins
         SET name = $1, weapon = $2, category = $3, tier = $4, collection = $5,
             image = $6, chromas_count = $7, levels_count = $8, tags = $9
         WHERE id = $10
         RETURNING *`,
        [s.name, s.weapon, s.category, s.tier, s.collection, s.image, s.chromasCount, s.levelsCount, s.tags, id]
    );
    return rows[0] ? toSkin(rows[0]) : null;
}

async function remove(id) {
    const { rows } = await pool.query('DELETE FROM skins WHERE id = $1 RETURNING *', [id]);
    return rows[0] ? toSkin(rows[0]) : null;
}

module.exports = { getAll, count, getById, search, create, update, remove };
