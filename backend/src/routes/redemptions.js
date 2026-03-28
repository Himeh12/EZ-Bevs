const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { query } = require('../config/database');
const { requireAuth } = require('../middleware/auth');
const { requireSubscription } = require('../middleware/requireSubscription');
const { MAX_DAILY_REDEMPTIONS_PER_USER, REDEMPTION_BLACKOUT_START, REDEMPTION_BLACKOUT_END } = require('../config/compliance');

const router = express.Router();

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Check if current time falls within the redemption blackout window.
 * REDEMPTION_BLACKOUT_START = '02:00', REDEMPTION_BLACKOUT_END = '06:00'
 * Note: State laws vary; this is a sensible default.
 */
function isBlackoutPeriod() {
  const now = new Date();
  const hours = now.getHours();
  const minutes = now.getMinutes();
  const currentMinutes = hours * 60 + minutes;

  const [startH, startM] = REDEMPTION_BLACKOUT_START.split(':').map(Number);
  const [endH, endM] = REDEMPTION_BLACKOUT_END.split(':').map(Number);
  const blackoutStart = startH * 60 + startM;
  const blackoutEnd = endH * 60 + endM;

  return currentMinutes >= blackoutStart && currentMinutes < blackoutEnd;
}

/**
 * Check if a deal is valid on the current day and time.
 */
function isDealValidNow(deal) {
  const now = new Date();
  const dayOfWeek = now.getDay(); // 0=Sunday, 6=Saturday

  const validDays = Array.isArray(deal.valid_days)
    ? deal.valid_days
    : JSON.parse(deal.valid_days);

  if (!validDays.includes(dayOfWeek)) return false;

  if (deal.valid_start_time && deal.valid_end_time) {
    const currentTime = now.toTimeString().slice(0, 5); // HH:MM
    if (currentTime < deal.valid_start_time || currentTime > deal.valid_end_time) return false;
  }

  return true;
}

// ─── POST /api/redemptions/generate ──────────────────────────────────────────
// Generate a QR token for a specific deal

router.post('/generate', requireAuth, requireSubscription, async (req, res, next) => {
  try {
    const { deal_id } = req.body;

    if (!deal_id) {
      return res.status(400).json({ error: 'deal_id is required.' });
    }

    // Enforce blackout window
    if (isBlackoutPeriod()) {
      return res.status(403).json({
        error: `Deal redemptions are not available between ${REDEMPTION_BLACKOUT_START} and ${REDEMPTION_BLACKOUT_END}.`,
        code: 'BLACKOUT_PERIOD',
      });
    }

    // Fetch the deal
    const dealResult = await query(
      `SELECT d.*, v.is_active AS venue_active
       FROM deals d
       JOIN venues v ON v.id = d.venue_id
       WHERE d.id = $1`,
      [deal_id]
    );

    if (dealResult.rows.length === 0) {
      return res.status(404).json({ error: 'Deal not found.' });
    }

    const deal = dealResult.rows[0];

    if (!deal.is_active || !deal.venue_active) {
      return res.status(400).json({ error: 'This deal is no longer available.' });
    }

    if (!isDealValidNow(deal)) {
      return res.status(400).json({
        error: 'This deal is not valid at the current time or day.',
        code: 'DEAL_NOT_VALID_NOW',
      });
    }

    // Enforce daily redemption limit per user
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const dailyCount = await query(
      `SELECT COUNT(*) AS count
       FROM redemptions
       WHERE user_id = $1
         AND created_at >= $2
         AND status IN ('pending', 'redeemed')`,
      [req.user.id, todayStart.toISOString()]
    );

    const count = parseInt(dailyCount.rows[0].count, 10);
    if (count >= MAX_DAILY_REDEMPTIONS_PER_USER) {
      return res.status(429).json({
        error: `You have reached the maximum of ${MAX_DAILY_REDEMPTIONS_PER_USER} deal redemptions per day.`,
        code: 'DAILY_LIMIT_REACHED',
      });
    }

    // Expire any pending tokens for this deal by this user (avoid token hoarding)
    await query(
      `UPDATE redemptions
       SET status = 'expired'
       WHERE user_id = $1 AND deal_id = $2 AND status = 'pending'`,
      [req.user.id, deal_id]
    );

    // Generate new token
    const qrToken = uuidv4();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

    const result = await query(
      `INSERT INTO redemptions (user_id, deal_id, venue_id, qr_token, status, expires_at)
       VALUES ($1, $2, $3, $4, 'pending', $5)
       RETURNING id, qr_token, expires_at, status, created_at`,
      [req.user.id, deal_id, deal.venue_id, qrToken, expiresAt.toISOString()]
    );

    const redemption = result.rows[0];

    res.status(201).json({
      redemption_id: redemption.id,
      qr_token: redemption.qr_token,
      expires_at: redemption.expires_at,
      deal: {
        id: deal.id,
        name: deal.name,
        description: deal.description,
        deal_type: deal.deal_type,
        drink_category: deal.drink_category,
        venue_id: deal.venue_id,
      },
      instructions: 'Show this QR code to your bartender. Valid for 15 minutes.',
    });
  } catch (err) {
    next(err);
  }
});

