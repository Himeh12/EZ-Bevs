const express = require('express');
const Stripe = require('stripe');
const { query } = require('../config/database');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
const stripe = Stripe(process.env.STRIPE_SECRET_KEY);

/**
 * SUBSCRIPTION PRICING TIERS
 *
 * Monthly: $9.99/month
 *   - Stripe Price ID: process.env.STRIPE_MONTHLY_PRICE_ID
 *   - Create in Stripe Dashboard: Products → Add product → "EZ-Bevs Monthly"
 *     → Add price → Recurring → $9.99 → Monthly
 *
 * Annual: $79.99/year (~$6.67/month, 33% savings)
 *   - Stripe Price ID: process.env.STRIPE_ANNUAL_PRICE_ID
 *   - Create in Stripe Dashboard: same product → Add another price → Recurring → $79.99 → Yearly
 *
 * NOTE: Set up the following Stripe webhook events in Dashboard:
 *   customer.subscription.created
 *   customer.subscription.updated
 *   customer.subscription.deleted
 *   invoice.payment_succeeded
 *   invoice.payment_failed
 * Webhook endpoint: https://yourdomain.com/api/subscriptions/webhook
 */

// ─── GET /api/subscriptions/plans ─────────────────────────────────────────────

router.get('/plans', (req, res) => {
  res.json({
    plans: [
      {
        id: 'monthly',
        name: 'Monthly',
        price_cents: 999,
        price_display: '$9.99',
        interval: 'month',
        stripe_price_id: process.env.STRIPE_MONTHLY_PRICE_ID,
        features: [
          'Unlimited BOGO deals at all participating venues',
          'Up to 2 redemptions per day',
          'Access to all drink categories',
          'Cancel anytime',
        ],
      },
      {
        id: 'annual',
        name: 'Annual',
        price_cents: 7999,
        price_display: '$79.99',
        interval: 'year',
        monthly_equivalent: '$6.67/mo',
        savings: 'Save 33%',
        stripe_price_id: process.env.STRIPE_ANNUAL_PRICE_ID,
        features: [
          'Everything in Monthly',
          '33% savings vs monthly',
          'Priority support',
          'Early access to new venues',
        ],
      },
    ],
  });
});

// ─── POST /api/subscriptions/create-checkout ──────────────────────────────────

