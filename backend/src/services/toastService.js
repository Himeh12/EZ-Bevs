/**
 * TOAST POS INTEGRATION SERVICE
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Toast API Base URL:    https://ws-api.toasttab.com
 * Sandbox Base URL:      https://ws-sandbox-api.toasttab.com
 *
 * ─── Authentication ───────────────────────────────────────────────────────────
 * Toast uses OAuth 2.0 Client Credentials flow.
 * Required scopes: orders:read, discounts:write
 *
 * Setup Steps:
 *   1. Create a Toast Partner account at https://doc.toasttab.com/partners
 *   2. Register your integration → get client_id + client_secret
 *   3. Each venue must authorize your integration via OAuth consent flow
 *   4. Store per-venue access tokens (encrypted) in the venues table
 *      columns: toast_access_token, toast_refresh_token, toast_token_expires_at
 *
 * ─── Toast Discount Types ─────────────────────────────────────────────────────
 *   PERCENT       – percentage off order
 *   FIXED_TOTAL   – fixed dollar amount off (use for BOGO: value = cheaper drink)
 *   OPEN_PRICE    – staff enters amount manually at POS
 *
 * ─── BOGO Implementation Strategy ────────────────────────────────────────────
 * Option A (Recommended): Pre-configure a discount in Toast back-office for each
 *   venue. Reference the discount GUID from deals.toast_discount_guid.
 *   Use /discounts/v1/externalDiscounts to apply it to an open check.
 *
 * Option B: Calculate BOGO discount dynamically:
 *   1. Fetch open check via /orders/v2/orders/{orderId}
 *   2. Find the two qualifying drinks
 *   3. Apply FIXED_TOTAL discount equal to the cheaper drink's price
 *   4. Requires orders:read + discounts:write scopes
 *
 * ─── Webhook Events ───────────────────────────────────────────────────────────
 * Toast sends webhooks for: ORDER_CREATED, ITEMS_ADDED, ORDER_CLOSED,
 * DISCOUNT_APPLIED, PAYMENT_PROCESSED
 * Configure at: Toast Dashboard → Integrations → Webhooks
 * Verify with HMAC-SHA256 using your webhook secret.
 *
 * ─── References ───────────────────────────────────────────────────────────────
 * API Docs:    https://doc.toasttab.com/openapi/authentication/operation/createAuthenticationToken/
 * Discounts:  https://doc.toasttab.com/openapi/discounts/
 * Orders:     https://doc.toasttab.com/openapi/orders/
 * Webhooks:   https://doc.toasttab.com/openapi/webhook/
 */

const axios = require('axios');
const crypto = require('crypto');
const { query } = require('../config/database');

const TOAST_BASE_URL = process.env.TOAST_SANDBOX_MODE === 'true'
  ? 'https://ws-sandbox-api.toasttab.com'
  : 'https://ws-api.toasttab.com';

// ─── Token cache (in-memory; replace with Redis for multi-instance deploys) ───
const tokenCache = new Map(); // venueId → { access_token, expires_at }

// ─── getAccessToken ───────────────────────────────────────────────────────────

/**
 * Get a valid OAuth access token for a specific venue.
 * Fetches from DB, refreshes if expired, caches in memory.
 *
 * @param {string} venueId - UUID of the venue
 * @returns {Promise<string>} - Valid access token
 */
async function getAccessToken(venueId) {
  // TODO: Implement real OAuth token management
  // Steps:
  //   1. Check memory cache first
  //   2. If cache miss or expired, fetch from venues table
  //   3. If DB token expired, call refresh token endpoint:
  //      POST https://ws-api.toasttab.com/authentication/v1/authentication/login
  //      with grant_type=refresh_token
  //   4. Store refreshed token back to DB (encrypted) and cache
  //   5. If no token exists, redirect venue to OAuth consent flow

  const cached = tokenCache.get(venueId);
  if (cached && cached.expires_at > Date.now()) {
    return cached.access_token;
  }

  const result = await query(
    'SELECT toast_access_token, toast_refresh_token, toast_token_expires_at FROM venues WHERE id = $1',
    [venueId]
  );

  if (result.rows.length === 0) {
    throw new Error(`Venue ${venueId} not found.`);
  }

  const venue = result.rows[0];

  if (!venue.toast_access_token) {
    throw new Error(`Venue ${venueId} has not connected Toast POS. Complete OAuth setup first.`);
  }

  const expiresAt = new Date(venue.toast_token_expires_at).getTime();
  const needsRefresh = expiresAt - Date.now() < 5 * 60 * 1000; // Refresh if <5min left

  if (needsRefresh && venue.toast_refresh_token) {
    // TODO: implement token refresh
    // const refreshed = await refreshAccessToken(venueId, venue.toast_refresh_token);
    // return refreshed.access_token;
    throw new Error('Toast token refresh not yet implemented. Re-authorize the venue.');
  }

  // Decrypt token before use
  // TODO: Replace with real decryption using a KMS or env-based key
  const accessToken = venue.toast_access_token; // STUB: assume plaintext in dev

  tokenCache.set(venueId, {
    access_token: accessToken,
    expires_at: expiresAt,
  });

  return accessToken;
}

