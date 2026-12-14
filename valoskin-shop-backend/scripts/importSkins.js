// Copies data/skins.json into the Neon "skins" table using Sequelize.
// Run on your computer:   npm run import-data
// WARNING: it empties the skins table first, so running it twice never creates duplicates.

const fs = require('fs');
const path = require('path');
const sequelize = require('../db');
const Skin = require('../models/Skin');
const { PRICES } = require('../lib/pricing');

async function main() {
    if (!process.env.DATABASE_URL) {
        throw new Error('DATABASE_URL is missing. Put it in your .env file (see .env.example).');
    }

    const skins = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'skins.json'), 'utf8'));
    const schema = fs.readFileSync(path.join(__dirname, '..', 'sql', 'schema.sql'), 'utf8');

    const rows = skins.map(s => ({
        uuid: s.uuid || null,
        name: s.name,
        weapon: s.weapon,
        category: s.category,
        tier: s.tier,
        price: PRICES[s.category] || 0,
        collection: s.collection,
        image: s.image,
        chromasCount: (s.details && s.details.chromasCount) || 0,
        levelsCount: (s.details && s.details.levelsCount) || 0,
        tags: s.tags || []
    }));

    await sequelize.authenticate();
    await sequelize.transaction(async (t) => {
        await sequelize.query(schema, { transaction: t });                           // create table if needed
        await sequelize.query('ALTER TABLE skins ADD COLUMN IF NOT EXISTS price INTEGER NOT NULL DEFAULT 0 CHECK (price >= 0)', { transaction: t });
        await sequelize.query('TRUNCATE skins RESTART IDENTITY', { transaction: t }); // start clean
        await Skin.bulkCreate(rows, { transaction: t });
    });

    console.log(`Imported ${await Skin.count()} skins into Neon.`);
    await sequelize.close();
}

main().catch(err => { console.error('Import failed:', err.message); process.exit(1); });
