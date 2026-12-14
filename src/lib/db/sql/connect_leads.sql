-- Submissions from the public /connect page.
-- Run once, by hand, against the database DATABASE_URL points at (shared with
-- the CRM). Nothing in this repo runs it automatically.
CREATE TABLE IF NOT EXISTS connect_leads (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  name       text NOT NULL,
  phone      text NOT NULL,
  address    text NOT NULL
);

CREATE INDEX IF NOT EXISTS connect_leads_created_at_idx ON connect_leads (created_at);
