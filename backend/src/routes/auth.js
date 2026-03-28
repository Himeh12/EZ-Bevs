const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Joi = require('joi');
const Stripe = require('stripe');
const { query } = require('../config/database');
const { requireAuth } = require('../middleware/auth');
const { MIN_AGE } = require('../config/compliance');

const router = express.Router();
const stripe = Stripe(process.env.STRIPE_SECRET_KEY);

// ─── Helpers ──────────────────────────────────────────────────────────────────

function generateToken(userId) {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '7d' });
}

function calculateAge(dateOfBirth) {
  const today = new Date();
  const dob = new Date(dateOfBirth);
  let age = today.getFullYear() - dob.getFullYear();
  const monthDiff = today.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
    age--;
  }
  return age;
}

// ─── Validation schemas ────────────────────────────────────────────────────────

const registerSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().min(8).max(100).required(),
  first_name: Joi.string().min(1).max(100).required(),
  last_name: Joi.string().min(1).max(100).required(),
  date_of_birth: Joi.string()
    .pattern(/^\d{4}-\d{2}-\d{2}$/)
    .required()
    .messages({ 'string.pattern.base': 'date_of_birth must be in YYYY-MM-DD format' }),
});

const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required(),
});

// ─── POST /api/auth/register ──────────────────────────────────────────────────

router.post('/register', async (req, res, next) => {
  try {
    const { error, value } = registerSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const { email, password, first_name, last_name, date_of_birth } = value;

    // Server-side age verification (must be MIN_AGE = 21+)
    const age = calculateAge(date_of_birth);
    if (age < MIN_AGE) {
      return res.status(400).json({
        error: `You must be at least ${MIN_AGE} years old to use EZ-Bevs.`,
        code: 'UNDERAGE',
      });
    }

    // Check for existing user
    const existing = await query('SELECT id FROM users WHERE email = $1', [email.toLowerCase()]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    // Hash password
    const saltRounds = 12;
    const password_hash = await bcrypt.hash(password, saltRounds);

    // Create Stripe customer
    let stripeCustomerId = null;
    try {
      const customer = await stripe.customers.create({
        email: email.toLowerCase(),
        name: `${first_name} ${last_name}`,
        metadata: { app: 'ez-bevs' },
      });
      stripeCustomerId = customer.id;
    } catch (stripeErr) {
      console.error('Stripe customer creation failed:', stripeErr.message);
      // Non-fatal: user can still register; Stripe customer created lazily on subscribe
    }

    // Insert user
    const result = await query(
      `INSERT INTO users (email, password_hash, first_name, last_name, date_of_birth, stripe_customer_id)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, email, first_name, last_name, role, age_verified, created_at`,
      [email.toLowerCase(), password_hash, first_name, last_name, date_of_birth, stripeCustomerId]
    );

    const user = result.rows[0];
    const token = generateToken(user.id);

    res.status(201).json({
      message: 'Account created. Please complete age verification.',
      token,
      user: {
        id: user.id,
        email: user.email,
        first_name: user.first_name,
        last_name: user.last_name,
        role: user.role,
        age_verified: user.age_verified,
      },
    });
  } catch (err) {
    next(err);
  }
});

// ─── POST /api/auth/login ─────────────────────────────────────────────────────

router.post('/login', async (req, res, next) => {
  try {
    const { error, value } = loginSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const { email, password } = value;

    const result = await query(
      'SELECT id, email, password_hash, first_name, last_name, role, is_active, age_verified FROM users WHERE email = $1',
      [email.toLowerCase()]
    );

    if (result.rows.length === 0) {
      // Timing-safe: still hash a dummy password to prevent timing attacks
      await bcrypt.hash(password, 12);
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const user = result.rows[0];

    if (!user.is_active) {
      return res.status(401).json({ error: 'This account has been deactivated.' });
    }

    const passwordMatch = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatch) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = generateToken(user.id);

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        first_name: user.first_name,
        last_name: user.last_name,
        role: user.role,
        age_verified: user.age_verified,
      },
    });
  } catch (err) {
    next(err);
  }
});

