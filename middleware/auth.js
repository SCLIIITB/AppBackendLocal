const jwt = require('jsonwebtoken');

// Reads the JWT from "Authorization: Bearer <token>" (preferred) or from
// req.body.token (older clients), verifies it, and sets req.userId and req.role
// ('admin' for the fixed admin login, otherwise 'user').
function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ')
    ? header.slice(7)
    : (req.body && typeof req.body.token === 'string' ? req.body.token : null);

  if (!token) {
    return res.status(401).json({ success: false, message: 'Authentication required' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET_KEY);
    req.userId = decoded._id;
    req.role = decoded.role === 'admin' ? 'admin' : 'user';
    return next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Invalid or expired token' });
  }
}

// Like requireAuth, but only lets the admin through.
function requireAdmin(req, res, next) {
  requireAuth(req, res, () => {
    if (req.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access only' });
    }
    return next();
  });
}

module.exports = requireAuth;
module.exports.requireAuth = requireAuth;
module.exports.requireAdmin = requireAdmin;
