const { PRICES, CATEGORIES } = require('./pricing');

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

// Case-insensitive match against a list of allowed values
function match(list, value) {
    const v = typeof value === 'string' ? value.trim().toLowerCase() : '';
    return list.find(item => item.toLowerCase() === v);
}

// Validates the data for create / update (JSON API and HTML forms). Returns { errors, value }.
function validateSkin(body) {
    const errors = [];
    const b = body || {};
    const value = {};

    ['name', 'weapon', 'collection'].forEach(field => {
        const v = typeof b[field] === 'string' ? b[field].trim() : '';
        if (!v) errors.push(`${field} is required.`);
        else if (v.length > 100) errors.push(`${field} must be 100 characters or fewer.`);
        value[field] = v;
    });

    value.category = match(CATEGORIES, b.category);
    if (!value.category) errors.push(`category must be one of: ${CATEGORIES.join(', ')}.`);

    value.tier = match(TIERS, b.tier);
    if (!value.tier) errors.push(`tier must be one of: ${TIERS.join(', ')}.`);

    // price is optional: when left empty we use the price of the category
    if (b.price === undefined || b.price === null || b.price === '') {
        value.price = PRICES[value.category] || 0;
    } else if (!Number.isInteger(b.price) || b.price < 0 || b.price > 100000) {
        errors.push('price must be a whole number from 0 to 100000.');
    } else {
        value.price = b.price;
    }

    if (b.image === undefined || b.image === null || b.image === '') {
        value.image = '';
    } else if (typeof b.image !== 'string' || b.image.length > 500 || !/^https?:\/\//i.test(b.image.trim())) {
        errors.push('image must be an http(s) link of 500 characters or fewer.');
    } else {
        value.image = b.image.trim();
    }

    const details = b.details && typeof b.details === 'object' ? b.details : {};
    ['chromasCount', 'levelsCount'].forEach(key => {
        const raw = details[key] !== undefined ? details[key] : (b[key] !== undefined ? b[key] : 0);
        if (!Number.isInteger(raw) || raw < 0 || raw > 100) {
            errors.push(`${key} must be a whole number from 0 to 100.`);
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

// HTML forms send everything as text. Convert it to the same types the JSON API uses.
function formToSkin(body) {
    const b = body || {};
    const toNumber = v => (typeof v === 'string' && /^\d+$/.test(v.trim()) ? Number(v.trim()) : v);
    return {
        ...b,
        price: toNumber(b.price),
        chromasCount: b.chromasCount === '' ? 0 : toNumber(b.chromasCount),
        levelsCount: b.levelsCount === '' ? 0 : toNumber(b.levelsCount),
        tags: typeof b.tags === 'string' ? b.tags.split(',') : []
    };
}

module.exports = { TIERS, validateKeyword, parseId, validateSkin, formToSkin, match };
