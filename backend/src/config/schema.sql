-- EZ-Bevs Database Schema
-- Run with: psql $DATABASE_URL -f src/config/schema.sql

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─── Users ────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email               VARCHAR(255) UNIQUE NOT NULL,
  password_hash       VARCHAR(255) NOT NULL,
  first_name          VARCHAR(100) NOT NULL,
  last_name           VARCHAR(100) NOT NULL,
  date_of_birth       DATE NOT NULL,
  age_verified        BOOLEAN NOT NULL DEFAULT FALSE,
  age_verified_at     TIMESTAMPTZ,
  age_verification_provider VARCHAR(50),   -- stripe_identity | persona | jumio | manual
  stripe_customer_id  VARCHAR(100) UNIQUE,
  role                VARCHAR(20) NOT NULL DEFAULT 'user', -- user | venue_admin | admin
  is_active           BOOLEAN NOT NULL DEFAULT TRUE,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_stripe_customer_id ON users(stripe_customer_id);

-- ─── Subscriptions ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS subscriptions (
  id                        UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id                   UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  stripe_subscription_id    VARCHAR(100) UNIQUE NOT NULL,
  stripe_price_id           VARCHAR(100) NOT NULL,
  status                    VARCHAR(20) NOT NULL DEFAULT 'active',
    -- active | canceled | past_due | incomplete | trialing | unpaid
  current_period_start      TIMESTAMPTZ NOT NULL,
  current_period_end        TIMESTAMPTZ NOT NULL,
  cancel_at_period_end      BOOLEAN NOT NULL DEFAULT FALSE,
  created_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at                TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id ON subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_stripe_id ON subscriptions(stripe_subscription_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status);

-- ─── Venues ───────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS venues (
  id                        UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name                      VARCHAR(255) NOT NULL,
  address                   VARCHAR(255) NOT NULL,
  city                      VARCHAR(100) NOT NULL,
  state                     CHAR(2) NOT NULL,
  zip                       VARCHAR(10) NOT NULL,
  phone                     VARCHAR(20),
  website                   VARCHAR(255),
  description               TEXT,
  image_url                 VARCHAR(500),
  -- Toast POS integration
  toast_location_guid       VARCHAR(100) UNIQUE,
  toast_restaurant_guid     VARCHAR(100),
  toast_access_token        TEXT,           -- encrypted; per-venue OAuth token
  toast_refresh_token       TEXT,           -- encrypted
  toast_token_expires_at    TIMESTAMPTZ,
  is_active                 BOOLEAN NOT NULL DEFAULT TRUE,
  created_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at                TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_venues_state ON venues(state);
CREATE INDEX IF NOT EXISTS idx_venues_is_active ON venues(is_active);

-- ─── Venue Admins (many-to-many) ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS venue_admins (
  user_id   UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  venue_id  UUID NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, venue_id)
);

-- ─── Deals ────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS deals (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  venue_id              UUID NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
  name                  VARCHAR(255) NOT NULL,
  description           TEXT,
  deal_type             VARCHAR(20) NOT NULL DEFAULT 'BOGO',
    -- BOGO (buy one get one free)
  drink_category        VARCHAR(50) NOT NULL DEFAULT 'all',
    -- cocktails | beer | wine | spirits | all
  max_drink_value_cents INTEGER,           -- max value of the free drink (in cents)
  restrictions          TEXT,             -- free-text restrictions (e.g. "well drinks only")
  toast_discount_guid   VARCHAR(100),     -- pre-configured discount GUID in Toast back-office
  is_active             BOOLEAN NOT NULL DEFAULT TRUE,
  -- Scheduling: valid_days is a JSON array of integers 0=Sunday … 6=Saturday
  valid_days            JSONB NOT NULL DEFAULT '[0,1,2,3,4,5,6]',
  valid_start_time      TIME,             -- NULL = all day
  valid_end_time        TIME,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_deals_venue_id ON deals(venue_id);
CREATE INDEX IF NOT EXISTS idx_deals_is_active ON deals(is_active);

-- ─── Redemptions ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS redemptions (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  deal_id         UUID NOT NULL REFERENCES deals(id),
  venue_id        UUID NOT NULL REFERENCES venues(id),
  qr_token        VARCHAR(100) UNIQUE NOT NULL,
  status          VARCHAR(20) NOT NULL DEFAULT 'pending',
    -- pending | redeemed | expired | voided
  expires_at      TIMESTAMPTZ NOT NULL,
  redeemed_at     TIMESTAMPTZ,
  redeemed_by     UUID REFERENCES users(id), -- staff user who marked it redeemed
  toast_order_id  VARCHAR(100),             -- populated if Toast integration active
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_redemptions_user_id ON redemptions(user_id);
CREATE INDEX IF NOT EXISTS idx_redemptions_qr_token ON redemptions(qr_token);
CREATE INDEX IF NOT EXISTS idx_redemptions_status ON redemptions(status);
CREATE INDEX IF NOT EXISTS idx_redemptions_venue_id_created ON redemptions(venue_id, created_at);

-- ─── Updated_at trigger function ──────────────────────────────────────────────
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER update_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE OR REPLACE TRIGGER update_subscriptions_updated_at
  BEFORE UPDATE ON subscriptions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE OR REPLACE TRIGGER update_venues_updated_at
  BEFORE UPDATE ON venues
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE OR REPLACE TRIGGER update_deals_updated_at
  BEFORE UPDATE ON deals
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
