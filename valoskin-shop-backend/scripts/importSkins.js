// Copies data/skins.json into the Neon "skins" table.
// Run on your computer:   npm run import-data
// WARNING: it empties the skins table first, so running it twice never creates duplicates.

const fs = require('fs');
const path = require('path');
const pool = require('../db');

async function main() {
    if (!process.env.DATABASE_URL) {
        throw new Error('DATABASE_URL is missing. Put it in your .env file (see .env.example).');
    }

    const skins = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'skins.json'), 'utf8'));
    const schema = fs.readFileSync(path.join(__dirname, '..', 'sql', 'schema.sql'), 'utf8');

    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        await client.query(schema);                              // create table if needed
        await client.query('TRUNCATE skins RESTART IDENTITY');   // start clean

        for (const s of skins) {
            await client.query(
                `INSERT INTO skins (uuid, name, weapon, category, tier, collection, image, chromas_count, levels_count, tags)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
                [
                    s.uuid || null, s.name, s.weapon, s.category, s.tier, s.collection, s.image,
                    (s.details && s.details.chromasCount) || 0,
                    (s.details && s.details.levelsCount) || 0,
                    s.tags || []
                ]
            );
        }
        await client.query('COMMIT');

        const { rows } = await client.query('SELECT COUNT(*) AS total FROM skins');
        console.log(`Imported ${rows[0].total} skins into Neon.`);
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
        await pool.end();
    }
}

main().catch(err => { console.error('Import failed:', err.message); process.exit(1); });