// ─── applyBogoDiscount ────────────────────────────────────────────────────────

/**
 * Apply an external discount to an open check via Toast's external discounts API.
 *
 * @param {string} venueId       - UUID of the venue
 * @param {string} orderId       - Toast order GUID
 * @param {string} discountGuid  - Pre-configured discount GUID from Toast back-office
 * @param {number} amountCents   - Amount to discount in cents (for FIXED_TOTAL)
 * @returns {Promise<object>}    - Toast API response
 */
async function applyBogoDiscount(venueId, orderId, discountGuid, amountCents) {
  // TODO: Implement real Toast discount application
  // Endpoint: POST {TOAST_BASE_URL}/discounts/v1/externalDiscounts
  // Headers:
  //   Authorization: Bearer {access_token}
  //   Toast-Restaurant-External-ID: {toast_restaurant_guid}
  //
  // Body:
  // {
  //   "restaurantGuid": "<toast_restaurant_guid>",
  //   "entityType": "Order",
  //   "entityGuid": "<orderId>",
  //   "discountGuid": "<discountGuid>",
  //   "discountType": "FIXED_TOTAL",
  //   "discountAmount": amountCents / 100
  // }

  console.log('[TOAST STUB] applyBogoDiscount called:', { venueId, orderId, discountGuid, amountCents });

  if (process.env.TOAST_SANDBOX_MODE === 'true') {
    // Return mock success response in sandbox mode
    return {
      success: true,
      stub: true,
      orderId,
      discountApplied: amountCents / 100,
      message: 'STUB: Discount not actually applied (sandbox mode)',
    };
  }

  try {
    const accessToken = await getAccessToken(venueId);

    const venueResult = await query(
      'SELECT toast_restaurant_guid FROM venues WHERE id = $1',
      [venueId]
    );
    const restaurantGuid = venueResult.rows[0]?.toast_restaurant_guid;

    const response = await axios.post(
      `${TOAST_BASE_URL}/discounts/v1/externalDiscounts`,
      {
        restaurantGuid,
        entityType: 'Order',
        entityGuid: orderId,
        discountGuid,
        discountType: 'FIXED_TOTAL',
        discountAmount: amountCents / 100,
      },
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Toast-Restaurant-External-ID': restaurantGuid,
          'Content-Type': 'application/json',
        },
      }
    );

    return response.data;
  } catch (err) {
    const msg = err.response?.data?.message || err.message;
    throw new Error(`Toast applyBogoDiscount failed: ${msg}`);
  }
}

// ─── getOpenChecks ────────────────────────────────────────────────────────────

/**
 * Get open orders/checks for a venue, optionally filtered by table.
 *
 * @param {string} venueId    - UUID of the venue
 * @param {string} [tableGuid] - Optional Toast table GUID to filter
 * @returns {Promise<Array>}  - Array of open check objects
 */
async function getOpenChecks(venueId, tableGuid) {
  // TODO: Implement real Toast order lookup
  // Endpoint: GET {TOAST_BASE_URL}/orders/v2/ordersBulk
  // Query params: ?startDate={now-2h}&endDate={now}&pageSize=50&restaurant={restaurantGuid}
  // Filter by orderStatus = 'OPEN'

  console.log('[TOAST STUB] getOpenChecks called:', { venueId, tableGuid });

  if (process.env.TOAST_SANDBOX_MODE === 'true') {
    return [
      {
        stub: true,
        guid: 'mock-order-guid-001',
        tableGuid: tableGuid || 'mock-table-001',
        status: 'OPEN',
        checks: [
          {
            guid: 'mock-check-001',
            selections: [
              { displayName: 'Margarita', price: 12.00 },
              { displayName: 'Gin & Tonic', price: 11.00 },
            ],
          },
        ],
      },
    ];
  }

  try {
    const accessToken = await getAccessToken(venueId);
    const venueResult = await query(
      'SELECT toast_restaurant_guid FROM venues WHERE id = $1',
      [venueId]
    );
    const restaurantGuid = venueResult.rows[0]?.toast_restaurant_guid;

    const now = new Date();
    const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);

    const response = await axios.get(
      `${TOAST_BASE_URL}/orders/v2/ordersBulk`,
      {
        params: {
          startDate: twoHoursAgo.toISOString(),
          endDate: now.toISOString(),
          pageSize: 100,
        },
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Toast-Restaurant-External-ID': restaurantGuid,
        },
      }
    );

    let orders = response.data.filter((o) => o.approvalStatus === 'OPEN');
    if (tableGuid) {
      orders = orders.filter((o) => o.tableGuid === tableGuid);
    }

    return orders;
  } catch (err) {
    const msg = err.response?.data?.message || err.message;
    throw new Error(`Toast getOpenChecks failed: ${msg}`);
  }
}

// ─── verifyOrderContainsDrinks ────────────────────────────────────────────────

/**
 * Verify that a Toast order has at least 2 qualifying drinks before applying BOGO.
 *
 * @param {string} venueId  - UUID of the venue
 * @param {string} orderId  - Toast order GUID
 * @returns {Promise<{valid: boolean, drinkCount: number, cheapestDrinkCents: number}>}
 */
