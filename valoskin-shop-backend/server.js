require('dotenv').config();
const express = require('express');
const path = require('path');
const session = require('express-session');
const PgSession = require('connect-pg-simple')(session);
const { Pool } = require('pg');

const sequelize = require('./db');
const Skin = require('./models/skinModel'); // data functions built on the Sequelize Skin model
const User = require('./models/User');
const { PRICES, CATEGORIES } = require('./lib/pricing');
const { TIERS, validateKeyword, parseId, validateSkin, formToSkin, match } = require('./lib/validation');
const { requireLogin } = require('./lib/auth');
const helmet = require('helmet');

const app = express();
const PORT = process.env.PORT || 3000;
const isProduction = process.env.NODE_ENV === 'production';

if (!process.env.SESSION_SECRET) {
    throw new Error('SESSION_SECRET is missing. Add it to your .env file or to the hosting Environment Variables.');
}

// ---------- Setup ----------
app.engine('ejs', require('ejs').__express); // explicit require so Vercel includes EJS
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('trust proxy', 1);  
  app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https://media.valorant-api.com"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"]
    }
  }
}));               // Vercel/Render sit in front of the app (needed for secure cookies)
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true })); // HTML form posts -> req.body
app.use(express.json());                         // JSON bodies (Postman)

// Sessions are stored in PostgreSQL, so a login still works on serverless hosting
app.use(session({
    store: new PgSession({
        pool: new Pool({ connectionString: process.env.DATABASE_URL, ssl: sequelize.sslOption })
    }),
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,          // page scripts cannot read the cookie
        sameSite: 'lax',         // other websites cannot submit our forms with your cookie
        secure: isProduction,    // HTTPS only on the live site
        maxAge: 1000 * 60 * 60   // 1 hour
    }
}));

// Make these available in every EJS page
app.use((req, res, next) => {
    res.locals.user = req.session.user || null;
    res.locals.path = req.path;
    next();
});

// Express 4 does not catch errors in async routes by itself, so wrap them.
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Start a fresh session after login (prevents session fixation)
const startSession = (req, user) => new Promise((resolve, reject) => {
    req.session.regenerate(err => {
        if (err) return reject(err);
        req.session.user = user;
        req.session.save(saveErr => (saveErr ? reject(saveErr) : resolve()));
    });
});

const endSession = req => new Promise((resolve, reject) => {
    req.session.destroy(err => (err ? reject(err) : resolve()));
});

const errorPage = (res, status, message) => res.status(status).render('error', { title: 'Error', status, message });

function renderSkinForm(res, status, { skin, errors = [], id = null }) {
    res.status(status).render('skin-form', {
        title: id ? 'Edit Skin' : 'Add Skin',
        action: id ? `/skins/${id}/edit` : '/skins',
        skin, errors, CATEGORIES, TIERS, PRICES
    });
}

// Finds the skin for an HTML page, or sends the right error page and returns null
async function findForPage(req, res) {
    const id = parseId(req.params.id);
    if (!id) { errorPage(res, 400, 'Skin id must be a positive whole number.'); return null; }
    const skin = await Skin.getById(id);
    if (!skin) { errorPage(res, 404, 'Skin not found'); return null; }
    return skin;
}

// ---------- HTML (EJS) routes ----------
app.get('/', wrap(async (req, res) => {
    res.render('index', { title: 'ValoSkin Shop - Home', total: await Skin.count() });
}));

// Catalog, with optional filters: /skins?category=Rifle&tier=Premium
app.get('/skins', wrap(async (req, res) => {
    const category = match(CATEGORIES, req.query.category) || '';
    const tier = match(TIERS, req.query.tier) || '';
    res.render('skins', {
        title: 'Skins Catalog',
        skins: await Skin.getAll({ category, tier }),
        category, tier, CATEGORIES, TIERS
    });
}));

app.get('/search', (req, res) => {
    res.render('search', { title: 'Search Skins', searched: false, searchTerm: '', error: null, skins: [] });
});

// Search form (POST, reads req.body)
app.post('/search', wrap(async (req, res) => {
    const keyword = req.body && req.body.keyword;
    const error = validateKeyword(keyword);
    const searchTerm = typeof keyword === 'string' ? keyword.trim() : '';

    res.status(error ? 400 : 200).render('search', {
        title: 'Search Skins',
        searched: !error,
        searchTerm,
        error,
        skins: error ? [] : await Skin.search(searchTerm)
    });
}));

