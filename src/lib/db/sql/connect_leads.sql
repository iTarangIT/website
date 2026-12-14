-- Submissions from the public /loanonupi page.
-- Safe to run again. Run by hand against the database DATABASE_URL points at (shared with
-- the CRM). Nothing in this repo runs it automatically.
CREATE TABLE IF NOT EXISTS connect_leads (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  name       text NOT NULL,
  phone      text NOT NULL,
  address    text
);

-- The form first asked for a free-text address. Those entries are kept, so
-- address stays (now optional) and the columns that replaced it allow NULL.
ALTER TABLE connect_leads
  ALTER COLUMN address DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS city text,
  ADD COLUMN IF NOT EXISTS state text,
  ADD COLUMN IF NOT EXISTS pincode text;

CREATE INDEX IF NOT EXISTS connect_leads_created_at_idx ON connect_leads (created_at);
