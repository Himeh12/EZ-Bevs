const express = require('express');
const { requireAuth, requireVenueAdmin } = require('../middleware/auth');
const toastService = require('../services/toastService');

const router = express.Router();

// ─── POST /api/toast/webhook ──────────────────────────────────────────────────
// Receive Toast POS webhooks (order events, discount applications)
// Toast webhooks use application/json; no special raw body parsing needed here.

router.post('/webhook', async (req, res) => {
  try {
    const signature = req.headers['toast-signature'] || req.headers['x-toast-signature'];
    const webhookSecret = process.env.TOAST_WEBHOOK_SECRET;

    if (webhookSecret) {
      const rawBody = JSON.stringify(req.body);
      const isValid = toastService.verifyToastWebhookSignature(rawBody, signature, webhookSecret);
      if (!isValid) {
        console.warn('[TOAST WEBHOOK] Invalid signature received');
        return res.status(401).json({ error: 'Invalid webhook signature.' });
      }
    } else {
      // TODO: Set TOAST_WEBHOOK_SECRET in production
      console.warn('[TOAST WEBHOOK] No webhook secret configured - skipping signature verification');
    }

    await toastService.handleToastWebhook(req.body);

    res.json({ received: true });
  } catch (err) {
    console.error('[TOAST WEBHOOK] Handler error:', err);
    // Return 200 to prevent Toast from retrying non-recoverable errors
    res.status(200).json({ received: true, error: err.message });
  }
});

// ─── GET /api/toast/venues/:venueId/checks ────────────────────────────────────
// Get open checks at a venue (for venue staff / POS display)

router.get('/venues/:venueId/checks', requireAuth, requireVenueAdmin, async (req, res, next) => {
  try {
    const { venueId } = req.params;
    const { table_guid } = req.query;

    const checks = await toastService.getOpenChecks(venueId, table_guid);

    res.json({ checks });
  } catch (err) {
    if (err.message.includes('not connected Toast') || err.message.includes('not found')) {
      return res.status(400).json({ error: err.message });
    }
    next(err);
  }
});

// ─── POST /api/toast/venues/:venueId/apply-discount ──────────────────────────
// Apply a BOGO discount to an open check at a venue

router.post('/venues/:venueId/apply-discount', requireAuth, requireVenueAdmin, async (req, res, next) => {
  try {
    const { venueId } = req.params;
    const { order_id, discount_guid, amount_cents, qr_token } = req.body;

    if (!order_id || !discount_guid) {
      return res.status(400).json({ error: 'order_id and discount_guid are required.' });
    }

    // Verify the order contains at least 2 drinks before applying BOGO
    const verification = await toastService.verifyOrderContainsDrinks(venueId, order_id);
    if (!verification.valid) {
      return res.status(400).json({
        error: 'Order must contain at least 2 qualifying drinks for BOGO.',
        drink_count: verification.drinkCount,
        code: 'INSUFFICIENT_DRINKS',
      });
    }

    // Use provided amount or calculated cheapest drink price
    const discountAmount = amount_cents || verification.cheapestDrinkCents;

    const result = await toastService.applyBogoDiscount(
      venueId,
      order_id,
      discount_guid,
      discountAmount
    );

    res.json({
      success: true,
      discount_applied_cents: discountAmount,
      toast_response: result,
      ...(qr_token && { qr_token }),
    });
  } catch (err) {
    if (err.message.includes('not connected Toast') || err.message.includes('not found')) {
      return res.status(400).json({ error: err.message });
    }
    next(err);
  }
});

module.exports = router;
