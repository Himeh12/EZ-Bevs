const express = require('express');
const Joi = require('joi');
const { query } = require('../config/database');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// ─── Validation ───────────────────────────────────────────────────────────────

const dealSchema = Joi.object({
  venue_id: Joi.string().uuid().required(),
  name: Joi.string().min(1).max(255).required(),
  description: Joi.string().max(2000).allow(null, ''),
  deal_type: Joi.string().valid('BOGO').default('BOGO'),
  drink_category: Joi.string()
    .valid('cocktails', 'beer', 'wine', 'spirits', 'all')
    .default('all'),
  max_drink_value_cents: Joi.number().integer().min(0).max(10000).allow(null),
  restrictions: Joi.string().max(1000).allow(null, ''),
  toast_discount_guid: Joi.string().max(100).allow(null, ''),
  valid_days: Joi.array()
    .items(Joi.number().integer().min(0).max(6))
    .min(1)
    .default([0, 1, 2, 3, 4, 5, 6]),
  valid_start_time: Joi.string()
    .pattern(/^\d{2}:\d{2}(:\d{2})?$/)
    .allow(null, ''),
  valid_end_time: Joi.string()
    .pattern(/^\d{2}:\d{2}(:\d{2})?$/)
    .allow(null, ''),
});

const dealUpdateSchema = dealSchema.fork(
  ['venue_id', 'name'],
  (field) => field.optional()
).keys({
  is_active: Joi.boolean(),
});

// ─── GET /api/deals ───────────────────────────────────────────────────────────
// Public: list all active deals with venue info

router.get('/', async (req, res, next) => {
  try {
    const { venue_id, category } = req.query;

    let sql = `
      SELECT d.id, d.venue_id, d.name, d.description, d.deal_type, d.drink_category,
             d.max_drink_value_cents, d.restrictions, d.is_active, d.valid_days,
             d.valid_start_time, d.valid_end_time, d.created_at,
             v.name AS venue_name, v.city, v.state, v.address
      FROM deals d
      JOIN venues v ON v.id = d.venue_id
      WHERE d.is_active = TRUE AND v.is_active = TRUE
    `;
    const params = [];
    let idx = 1;

    if (venue_id) {
      sql += ` AND d.venue_id = $${idx++}`;
      params.push(venue_id);
    }
    if (category) {
      sql += ` AND d.drink_category = $${idx++}`;
      params.push(category);
    }

    sql += ' ORDER BY v.name ASC, d.name ASC';

    const result = await query(sql, params);
    res.json({ deals: result.rows });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/deals/:id ───────────────────────────────────────────────────────

router.get('/:id', async (req, res, next) => {
  try {
    const result = await query(
      `SELECT d.id, d.venue_id, d.name, d.description, d.deal_type, d.drink_category,
              d.max_drink_value_cents, d.restrictions, d.is_active, d.valid_days,
              d.valid_start_time, d.valid_end_time, d.created_at,
              v.name AS venue_name, v.city, v.state, v.address, v.phone
       FROM deals d
       JOIN venues v ON v.id = d.venue_id
       WHERE d.id = $1`,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Deal not found.' });
    }

    res.json({ deal: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

// ─── POST /api/deals ──────────────────────────────────────────────────────────
// Venue admin or platform admin

router.post('/', requireAuth, async (req, res, next) => {
  try {
    const { error, value } = dealSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    // Verify caller is admin of the venue (or platform admin)
    if (req.user.role !== 'admin') {
      const adminCheck = await query(
        'SELECT 1 FROM venue_admins WHERE user_id = $1 AND venue_id = $2',
        [req.user.id, value.venue_id]
      );
      if (adminCheck.rows.length === 0) {
        return res.status(403).json({ error: 'Venue admin access required to create deals.' });
      }
    }

    const {
      venue_id, name, description, deal_type, drink_category,
      max_drink_value_cents, restrictions, toast_discount_guid,
      valid_days, valid_start_time, valid_end_time,
    } = value;

    const result = await query(
      `INSERT INTO deals
         (venue_id, name, description, deal_type, drink_category, max_drink_value_cents,
          restrictions, toast_discount_guid, valid_days, valid_start_time, valid_end_time)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       RETURNING *`,
      [
        venue_id, name, description || null, deal_type, drink_category,
        max_drink_value_cents || null, restrictions || null, toast_discount_guid || null,
        JSON.stringify(valid_days), valid_start_time || null, valid_end_time || null,
      ]
    );

    res.status(201).json({ deal: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

// ─── PATCH /api/deals/:id ─────────────────────────────────────────────────────

router.patch('/:id', requireAuth, async (req, res, next) => {
  try {
    // Fetch deal to verify venue ownership
    const dealResult = await query('SELECT venue_id FROM deals WHERE id = $1', [req.params.id]);
    if (dealResult.rows.length === 0) {
      return res.status(404).json({ error: 'Deal not found.' });
    }

    const venueId = dealResult.rows[0].venue_id;

    if (req.user.role !== 'admin') {
      const adminCheck = await query(
        'SELECT 1 FROM venue_admins WHERE user_id = $1 AND venue_id = $2',
        [req.user.id, venueId]
      );
      if (adminCheck.rows.length === 0) {
        return res.status(403).json({ error: 'Venue admin access required.' });
      }
    }

    const { error, value } = dealUpdateSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const updatableFields = [
      'name', 'description', 'deal_type', 'drink_category', 'max_drink_value_cents',
      'restrictions', 'toast_discount_guid', 'valid_days', 'valid_start_time',
      'valid_end_time', 'is_active',
    ];

    const fields = [];
    const params = [];
    let idx = 1;

    for (const field of updatableFields) {
      if (value[field] !== undefined) {
        fields.push(`${field} = $${idx++}`);
        params.push(field === 'valid_days' ? JSON.stringify(value[field]) : value[field]);
      }
    }

    if (fields.length === 0) {
      return res.status(400).json({ error: 'No valid fields to update.' });
    }

    params.push(req.params.id);
    const result = await query(
      `UPDATE deals SET ${fields.join(', ')} WHERE id = $${idx} RETURNING *`,
      params
    );

    res.json({ deal: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
