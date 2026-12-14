// Only logged-in users may create, update or delete.
function requireLogin(req, res, next) {
    if (req.session && req.session.user) return next();
    if (req.path.startsWith('/api/')) {
        return res.status(401).json({ success: false, message: 'Please log in first (POST /api/login).' });
    }
    res.redirect('/login');
}

module.exports = { requireLogin };
