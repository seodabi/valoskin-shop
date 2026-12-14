// Phase 3 database upgrade. SAFE to run on the live database: it does not delete any skins.
//   npm run setup-db
// 1. adds the price column  2. fills empty prices by category
// 3. creates the users and session tables  4. creates/updates the admin login from .env
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const sequelize = require('../db');
const User = require('../models/User');
const { PRICES } = require('../lib/pricing');

async function main() {
    const username = (process.env.ADMIN_USERNAME || '').trim();
    const password = process.env.ADMIN_PASSWORD || '';
    if (!username || password.length < 8) {
        throw new Error('Put ADMIN_USERNAME and ADMIN_PASSWORD (8+ characters) in your .env file.');
    }

    await sequelize.transaction(async (transaction) => {
        const run = (sql, replacements) => sequelize.query(sql, { transaction, replacements });

        await run('ALTER TABLE skins ADD COLUMN IF NOT EXISTS price INTEGER NOT NULL DEFAULT 0 CHECK (price >= 0)');
        for (const [category, price] of Object.entries(PRICES)) {
            await run('UPDATE skins SET price = ? WHERE category = ? AND price = 0', [price, category]);
        }
        await run(fs.readFileSync(path.join(__dirname, '..', 'sql', 'auth.sql'), 'utf8'));

        const passwordHash = await bcrypt.hash(password, 12);
        await User.upsert({ username, passwordHash }, { transaction, conflictFields: ['username'] });
    });

    console.log(`Database ready. Admin user "${username}" saved.`);
    await sequelize.close();
}

main().catch(err => { console.error('Setup failed:', err.message); process.exit(1); });
