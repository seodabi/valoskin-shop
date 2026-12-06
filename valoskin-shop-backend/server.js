const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// ---------- Setup ----------
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));

// Needed so req.body works for HTML form posts and JSON requests (Postman)
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// ---------- Local dataset ----------
// All routes use the prepared local file (data/skins.json), not the external API.
const DATA_FILE = path.join(__dirname, 'data', 'skins.json');
let skins = [];

try {
    skins = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    console.log(`Loaded ${skins.length} skins from data/skins.json`);
} catch (err) {
    console.error('Could not load data/skins.json:', err.message);
}

// Shared search logic (used by both POST /search and GET /api/search)
function searchSkins(keyword) {
    const term = keyword.toLowerCase();
    return skins.filter(skin =>
        skin.name.toLowerCase().includes(term) ||
        skin.weapon.toLowerCase().includes(term) ||
        skin.collection.toLowerCase().includes(term) ||
        skin.tier.toLowerCase().includes(term) ||
        skin.category.toLowerCase().includes(term) ||
        (skin.tags || []).some(tag => tag.toLowerCase().includes(term))
    );
}

// Basic validation for a search keyword. Returns an error message or null.
function validateKeyword(keyword) {
    if (typeof keyword !== 'string' || keyword.trim() === '') {
        return 'Please enter a keyword to search.';
    }
    if (keyword.trim().length < 2) {
        return 'Keyword must be at least 2 characters long.';
    }
    if (keyword.trim().length > 50) {
        return 'Keyword must be 50 characters or fewer.';
    }
    return null;
}

// ---------- HTML (EJS) routes ----------
app.get('/', (req, res) => {
    res.render('index', { title: 'ValoSkin Shop - Home', total: skins.length });
});

app.get('/skins', (req, res) => {
    res.render('skins', { title: 'Skins Catalog', skins });
});

// Show the empty search form
app.get('/search', (req, res) => {
    res.render('search', {
        title: 'Search Skins',
        searched: false,
        searchTerm: '',
        error: null,
        skins: []
    });
});

// Process the search form (POST, reads req.body)
app.post('/search', (req, res) => {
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
        skins: searchSkins(searchTerm)
    });
});

// ---------- JSON API routes ----------
app.get('/api/skins', (req, res) => {
    res.json({ success: true, count: skins.length, data: skins });
});

// NOTE: this must be defined before /api/skins/:id style catch-alls
app.get('/api/search', (req, res) => {
    const keyword = req.query.keyword;
    const error = validateKeyword(keyword);

    if (error) {
        return res.status(400).json({ success: false, message: error });
    }

    const results = searchSkins(keyword.trim());
    if (results.length === 0) {
        return res.json({
            success: true,
            count: 0,
            message: `No skins found matching "${keyword.trim()}".`,
            data: []
        });
    }
    res.json({ success: true, count: results.length, data: results });
});

app.get('/api/skins/:id', (req, res) => {
    const skin = skins.find(s => s.id === req.params.id);
    if (!skin) {
        return res.status(404).json({ success: false, message: 'Skin not found' });
    }
    res.json({ success: true, data: skin });
});

// ---------- 404 + error handling ----------
app.use((req, res) => {
    if (req.path.startsWith('/api/')) {
        return res.status(404).json({ success: false, message: 'Route not found' });
    }
    res.status(404).render('404', { title: 'Page Not Found' });
});

app.use((err, req, res, next) => {
    console.error(err);
    if (req.path.startsWith('/api/')) {
        return res.status(500).json({ success: false, message: 'Server error' });
    }
    res.status(500).send('Something went wrong on the server.');
});

app.listen(PORT, () => {
    console.log(`Server is running at http://localhost:${PORT}`);
});