async function verifyOrderContainsDrinks(venueId, orderId) {
  // TODO: Implement real order item verification
  // 1. Fetch order via GET /orders/v2/orders/{orderId}
  // 2. Filter line items by menu item category (configure drink categories in Toast)
  // 3. Ensure at least 2 qualifying drinks exist
  // 4. Return the price of the cheaper drink for FIXED_TOTAL discount calculation

  console.log('[TOAST STUB] verifyOrderContainsDrinks called:', { venueId, orderId });

  if (process.env.TOAST_SANDBOX_MODE === 'true') {
    return {
      stub: true,
      valid: true,
      drinkCount: 2,
      cheapestDrinkCents: 1100, // $11.00
      drinks: [
        { name: 'Margarita', priceCents: 1200 },
        { name: 'Gin & Tonic', priceCents: 1100 },
      ],
    };
  }

  try {
    const accessToken = await getAccessToken(venueId);
    const venueResult = await query(
      'SELECT toast_restaurant_guid FROM venues WHERE id = $1',
      [venueId]
    );
    const restaurantGuid = venueResult.rows[0]?.toast_restaurant_guid;

    const response = await axios.get(
      `${TOAST_BASE_URL}/orders/v2/orders/${orderId}`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Toast-Restaurant-External-ID': restaurantGuid,
        },
      }
    );

    const order = response.data;
    // TODO: Filter by drink menu category. Toast items have a `salesCategory` field.
    // Venues should configure a "Drinks" or "Beverages" sales category in Toast.
    const allSelections = order.checks?.flatMap((c) => c.selections) || [];

    // Naive filter: exclude food categories; refine with actual venue menu categories
    const drinkSelections = allSelections.filter(
      (s) => !s.salesCategory?.name?.toLowerCase().includes('food')
    );

    if (drinkSelections.length < 2) {
      return { valid: false, drinkCount: drinkSelections.length, cheapestDrinkCents: 0 };
    }

    const prices = drinkSelections.map((s) => Math.round((s.price || 0) * 100));
    const cheapestDrinkCents = Math.min(...prices);

    return {
      valid: true,
      drinkCount: drinkSelections.length,
      cheapestDrinkCents,
    };
  } catch (err) {
    const msg = err.response?.data?.message || err.message;
    throw new Error(`Toast verifyOrderContainsDrinks failed: ${msg}`);
  }
}

// ─── handleToastWebhook ───────────────────────────────────────────────────────

/**
 * Process an incoming Toast webhook payload.
 * Called from routes/toast.js after HMAC signature verification.
 *
 * @param {object} payload - Parsed webhook body from Toast
 * @returns {Promise<void>}
 */
async function handleToastWebhook(payload) {
  // TODO: Implement full Toast webhook handling
  // Toast sends webhooks for events defined in your integration configuration.
  //
  // Key events to handle:
  //   ORDER_CLOSED:      Confirm BOGO redemption was honored; update redemption record
  //   DISCOUNT_APPLIED:  Record discount application for reconciliation
  //   PAYMENT_PROCESSED: Optional audit trail
  //
  // Payload structure varies by event type.
  // See: https://doc.toasttab.com/openapi/webhook/

  const { eventType, data } = payload;

  console.log(`[TOAST WEBHOOK] Received event: ${eventType}`, data?.guid || '');

  switch (eventType) {
    case 'ORDER_CLOSED': {
      // TODO: Find the redemption associated with this order and confirm it
      // const orderId = data?.guid;
      // await query(
      //   'UPDATE redemptions SET toast_order_id = $1, status = \'redeemed\' WHERE qr_token = $2',
      //   [orderId, data?.externalId]
      // );
      break;
    }

    case 'DISCOUNT_APPLIED': {
      // TODO: Log discount application for reconciliation and fraud monitoring
      break;
    }

    default:
      console.log(`[TOAST WEBHOOK] Unhandled event type: ${eventType}`);
  }
}

// ─── verifyToastWebhookSignature ──────────────────────────────────────────────

/**
 * Verify the HMAC-SHA256 signature of an incoming Toast webhook.
 *
 * @param {Buffer|string} rawBody   - Raw request body
 * @param {string}        signature - Value of the Toast-Signature header
 * @param {string}        secret    - Your webhook secret from Toast dashboard
 * @returns {boolean}
 */
function verifyToastWebhookSignature(rawBody, signature, secret) {
  // TODO: Confirm exact header name and signature format from Toast docs
  // Toast typically uses HMAC-SHA256 over the raw body
  const expected = crypto
    .createHmac('sha256', secret)
    .update(rawBody)
    .digest('hex');

  // Timing-safe comparison
  try {
    return crypto.timingSafeEqual(
      Buffer.from(expected, 'hex'),
      Buffer.from(signature, 'hex')
    );
  } catch {
    return false;
  }
}

module.exports = {
  getAccessToken,
  applyBogoDiscount,
  getOpenChecks,
  verifyOrderContainsDrinks,
  handleToastWebhook,
  verifyToastWebhookSignature,
};