// ─── POST /api/redemptions/redeem ─────────────────────────────────────────────
// Called by venue staff app or Toast webhook to mark a token as redeemed

router.post('/redeem', requireAuth, async (req, res, next) => {
  try {
    const { qr_token, toast_order_id } = req.body;

    if (!qr_token) {
      return res.status(400).json({ error: 'qr_token is required.' });
    }

    const result = await query(
      `SELECT r.*, d.name AS deal_name, d.venue_id,
              u.first_name, u.last_name
       FROM redemptions r
       JOIN deals d ON d.id = r.deal_id
       JOIN users u ON u.id = r.user_id
       WHERE r.qr_token = $1`,
      [qr_token]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Invalid QR token.' });
    }

    const redemption = result.rows[0];

    if (redemption.status === 'redeemed') {
      return res.status(409).json({
        error: 'This QR code has already been redeemed.',
        redeemed_at: redemption.redeemed_at,
        code: 'ALREADY_REDEEMED',
      });
    }

    if (redemption.status === 'expired' || new Date(redemption.expires_at) < new Date()) {
      // Mark as expired in DB if not already
      await query(
        `UPDATE redemptions SET status = 'expired' WHERE id = $1 AND status = 'pending'`,
        [redemption.id]
      );
      return res.status(410).json({
        error: 'This QR code has expired.',
        expired_at: redemption.expires_at,
        code: 'TOKEN_EXPIRED',
      });
    }

    if (redemption.status !== 'pending') {
      return res.status(400).json({ error: `Cannot redeem token with status: ${redemption.status}` });
    }

    // Mark as redeemed
    const updated = await query(
      `UPDATE redemptions
       SET status = 'redeemed', redeemed_at = NOW(), redeemed_by = $1, toast_order_id = $2
       WHERE id = $3
       RETURNING id, status, redeemed_at`,
      [req.user.id, toast_order_id || null, redemption.id]
    );

    res.json({
      message: 'Deal redeemed successfully!',
      redemption: updated.rows[0],
      customer_name: `${redemption.first_name} ${redemption.last_name[0]}.`,
      deal_name: redemption.deal_name,
    });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/redemptions/history ─────────────────────────────────────────────

router.get('/history', requireAuth, async (req, res, next) => {
  try {
    const { limit = 20, offset = 0 } = req.query;

    const result = await query(
      `SELECT r.id, r.qr_token, r.status, r.expires_at, r.redeemed_at, r.created_at,
              d.name AS deal_name, d.deal_type, d.drink_category,
              v.name AS venue_name, v.city, v.state
       FROM redemptions r
       JOIN deals d ON d.id = r.deal_id
       JOIN venues v ON v.id = r.venue_id
       WHERE r.user_id = $1
       ORDER BY r.created_at DESC
       LIMIT $2 OFFSET $3`,
      [req.user.id, Math.min(parseInt(limit, 10), 100), parseInt(offset, 10)]
    );

    const countResult = await query(
      'SELECT COUNT(*) AS total FROM redemptions WHERE user_id = $1',
      [req.user.id]
    );

    res.json({
      redemptions: result.rows,
      total: parseInt(countResult.rows[0].total, 10),
      limit: parseInt(limit, 10),
      offset: parseInt(offset, 10),
    });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/redemptions/validate/:token ────────────────────────────────────
// Validate a token without redeeming it (for venue staff preview)

router.get('/validate/:token', requireAuth, async (req, res, next) => {
  try {
    const result = await query(
      `SELECT r.id, r.status, r.expires_at, r.redeemed_at, r.created_at,
              d.name AS deal_name, d.deal_type, d.drink_category, d.description,
              v.name AS venue_name,
              u.first_name, u.age_verified
       FROM redemptions r
       JOIN deals d ON d.id = r.deal_id
       JOIN venues v ON v.id = r.venue_id
       JOIN users u ON u.id = r.user_id
       WHERE r.qr_token = $1`,
      [req.params.token]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ valid: false, error: 'Token not found.' });
    }

    const r = result.rows[0];
    const isExpired = new Date(r.expires_at) < new Date();
    const isValid = r.status === 'pending' && !isExpired;

    res.json({
      valid: isValid,
      status: isExpired && r.status === 'pending' ? 'expired' : r.status,
      expires_at: r.expires_at,
      redeemed_at: r.redeemed_at,
      deal: {
        name: r.deal_name,
        deal_type: r.deal_type,
        drink_category: r.drink_category,
        description: r.description,
      },
      venue_name: r.venue_name,
      // Only expose first name + age verification status - no other PII
      customer: {
        first_name: r.first_name,
        age_verified: r.age_verified,
      },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