// ─── POST /api/auth/verify-age ────────────────────────────────────────────────
/**
 * AGE VERIFICATION ENDPOINT
 *
 * This endpoint receives the result of an identity/age verification check
 * from a third-party provider and marks the user as age_verified in the DB.
 *
 * ─── Provider Options ───────────────────────────────────────────────────────
 *
 * 1. STRIPE IDENTITY ($1.50 per verification)
 *    - Stripe hosts the verification UI
 *    - Create a VerificationSession server-side, redirect user to hosted URL
 *    - Stripe sends a webhook (identity.verification_session.verified) when done
 *    - Docs: https://stripe.com/docs/identity
 *    - Env: STRIPE_IDENTITY_KEY (use STRIPE_SECRET_KEY for same account)
 *    - Integration: Create session in /create-verification-session, handle
 *      webhook at /stripe-identity-webhook
 *
 * 2. PERSONA (enterprise pricing – contact sales@withpersona.com)
 *    - Embeddable React SDK or hosted flow
 *    - Persona sends a webhook when inquiry completes
 *    - Docs: https://docs.withpersona.com
 *    - Env: PERSONA_API_KEY
 *
 * 3. JUMIO (enterprise pricing)
 *    - REST API, web SDK, mobile SDKs
 *    - Docs: https://jumio.com/developers
 *    - Env: JUMIO_API_TOKEN, JUMIO_API_SECRET
 *
 * 4. IDology (mid-market pricing)
 *    - Database-based age verification (no photo ID needed)
 *    - Fast but less secure than document verification
 *    - Docs: https://www.idology.com/solutions/expectid-age-verification
 *
 * 5. MANUAL REVIEW
 *    - Staff reviews uploaded photo ID
 *    - Cheapest but slowest and doesn't scale
 *
 * ─── Current Implementation ─────────────────────────────────────────────────
 * For now, this endpoint accepts a MOCK payload for development purposes.
 * Replace with real webhook handling from your chosen provider before launch.
 *
 * IMPORTANT: In production, this route should ONLY be called by:
 *   - A webhook from the verification provider (server-to-server, verified by HMAC)
 *   - NOT directly by the frontend (to prevent bypassing)
 */
router.post('/verify-age', requireAuth, async (req, res, next) => {
  try {
    const provider = process.env.AGE_VERIFICATION_PROVIDER || 'mock';

    if (provider === 'mock') {
      // ── MOCK: accept any payload and mark user as verified ──────────────────
      // TODO: Replace this with real provider webhook handling before production
      const { mock_result } = req.body;

      if (mock_result === 'failed') {
        return res.status(400).json({
          error: 'Age verification failed. You must be 21 or older.',
          code: 'AGE_VERIFICATION_FAILED',
        });
      }

      await query(
        `UPDATE users
         SET age_verified = TRUE, age_verified_at = NOW(), age_verification_provider = $1
         WHERE id = $2`,
        ['mock', req.user.id]
      );

      return res.json({
        message: 'Age verification successful.',
        age_verified: true,
      });
    }

    if (provider === 'stripe_identity') {
      // TODO: Parse the Stripe Identity webhook payload
      // Verify webhook signature: stripe.webhooks.constructEvent(rawBody, sig, secret)
      // Check session.status === 'verified'
      // Optionally confirm date_of_birth from session.last_verification_report.document.dob
      return res.status(501).json({ error: 'Stripe Identity webhook not yet implemented.' });
    }

    if (provider === 'persona') {
      // TODO: Parse the Persona webhook payload
      // Verify webhook signature using PERSONA_WEBHOOK_SECRET
      // Check inquiry.status === 'approved'
      return res.status(501).json({ error: 'Persona webhook not yet implemented.' });
    }

    return res.status(400).json({ error: `Unknown AGE_VERIFICATION_PROVIDER: ${provider}` });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
