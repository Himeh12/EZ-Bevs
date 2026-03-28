const jwt = require('jsonwebtoken');
const { query } = require('../config/database');

/**
 * Verify JWT and attach the decoded user to req.user.
 * Expects: Authorization: Bearer <token>
 */
async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'No authorization token provided.' });
    }

    const token = authHeader.split(' ')[1];
    let decoded;

    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return res.status(401).json({ error: 'Token expired. Please log in again.' });
      }
      return res.status(401).json({ error: 'Invalid token.' });
    }

    // Fetch fresh user record to ensure account is still active
    const result = await query(
      'SELECT id, email, first_name, last_name, role, is_active, age_verified, stripe_customer_id FROM users WHERE id = $1',
      [decoded.userId]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'User not found.' });
    }

    const user = result.rows[0];

    if (!user.is_active) {
      return res.status(401).json({ error: 'Account is deactivated.' });
    }

    req.user = user;
    next();
  } catch (err) {
    console.error('Auth middleware error:', err);
    next(err);
  }
}

/**
 * Middleware factory: require the authenticated user to be a venue admin for
 * the venue specified by req.params.venueId (or req.body.venue_id).
 * Platform admins (role === 'admin') pass through automatically.
 */
async function requireVenueAdmin(req, res, next) {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    // Platform admins can manage any venue
    if (req.user.role === 'admin') {
      return next();
    }

    const venueId = req.params.venueId || req.params.id || req.body.venue_id;
    if (!venueId) {
      return res.status(400).json({ error: 'Venue ID is required.' });
    }

    const result = await query(
      'SELECT 1 FROM venue_admins WHERE user_id = $1 AND venue_id = $2',
      [req.user.id, venueId]
    );

    if (result.rows.length === 0) {
      return res.status(403).json({ error: 'You do not have admin access to this venue.' });
    }

    next();
  } catch (err) {
    console.error('requireVenueAdmin error:', err);
    next(err);
  }
}

/**
 * Require the user to have the platform 'admin' role.
 */
function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Platform admin access required.' });
  }
  next();
}

module.exports = { requireAuth, requireVenueAdmin, requireAdmin };
