-- ValoSkin Shop - skins table for Neon PostgreSQL
CREATE TABLE IF NOT EXISTS skins (
    id            SERIAL PRIMARY KEY,
    uuid          TEXT UNIQUE,                 -- original id from the Valorant API (NULL for skins added by hand)
    name          TEXT NOT NULL,
    weapon        TEXT NOT NULL,
    category      TEXT NOT NULL,
    tier          TEXT NOT NULL,
    price         INTEGER NOT NULL DEFAULT 0 CHECK (price >= 0),
    collection    TEXT NOT NULL,
    image         TEXT NOT NULL DEFAULT '',
    chromas_count INTEGER NOT NULL DEFAULT 0 CHECK (chromas_count >= 0),
    levels_count  INTEGER NOT NULL DEFAULT 0 CHECK (levels_count >= 0),
    tags          TEXT[] NOT NULL DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS idx_skins_weapon ON skins (weapon);
CREATE INDEX IF NOT EXISTS idx_skins_tier ON skins (tier);