router.post('/create-checkout', requireAuth, async (req, res, next) => {
  try {
    const { plan } = req.body; // 'monthly' | 'annual'

    if (!plan || !['monthly', 'annual'].includes(plan)) {
      return res.status(400).json({ error: 'Invalid plan. Choose "monthly" or "annual".' });
    }

    const priceId = plan === 'monthly'
      ? process.env.STRIPE_MONTHLY_PRICE_ID
      : process.env.STRIPE_ANNUAL_PRICE_ID;

    if (!priceId) {
      return res.status(500).json({ error: `Stripe price ID not configured for plan: ${plan}` });
    }

    // Get or resolve the Stripe customer ID for this user
    const userResult = await query(
      'SELECT stripe_customer_id, email, first_name, last_name FROM users WHERE id = $1',
      [req.user.id]
    );
    const user = userResult.rows[0];

    let customerId = user.stripe_customer_id;
    if (!customerId) {
      // Create Stripe customer lazily if not created at registration
      const customer = await stripe.customers.create({
        email: user.email,
        name: `${user.first_name} ${user.last_name}`,
        metadata: { ez_bevs_user_id: req.user.id },
      });
      customerId = customer.id;
      await query(
        'UPDATE users SET stripe_customer_id = $1 WHERE id = $2',
        [customerId, req.user.id]
      );
    }

    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      payment_method_types: ['card'],
      mode: 'subscription',
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${frontendUrl}/dashboard?subscription=success`,
      cancel_url: `${frontendUrl}/subscribe?canceled=true`,
      subscription_data: {
        metadata: { ez_bevs_user_id: req.user.id },
      },
      // FTC Automatic Renewal compliance: display clear subscription terms
      consent_collection: { terms_of_service: 'required' },
    });

    res.json({ checkout_url: session.url, session_id: session.id });
  } catch (err) {
    next(err);
  }
});

// ─── POST /api/subscriptions/cancel ───────────────────────────────────────────

router.post('/cancel', requireAuth, async (req, res, next) => {
  try {
    const subResult = await query(
      `SELECT stripe_subscription_id FROM subscriptions
       WHERE user_id = $1 AND status IN ('active', 'trialing')
       ORDER BY created_at DESC LIMIT 1`,
      [req.user.id]
    );

    if (subResult.rows.length === 0) {
      return res.status(404).json({ error: 'No active subscription found.' });
    }

    const stripeSubId = subResult.rows[0].stripe_subscription_id;

    // Cancel at period end (user retains access until billing cycle ends)
    // Per FTC "click to cancel" rule (effective 2024): cancellation must be as easy as signup
    const updated = await stripe.subscriptions.update(stripeSubId, {
      cancel_at_period_end: true,
    });

    await query(
      `UPDATE subscriptions SET cancel_at_period_end = TRUE WHERE stripe_subscription_id = $1`,
      [stripeSubId]
    );

    res.json({
      message: 'Subscription will be canceled at the end of the current billing period.',
      cancel_at: new Date(updated.current_period_end * 1000).toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

// ─── POST /api/subscriptions/webhook ─────────────────────────────────────────
// NOTE: This route uses express.raw() body parsing, configured in index.js
// MUST be registered before express.json() middleware in app setup.

router.post('/webhook', async (req, res) => {
  const sig = req.headers['stripe-signature'];
  let event;

  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    console.error('Stripe webhook signature verification failed:', err.message);
    return res.status(400).json({ error: `Webhook error: ${err.message}` });
  }

  try {
    switch (event.type) {
      case 'customer.subscription.created':
      case 'customer.subscription.updated': {
        const sub = event.data.object;
        const userId = sub.metadata?.ez_bevs_user_id;

        if (!userId) {
          console.warn('Stripe subscription event missing ez_bevs_user_id metadata:', sub.id);
          break;
        }

        await query(
          `INSERT INTO subscriptions
             (user_id, stripe_subscription_id, stripe_price_id, status,
              current_period_start, current_period_end, cancel_at_period_end)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (stripe_subscription_id) DO UPDATE SET
             status = EXCLUDED.status,
             stripe_price_id = EXCLUDED.stripe_price_id,
             current_period_start = EXCLUDED.current_period_start,
             current_period_end = EXCLUDED.current_period_end,
             cancel_at_period_end = EXCLUDED.cancel_at_period_end`,
          [
            userId,
            sub.id,
            sub.items.data[0]?.price?.id,
            sub.status,
            new Date(sub.current_period_start * 1000).toISOString(),
            new Date(sub.current_period_end * 1000).toISOString(),
            sub.cancel_at_period_end,
          ]
        );
        break;
      }

      case 'customer.subscription.deleted': {
        const sub = event.data.object;
        await query(
          `UPDATE subscriptions SET status = 'canceled' WHERE stripe_subscription_id = $1`,
          [sub.id]
        );
        break;
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object;
        if (invoice.subscription) {
          await query(
            `UPDATE subscriptions SET status = 'past_due' WHERE stripe_subscription_id = $1`,
            [invoice.subscription]
          );
        }
        // TODO: Send email notification to user about failed payment
        break;
      }

      case 'invoice.payment_succeeded': {
        const invoice = event.data.object;
        if (invoice.subscription) {
          // Re-activate if previously past_due
          await query(
            `UPDATE subscriptions SET status = 'active' WHERE stripe_subscription_id = $1 AND status = 'past_due'`,
            [invoice.subscription]
          );
        }
        break;
      }

      default:
        // Unhandled event type - acknowledge receipt
        break;
    }

    res.json({ received: true });
  } catch (err) {
    console.error('Stripe webhook handler error:', err);
    res.status(500).json({ error: 'Webhook handler failed.' });
  }
});

module.exports = router;
