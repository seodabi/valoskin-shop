// Builds data/skins.json from the official Valorant API (https://valorant-api.com).
// Run ONCE on your own computer:   node scripts/buildDataset.js
// The server itself never calls the API; it only reads the generated local file.

const fs = require('fs');
const path = require('path');

const API = 'https://valorant-api.com/v1';
const TARGET = 180;                       // required range is 150-200
const OUT_FILE = path.join(__dirname, '..', 'data', 'skins.json');

async function get(endpoint) {
    const res = await fetch(`${API}${endpoint}`);
    if (!res.ok) throw new Error(`${endpoint} failed with status ${res.status}`);
    const json = await res.json();
    return json.data;
}

// Pure function (no network) so the mapping can be tested with sample data.
function buildSkins(weapons, tiers, themes, target = TARGET) {
    // Look-up tables: uuid -> real name from the source data
    const tierName = {};
    tiers.forEach(t => { tierName[t.uuid] = t.displayName.replace(/ Edition$/i, ''); });

    const themeName = {};
    themes.forEach(t => { themeName[t.uuid] = t.displayName; });

    const candidates = [];
    weapons.forEach(weapon => {
        const category = (weapon.category || '').replace('EEquippableCategory::', '');
        (weapon.skins || []).forEach(skin => {
            const name = skin.displayName || '';
            const tier = tierName[skin.contentTierUuid];
            const collection = themeName[skin.themeUuid];

            // Skip default/standard skins and anything without real tier + collection data
            if (/^standard /i.test(name) || /^random favorite/i.test(name)) return;
            if (!tier || !collection || /^standard$/i.test(collection)) return;

            const image = skin.displayIcon
                || (skin.levels && skin.levels[0] && skin.levels[0].displayIcon)
                || (skin.chromas && skin.chromas[0] && skin.chromas[0].fullRender);
            if (!image) return;

            candidates.push({
                uuid: skin.uuid,
                name,
                weapon: weapon.displayName,
                category,
                tier,
                collection,
                image,
                details: {
                    chromasCount: skin.chromas ? skin.chromas.length : 0,
                    levelsCount: skin.levels ? skin.levels.length : 0
                },
                tags: [...new Set([weapon.displayName, collection, tier, category].map(t => t.toLowerCase()))]
            });
        });
    });

    // Pick `target` records spread evenly across the list so weapons/tiers are mixed
    candidates.sort((a, b) => a.weapon.localeCompare(b.weapon) || a.name.localeCompare(b.name));
    let picked = candidates;
    if (candidates.length > target) {
        const step = candidates.length / target;
        picked = Array.from({ length: target }, (_, i) => candidates[Math.floor(i * step)]);
    }

    return picked.map((s, i) => ({ id: `skin-${String(i + 1).padStart(3, '0')}`, ...s }));
}

async function main() {
    console.log('Fetching weapons, tiers and themes from valorant-api.com ...');
    const [weapons, tiers, themes] = await Promise.all([
        get('/weapons'),
        get('/contenttiers'),
        get('/themes')
    ]);

    const result = buildSkins(weapons, tiers, themes);
    fs.writeFileSync(OUT_FILE, JSON.stringify(result, null, 2));

    const count = (key) => result.reduce((acc, s) => (acc[s[key]] = (acc[s[key]] || 0) + 1, acc), {});
    console.log(`Saved ${result.length} skins to data/skins.json`);
    console.log('By tier:', count('tier'));
    console.log('By weapon:', count('weapon'));
}

if (require.main === module) {
    main().catch(err => { console.error(err.message); process.exit(1); });
}

module.exports = { buildSkins };
