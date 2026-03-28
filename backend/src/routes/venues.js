const express = require('express');
const Joi = require('joi');
const { query } = require('../config/database');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// ─── Validation ───────────────────────────────────────────────────────────────

const venueSchema = Joi.object({
  name: Joi.string().min(1).max(255).required(),
  address: Joi.string().min(1).max(255).required(),
  city: Joi.string().min(1).max(100).required(),
  state: Joi.string().length(2).uppercase().required(),
  zip: Joi.string().min(5).max(10).required(),
  phone: Joi.string().max(20).allow(null, ''),
  website: Joi.string().uri().max(255).allow(null, ''),
  description: Joi.string().max(2000).allow(null, ''),
  image_url: Joi.string().uri().max(500).allow(null, ''),
  toast_location_guid: Joi.string().max(100).allow(null, ''),
  toast_restaurant_guid: Joi.string().max(100).allow(null, ''),
});

const venueUpdateSchema = venueSchema.fork(
  ['name', 'address', 'city', 'state', 'zip'],
  (field) => field.optional()
).keys({
  is_active: Joi.boolean(),
});

// ─── GET /api/venues ──────────────────────────────────────────────────────────
// Public: list all active venues with their active deals

router.get('/', async (req, res, next) => {
  try {
    const venuesResult = await query(
      `SELECT id, name, address, city, state, zip, phone, website, description, image_url,
              toast_location_guid, is_active, created_at
       FROM venues
       WHERE is_active = TRUE
       ORDER BY name ASC`
    );

    if (venuesResult.rows.length === 0) {
      return res.json({ venues: [] });
    }

    const venueIds = venuesResult.rows.map((v) => v.id);

    // Fetch all active deals for these venues in one query
    const dealsResult = await query(
      `SELECT id, venue_id, name, description, deal_type, drink_category,
              max_drink_value_cents, restrictions, is_active, valid_days,
              valid_start_time, valid_end_time, created_at
       FROM deals
       WHERE venue_id = ANY($1) AND is_active = TRUE
       ORDER BY name ASC`,
      [venueIds]
    );

    // Group deals by venue_id
    const dealsByVenue = dealsResult.rows.reduce((acc, deal) => {
      if (!acc[deal.venue_id]) acc[deal.venue_id] = [];
      acc[deal.venue_id].push(deal);
      return acc;
    }, {});

    const venues = venuesResult.rows.map((v) => ({
      ...v,
      deals: dealsByVenue[v.id] || [],
    }));

    res.json({ venues });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/venues/:id ──────────────────────────────────────────────────────

router.get('/:id', async (req, res, next) => {
  try {
    const venueResult = await query(
      `SELECT id, name, address, city, state, zip, phone, website, description, image_url,
              toast_location_guid, is_active, created_at
       FROM venues
       WHERE id = $1`,
      [req.params.id]
    );

    if (venueResult.rows.length === 0) {
      return res.status(404).json({ error: 'Venue not found.' });
    }

    const venue = venueResult.rows[0];

    const dealsResult = await query(
      `SELECT id, venue_id, name, description, deal_type, drink_category,
              max_drink_value_cents, restrictions, is_active, valid_days,
              valid_start_time, valid_end_time, created_at
       FROM deals
       WHERE venue_id = $1 AND is_active = TRUE
       ORDER BY name ASC`,
      [venue.id]
    );

    res.json({ venue: { ...venue, deals: dealsResult.rows } });
  } catch (err) {
    next(err);
  }
});

// ─── POST /api/venues ─────────────────────────────────────────────────────────
// Platform admin only

router.post('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { error, value } = venueSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const {
      name, address, city, state, zip, phone, website, description,
      image_url, toast_location_guid, toast_restaurant_guid,
    } = value;

    const result = await query(
      `INSERT INTO venues
         (name, address, city, state, zip, phone, website, description, image_url,
          toast_location_guid, toast_restaurant_guid)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       RETURNING id, name, address, city, state, zip, phone, website, description,
                 image_url, toast_location_guid, is_active, created_at`,
      [name, address, city, state, zip, phone || null, website || null, description || null,
       image_url || null, toast_location_guid || null, toast_restaurant_guid || null]
    );

    res.status(201).json({ venue: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

// ─── PATCH /api/venues/:id ────────────────────────────────────────────────────
// Platform admin or venue admin

router.patch('/:id', requireAuth, async (req, res, next) => {
  try {
    // Allow venue admins or platform admins
    if (req.user.role !== 'admin') {
      const adminCheck = await query(
        'SELECT 1 FROM venue_admins WHERE user_id = $1 AND venue_id = $2',
        [req.user.id, req.params.id]
      );
      if (adminCheck.rows.length === 0) {
        return res.status(403).json({ error: 'Venue admin access required.' });
      }
    }

    const { error, value } = venueUpdateSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const updatableFields = [
      'name', 'address', 'city', 'state', 'zip', 'phone', 'website',
      'description', 'image_url', 'toast_location_guid', 'toast_restaurant_guid', 'is_active',
    ];

    const fields = [];
    const params = [];
    let idx = 1;

    for (const field of updatableFields) {
      if (value[field] !== undefined) {
        fields.push(`${field} = $${idx++}`);
        params.push(value[field]);
      }
    }

    if (fields.length === 0) {
      return res.status(400).json({ error: 'No valid fields to update.' });
    }

    params.push(req.params.id);
    const result = await query(
      `UPDATE venues SET ${fields.join(', ')} WHERE id = $${idx}
       RETURNING id, name, address, city, state, zip, phone, website, description,
                 image_url, toast_location_guid, is_active, updated_at`,
      params
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Venue not found.' });
    }

    res.json({ venue: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