// Login / logout
app.get('/login', (req, res) => {
    res.render('login', { title: 'Log In', error: null, username: '' });
});

app.post('/login', wrap(async (req, res) => {
    const { username, password } = req.body || {};
    const user = await User.verify(username, password);
    if (!user) {
        return res.status(401).render('login', {
            title: 'Log In',
            error: 'Wrong username or password.',
            username: typeof username === 'string' ? username : ''
        });
    }
    await startSession(req, user);
    res.redirect('/skins');
}));

app.post('/logout', wrap(async (req, res) => {
    await endSession(req);
    res.clearCookie('connect.sid');
    res.redirect('/');
}));

// CREATE (form) - "/skins/new" must be logged in
app.get('/skins/new', requireLogin, (req, res) => {
    renderSkinForm(res, 200, { skin: {} });
});

app.post('/skins', requireLogin, wrap(async (req, res) => {
    const input = formToSkin(req.body);
    const { errors, value } = validateSkin(input);
    if (errors.length) return renderSkinForm(res, 400, { skin: req.body, errors });

    await Skin.create(value);
    res.redirect('/skins');
}));

// UPDATE (form). HTML forms can only send GET and POST, so we use POST here.
app.get('/skins/:id/edit', requireLogin, wrap(async (req, res) => {
    const skin = await findForPage(req, res);
    if (!skin) return;
    renderSkinForm(res, 200, {
        id: skin.id,
        skin: { ...skin, ...skin.details, tags: skin.tags.join(', ') }
    });
}));

app.post('/skins/:id/edit', requireLogin, wrap(async (req, res) => {
    const found = await findForPage(req, res);
    if (!found) return;

    const { errors, value } = validateSkin(formToSkin(req.body));
    if (errors.length) return renderSkinForm(res, 400, { id: found.id, skin: req.body, errors });

    await Skin.update(found.id, value);
    res.redirect('/skins');
}));

// DELETE (confirmation page, then POST)
app.get('/skins/:id/delete', requireLogin, wrap(async (req, res) => {
    const skin = await findForPage(req, res);
    if (!skin) return;
    res.render('delete', { title: 'Delete Skin', skin });
}));

app.post('/skins/:id/delete', requireLogin, wrap(async (req, res) => {
    const skin = await findForPage(req, res);
    if (!skin) return;
    await Skin.remove(skin.id);
    res.redirect('/skins');
}));

// ---------- JSON API routes ----------
app.post('/api/login', wrap(async (req, res) => {
    const { username, password } = req.body || {};
    const user = await User.verify(username, password);
    if (!user) return res.status(401).json({ success: false, message: 'Wrong username or password.' });
    await startSession(req, user);
    res.json({ success: true, message: 'Logged in' });
}));

app.post('/api/logout', wrap(async (req, res) => {
    await endSession(req);
    res.clearCookie('connect.sid');
    res.json({ success: true, message: 'Logged out' });
}));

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
app.post('/api/skins', requireLogin, wrap(async (req, res) => {
    const { errors, value } = validateSkin(req.body);
    if (errors.length) return res.status(400).json({ success: false, message: 'Validation failed', errors });

    const skin = await Skin.create(value);
    res.status(201).json({ success: true, message: 'Skin created', data: skin });
}));

// UPDATE (replaces the skin's fields; send all required fields)
app.put('/api/skins/:id', requireLogin, wrap(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: 'Skin id must be a positive whole number.' });

    const { errors, value } = validateSkin(req.body);
    if (errors.length) return res.status(400).json({ success: false, message: 'Validation failed', errors });

    const skin = await Skin.update(id, value);
    if (!skin) return res.status(404).json({ success: false, message: 'Skin not found' });
    res.json({ success: true, message: 'Skin updated', data: skin });
}));

// DELETE
app.delete('/api/skins/:id', requireLogin, wrap(async (req, res) => {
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
    res.locals.user = res.locals.user || null; // the error may happen before the session loads
    res.locals.path = req.path;
    errorPage(res, 500, 'Something went wrong on the server.');
});

// Run directly ("npm start", Render): check the database, then listen.
// Loaded by Vercel: it only needs the exported app.
if (require.main === module) {
    sequelize.authenticate()
        .then(() => {
            console.log('Connected to Neon PostgreSQL (Sequelize)');
            app.listen(PORT, () => console.log(`Server is running at http://localhost:${PORT}`));
        })
        .catch(err => {
            console.error('Could not connect to the database:', err.message);
            process.exit(1);
        });
}

module.exports = app;
