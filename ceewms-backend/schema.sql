CREATE TABLE IF NOT EXISTS counties (id SERIAL PRIMARY KEY, code INT UNIQUE NOT NULL, name TEXT UNIQUE NOT NULL, status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','inactive')), created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS sub_counties (id SERIAL PRIMARY KEY, county_id INT NOT NULL REFERENCES counties(id), name TEXT NOT NULL, UNIQUE (county_id, name));
CREATE TABLE IF NOT EXISTS wards (id SERIAL PRIMARY KEY, county_id INT NOT NULL REFERENCES counties(id), sub_county_id INT NOT NULL REFERENCES sub_counties(id), name TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS users (id SERIAL PRIMARY KEY, county_id INT REFERENCES counties(id), name TEXT NOT NULL, email TEXT UNIQUE, phone TEXT UNIQUE, password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('national_admin','county_admin','legal_officer','officer','cwo_supervisor','finance','waste_officer','citizen')), status TEXT NOT NULL DEFAULT 'active', created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS audit_logs (id BIGSERIAL PRIMARY KEY, county_id INT REFERENCES counties(id), user_id INT REFERENCES users(id), action TEXT NOT NULL, record_type TEXT, record_id TEXT, old_value JSONB, new_value JSONB, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS county_enforcement_rules (id SERIAL PRIMARY KEY, county_id INT NOT NULL REFERENCES counties(id), offence_name TEXT NOT NULL, classification TEXT, description TEXT, created_by INT REFERENCES users(id), created_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE (county_id, offence_name));
CREATE TABLE IF NOT EXISTS enforcement_rule_versions (id SERIAL PRIMARY KEY, rule_id INT NOT NULL REFERENCES county_enforcement_rules(id), county_id INT NOT NULL REFERENCES counties(id), version_no INT NOT NULL,
  penalty_amount NUMERIC(12,2) NOT NULL CHECK (penalty_amount >= 0), cwo_hours INT CHECK (cwo_hours >= 0), legal_reference TEXT, effective_date DATE, status TEXT NOT NULL DEFAULT 'draft',
  created_by INT REFERENCES users(id), approved_by INT REFERENCES users(id), approved_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE (rule_id, version_no));
ALTER TABLE enforcement_rule_versions DROP CONSTRAINT IF EXISTS enforcement_rule_versions_status_check;
ALTER TABLE enforcement_rule_versions ADD CONSTRAINT enforcement_rule_versions_status_check CHECK (status IN ('draft','in_review','approved','published','superseded','retired'));
CREATE SEQUENCE IF NOT EXISTS ticket_seq START 100000;
CREATE TABLE IF NOT EXISTS tickets (id SERIAL PRIMARY KEY, ticket_no TEXT UNIQUE NOT NULL, client_id TEXT UNIQUE, county_id INT NOT NULL REFERENCES counties(id), rule_version_id INT NOT NULL REFERENCES enforcement_rule_versions(id),
  offence_name TEXT NOT NULL, penalty_amount NUMERIC(12,2) NOT NULL, cwo_hours INT, offender_name TEXT NOT NULL, offender_id_number TEXT NOT NULL, offender_phone TEXT NOT NULL, ward TEXT, latitude NUMERIC(9,6), longitude NUMERIC(9,6), description TEXT,
  status TEXT NOT NULL DEFAULT 'issued' CHECK (status IN ('issued','paid','cwo_active','cwo_completed','disputed','cancelled')), issued_by INT NOT NULL REFERENCES users(id), issued_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS tickets_county_idx ON tickets (county_id, issued_at DESC);
CREATE TABLE IF NOT EXISTS ticket_evidence (id SERIAL PRIMARY KEY, county_id INT NOT NULL REFERENCES counties(id), ticket_id INT NOT NULL REFERENCES tickets(id), file_path TEXT NOT NULL, mime TEXT, uploaded_by INT REFERENCES users(id), created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS payments (id SERIAL PRIMARY KEY, county_id INT NOT NULL REFERENCES counties(id), ticket_id INT REFERENCES tickets(id), reference TEXT UNIQUE, amount NUMERIC(12,2), status TEXT NOT NULL DEFAULT 'pending', reconciled BOOLEAN NOT NULL DEFAULT false, created_by INT, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS cwo_orders (id SERIAL PRIMARY KEY, county_id INT NOT NULL REFERENCES counties(id), ticket_id INT NOT NULL REFERENCES tickets(id), required_hours INT NOT NULL, completed_hours INT NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'assigned', supervisor_id INT REFERENCES users(id), created_by INT, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS disputes (id SERIAL PRIMARY KEY, county_id INT NOT NULL REFERENCES counties(id), ticket_id INT NOT NULL REFERENCES tickets(id), statement TEXT, status TEXT NOT NULL DEFAULT 'submitted', submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(), created_by INT);
CREATE TABLE IF NOT EXISTS community_reports (id SERIAL PRIMARY KEY, county_id INT NOT NULL REFERENCES counties(id), category TEXT, ward TEXT, description TEXT, latitude NUMERIC(9,6), longitude NUMERIC(9,6), status TEXT NOT NULL DEFAULT 'submitted', created_by INT, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS waste_categories (id SERIAL PRIMARY KEY, county_id INT NOT NULL REFERENCES counties(id), name TEXT NOT NULL, bin_colour TEXT, schedule TEXT, created_by INT);
CREATE TABLE IF NOT EXISTS inspections (id SERIAL PRIMARY KEY, county_id INT NOT NULL REFERENCES counties(id), site_type TEXT, ward TEXT, result TEXT, date DATE, created_by INT);
CREATE TABLE IF NOT EXISTS notifications (id SERIAL PRIMARY KEY, county_id INT REFERENCES counties(id), user_id INT REFERENCES users(id), message TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS county_payment_settings (
  county_id INT PRIMARY KEY REFERENCES counties(id),
  provider TEXT NOT NULL,
  channel TEXT NOT NULL,
  account_format TEXT NOT NULL DEFAULT '{ticket_no}',
  instructions TEXT,
  active BOOLEAN NOT NULL DEFAULT false,
  updated_by INT REFERENCES users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS offender_email TEXT;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS access_token TEXT UNIQUE;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS id_verification TEXT NOT NULL DEFAULT 'unverified' CHECK (id_verification IN ('unverified','verified','mismatch'));
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS id_verified_at TIMESTAMPTZ;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS id_verification_source TEXT;
CREATE TABLE IF NOT EXISTS dispute_history (
  id SERIAL PRIMARY KEY,
  dispute_id INT NOT NULL REFERENCES disputes(id),
  county_id INT NOT NULL REFERENCES counties(id),
  action TEXT NOT NULL,
  note TEXT,
  actor_id INT REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS cwo_sessions (
  id SERIAL PRIMARY KEY,
  cwo_id INT NOT NULL REFERENCES cwo_orders(id),
  county_id INT NOT NULL REFERENCES counties(id),
  hours INT NOT NULL CHECK (hours > 0 AND hours <= 12),
  work_date DATE NOT NULL,
  location TEXT,
  note TEXT,
  recorded_by INT REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE cwo_orders ADD COLUMN IF NOT EXISTS verified_by INT REFERENCES users(id);
ALTER TABLE cwo_orders ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ;
ALTER TABLE cwo_orders DROP CONSTRAINT IF EXISTS cwo_orders_status_check;
ALTER TABLE cwo_orders ADD CONSTRAINT cwo_orders_status_check CHECK (status IN ('assigned','in_progress','completed','cancelled'));
ALTER TABLE community_reports ADD COLUMN IF NOT EXISTS tracking_code TEXT UNIQUE;
ALTER TABLE community_reports ADD COLUMN IF NOT EXISTS contact_email TEXT;
CREATE TABLE IF NOT EXISTS report_updates (
  id SERIAL PRIMARY KEY,
  report_id INT NOT NULL REFERENCES community_reports(id),
  county_id INT NOT NULL REFERENCES counties(id),
  status TEXT NOT NULL,
  note TEXT,
  actor_id INT REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE users ADD COLUMN IF NOT EXISTS ward TEXT;

CREATE TABLE IF NOT EXISTS staff_invites (
  id SERIAL PRIMARY KEY,
  county_id INT NOT NULL REFERENCES counties(id),
  email TEXT NOT NULL,
  phone TEXT,
  full_name TEXT,
  role TEXT NOT NULL CHECK (role IN ('legal_officer','officer','cwo_supervisor','finance','waste_officer')),
  ward TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','used','revoked')),
  invited_by INT REFERENCES users(id),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT now() + interval '14 days',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS staff_invites_one_pending ON staff_invites (lower(email)) WHERE status = 'pending';

CREATE TABLE IF NOT EXISTS otp_codes (
  id SERIAL PRIMARY KEY,
  purpose TEXT NOT NULL,
  email TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  attempts INT NOT NULL DEFAULT 0,
  used BOOLEAN NOT NULL DEFAULT false,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS otp_email_idx ON otp_codes (lower(email), purpose);
CREATE TABLE IF NOT EXISTS citizen_ticket_links (
  user_id INT NOT NULL REFERENCES users(id),
  ticket_id INT NOT NULL REFERENCES tickets(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, ticket_id)
);
CREATE TABLE IF NOT EXISTS claim_attempts (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id),
  ok BOOLEAN NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE tickets ADD COLUMN IF NOT EXISTS gps_accuracy_m NUMERIC(8,1);
ALTER TABLE community_reports ADD COLUMN IF NOT EXISTS gps_accuracy_m NUMERIC(8,1);
CREATE TABLE IF NOT EXISTS report_evidence (
  id SERIAL PRIMARY KEY,
  county_id INT NOT NULL REFERENCES counties(id),
  report_id INT NOT NULL REFERENCES community_reports(id),
  file_path TEXT NOT NULL,
  mime TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS county_branding (
  county_id INT PRIMARY KEY REFERENCES counties(id),
  primary_color TEXT CHECK (primary_color ~ '^#[0-9a-fA-F]{6}$'),
  logo_path TEXT,
  logo_mime TEXT,
  updated_by INT REFERENCES users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);