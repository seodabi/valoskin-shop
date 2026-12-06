require('dotenv').config();
const express = require('express');
const path = require('path');
const sequelize = require('./db');
const Skin = require('./models/skinModel'); // data functions built on the Sequelize Skin model

const app = express();
const PORT = process.env.PORT || 3000;

if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is missing. Add it to your .env file (local) or Render Environment settings.');
    process.exit(1);
}

// ---------- Setup ----------
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true })); // HTML form posts -> req.body
app.use(express.json());                         // JSON bodies (Postman)

// Express 4 does not catch errors in async routes by itself, so wrap them.
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// ---------- Validation helpers ----------
const TIERS = ['Select', 'Deluxe', 'Premium', 'Exclusive', 'Ultra'];

// Search keyword: required, 2-50 characters. Returns an error message or null.
function validateKeyword(keyword) {
    if (typeof keyword !== 'string' || keyword.trim() === '') return 'Please enter a keyword to search.';
    if (keyword.trim().length < 2) return 'Keyword must be at least 2 characters long.';
    if (keyword.trim().length > 50) return 'Keyword must be 50 characters or fewer.';
    return null;
}

// :id in the URL must be a positive whole number
function parseId(value) {
    return /^\d+$/.test(value) && Number(value) > 0 && Number(value) <= 2147483647 ? Number(value) : null;
}

// Validates the body for POST / PUT. Returns { errors, value }.
function validateSkin(body) {
    const errors = [];
    const b = body || {};
    const value = {};

    ['name', 'weapon', 'category', 'collection'].forEach(field => {
        const v = typeof b[field] === 'string' ? b[field].trim() : '';
        if (!v) errors.push(`${field} is required.`);
        else if (v.length > 100) errors.push(`${field} must be 100 characters or fewer.`);
        value[field] = v;
    });

    const tier = typeof b.tier === 'string' ? b.tier.trim() : '';
    const matchedTier = TIERS.find(t => t.toLowerCase() === tier.toLowerCase());
    if (!matchedTier) errors.push(`tier must be one of: ${TIERS.join(', ')}.`);
    value.tier = matchedTier || tier;

    if (b.image === undefined || b.image === null || b.image === '') {
        value.image = '';
    } else if (typeof b.image !== 'string' || b.image.length > 500) {
        errors.push('image must be text of 500 characters or fewer.');
    } else {
        value.image = b.image.trim();
    }

    const details = b.details && typeof b.details === 'object' ? b.details : {};
    ['chromasCount', 'levelsCount'].forEach(key => {
        const raw = details[key] !== undefined ? details[key] : (b[key] !== undefined ? b[key] : 0);
        if (!Number.isInteger(raw) || raw < 0) {
            errors.push(`${key} must be a whole number of 0 or more.`);
            value[key] = 0;
        } else {
            value[key] = raw;
        }
    });

    if (b.tags === undefined || b.tags === null) {
        value.tags = [];
    } else if (!Array.isArray(b.tags) || b.tags.some(t => typeof t !== 'string')) {
        errors.push('tags must be a list of text values.');
        value.tags = [];
    } else {
        value.tags = b.tags.map(t => t.trim().toLowerCase()).filter(Boolean);
    }

    return { errors, value };
}

// ---------- HTML (EJS) routes ----------
app.get('/', wrap(async (req, res) => {
    res.render('index', { title: 'ValoSkin Shop - Home', total: await Skin.count() });
}));

app.get('/skins', wrap(async (req, res) => {
    res.render('skins', { title: 'Skins Catalog', skins: await Skin.getAll() });
}));

app.get('/search', (req, res) => {
    res.render('search', { title: 'Search Skins', searched: false, searchTerm: '', error: null, skins: [] });
});

// Search form (POST, reads req.body)
app.post('/search', wrap(async (req, res) => {
    const keyword = req.body && req.body.keyword;
    const error = validateKeyword(keyword);

    if (error) {
        return res.status(400).render('search', {
            title: 'Search Skins',
            searched: false,
            searchTerm: typeof keyword === 'string' ? keyword : '',
            error,
            skins: []
        });
    }

    const searchTerm = keyword.trim();
    res.render('search', {
        title: 'Search Skins',
        searched: true,
        searchTerm,
        error: null,
        skins: await Skin.search(searchTerm)
    });
}));

// ---------- JSON API routes ----------
// READ all
app.get('/api/skins', wrap(async (req, res) => {
    const skins = await Skin.getAll();
    res.json({ success: true, count: skins.length, data: skins });
}));

// SEARCH (defined before /api/skins/:id)
app.get('/api/search', wrap(async (req, res) => {
    const keyword = req.query.keyword;
    const error = validateKeyword(keyword);
    if (error) return res.status(400).json({ success: false, message: error });

    const results = await Skin.search(keyword.trim());
    if (results.length === 0) {
        return res.json({ success: true, count: 0, message: `No skins found matching "${keyword.trim()}".`, data: [] });
    }
    res.json({ success: true, count: results.length, data: results });
}));

// READ one
app.get('/api/skins/:id', wrap(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: 'Skin id must be a positive whole number.' });

    const skin = await Skin.getById(id);
    if (!skin) return res.status(404).json({ success: false, message: 'Skin not found' });
    res.json({ success: true, data: skin });
}));

// CREATE
app.post('/api/skins', wrap(async (req, res) => {
    const { errors, value } = validateSkin(req.body);
    if (errors.length) return res.status(400).json({ success: false, message: 'Validation failed', errors });

    const skin = await Skin.create(value);
    res.status(201).json({ success: true, message: 'Skin created', data: skin });
}));

// UPDATE (replaces the skin's fields; send all required fields)
app.put('/api/skins/:id', wrap(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: 'Skin id must be a positive whole number.' });

    const { errors, value } = validateSkin(req.body);
    if (errors.length) return res.status(400).json({ success: false, message: 'Validation failed', errors });

    const skin = await Skin.update(id, value);
    if (!skin) return res.status(404).json({ success: false, message: 'Skin not found' });
    res.json({ success: true, message: 'Skin updated', data: skin });
}));

// DELETE
app.delete('/api/skins/:id', wrap(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: 'Skin id must be a positive whole number.' });

    const skin = await Skin.remove(id);
    if (!skin) return res.status(404).json({ success: false, message: 'Skin not found' });
    res.json({ success: true, message: 'Skin deleted', data: skin });
}));

// ---------- 404 + error handling ----------
app.use((req, res) => {
    if (req.path.startsWith('/api/')) {
        return res.status(404).json({ success: false, message: 'Route not found' });
    }
    res.status(404).render('404', { title: 'Page Not Found' });
});

app.use((err, req, res, next) => {
    // bad JSON typed into Postman
    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({ success: false, message: 'Invalid JSON in request body.' });
    }
    console.error(err);
    if (req.path.startsWith('/api/')) {
        return res.status(500).json({ success: false, message: 'Server error' });
    }
    res.status(500).send('Something went wrong on the server.');
});

// Check the Neon connection first, then start the server
sequelize.authenticate()
    .then(() => {
        console.log('Connected to Neon PostgreSQL (Sequelize)');
        app.listen(PORT, () => {
            console.log(`Server is running at http://localhost:${PORT}`);
        });
    })
    .catch(err => {
        console.error('Could not connect to the database:', err.message);
        process.exit(1);
    });
