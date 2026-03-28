const { query } = require('../config/database');

/**
 * Middleware: verify the authenticated user has an active subscription.
 * Must be used AFTER requireAuth.
 *
 * Returns 403 with a descriptive message if:
 *   - No subscription row exists
 *   - Subscription status is not 'active' or 'trialing'
 *   - Subscription period has expired
 */
async function requireSubscription(req, res, next) {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    const result = await query(
      `SELECT id, status, current_period_end, cancel_at_period_end
       FROM subscriptions
       WHERE user_id = $1
         AND status IN ('active', 'trialing')
         AND current_period_end > NOW()
       ORDER BY current_period_end DESC
       LIMIT 1`,
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(403).json({
        error: 'Active subscription required.',
        message: 'You need an active EZ-Bevs subscription to access deals. Visit /subscribe to get started.',
        code: 'SUBSCRIPTION_REQUIRED',
      });
    }

    // Attach subscription info to request for downstream use
    req.subscription = result.rows[0];
    next();
  } catch (err) {
    console.error('requireSubscription error:', err);
    next(err);
  }
}

module.exports = { requireSubscription };
