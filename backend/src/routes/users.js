const express = require('express');
const Joi = require('joi');
const { query } = require('../config/database');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// ─── Validation ───────────────────────────────────────────────────────────────

const updateProfileSchema = Joi.object({
  first_name: Joi.string().min(1).max(100),
  last_name: Joi.string().min(1).max(100),
  // Email changes require re-verification; omit from patch for now
}).min(1);

// ─── GET /api/users/me ────────────────────────────────────────────────────────

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const result = await query(
      `SELECT id, email, first_name, last_name, date_of_birth, age_verified, age_verified_at,
              age_verification_provider, role, is_active, created_at, updated_at
       FROM users
       WHERE id = $1`,
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }

    res.json({ user: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

// ─── PATCH /api/users/me ──────────────────────────────────────────────────────

router.patch('/me', requireAuth, async (req, res, next) => {
  try {
    const { error, value } = updateProfileSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const fields = [];
    const params = [];
    let paramIndex = 1;

    if (value.first_name !== undefined) {
      fields.push(`first_name = $${paramIndex++}`);
      params.push(value.first_name);
    }
    if (value.last_name !== undefined) {
      fields.push(`last_name = $${paramIndex++}`);
      params.push(value.last_name);
    }

    if (fields.length === 0) {
      return res.status(400).json({ error: 'No valid fields to update.' });
    }

    params.push(req.user.id);
    const result = await query(
      `UPDATE users SET ${fields.join(', ')} WHERE id = $${paramIndex}
       RETURNING id, email, first_name, last_name, role, age_verified, updated_at`,
      params
    );

    res.json({ user: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/users/me/subscription ──────────────────────────────────────────

router.get('/me/subscription', requireAuth, async (req, res, next) => {
  try {
    const result = await query(
      `SELECT id, stripe_subscription_id, stripe_price_id, status,
              current_period_start, current_period_end, cancel_at_period_end, created_at
       FROM subscriptions
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 1`,
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.json({ subscription: null });
    }

    const sub = result.rows[0];
    const isActive = sub.status === 'active' || sub.status === 'trialing';
    const periodEndDate = new Date(sub.current_period_end);
    const isExpired = periodEndDate < new Date();

    res.json({
      subscription: {
        ...sub,
        is_active: isActive && !isExpired,
      },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
