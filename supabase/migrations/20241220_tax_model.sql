-- ============================================================================
-- GLOBAL TAX MODEL SCHEMA
-- Migration: 20241220_tax_model.sql
-- ============================================================================

-- ============================================================================
-- 1. EXTEND ASSETS TABLE WITH TAX PROFILE FIELDS
-- ============================================================================

ALTER TABLE assets ADD COLUMN IF NOT EXISTS tax_wrapper VARCHAR(20) DEFAULT 'taxable';
ALTER TABLE assets ADD COLUMN IF NOT EXISTS tax_wrapper_custom VARCHAR(100);
ALTER TABLE assets ADD COLUMN IF NOT EXISTS income_classification VARCHAR(30) DEFAULT 'other';

-- Capital Gains Profile
ALTER TABLE assets ADD COLUMN IF NOT EXISTS capital_gains_applicable BOOLEAN DEFAULT true;
ALTER TABLE assets ADD COLUMN IF NOT EXISTS cost_basis DECIMAL(15,2);
ALTER TABLE assets ADD COLUMN IF NOT EXISTS acquisition_date DATE;
ALTER TABLE assets ADD COLUMN IF NOT EXISTS planned_disposal_date DATE;
ALTER TABLE assets ADD COLUMN IF NOT EXISTS planned_disposal_age INT;

-- Estate/Inheritance
ALTER TABLE assets ADD COLUMN IF NOT EXISTS included_in_estate BOOLEAN DEFAULT true;
ALTER TABLE assets ADD COLUMN IF NOT EXISTS beneficiary_type VARCHAR(20);
ALTER TABLE assets ADD COLUMN IF NOT EXISTS transfer_restrictions TEXT;

-- Lifecycle Behaviour
ALTER TABLE assets ADD COLUMN IF NOT EXISTS income_start_trigger VARCHAR(20) DEFAULT 'immediately';
ALTER TABLE assets ADD COLUMN IF NOT EXISTS income_start_age INT;
ALTER TABLE assets ADD COLUMN IF NOT EXISTS growth_stop_trigger VARCHAR(20) DEFAULT 'never';
ALTER TABLE assets ADD COLUMN IF NOT EXISTS growth_stop_age INT;
ALTER TABLE assets ADD COLUMN IF NOT EXISTS end_state_action VARCHAR(20) DEFAULT 'retain';
ALTER TABLE assets ADD COLUMN IF NOT EXISTS end_state_age INT;


-- ============================================================================
-- 2. ASSET OWNERSHIP TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS asset_ownership (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id UUID REFERENCES assets(id) ON DELETE CASCADE,
  owner_type VARCHAR(20) NOT NULL DEFAULT 'primary',
  ownership_percentage DECIMAL(5,2) DEFAULT 100.00,
  income_attribution_rule VARCHAR(20) DEFAULT 'proportional',
  custom_income_split DECIMAL(5,2),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE asset_ownership ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Users can only see ownership for their own assets
CREATE POLICY "Users can manage their asset ownership" ON asset_ownership
  FOR ALL USING (
    asset_id IN (SELECT id FROM assets WHERE user_id = auth.uid())
  );


-- ============================================================================
-- 3. TAX EVENTS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS tax_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  asset_id UUID REFERENCES assets(id) ON DELETE CASCADE,
  event_type VARCHAR(30) NOT NULL,
  event_date DATE,
  event_age INT,
  amount DECIMAL(15,2),
  classification VARCHAR(30),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE tax_events ENABLE ROW LEVEL SECURITY;

-- RLS Policy
CREATE POLICY "Users can manage their tax events" ON tax_events
  FOR ALL USING (user_id = auth.uid());


-- ============================================================================
-- 4. JURISDICTIONS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS jurisdictions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(10) UNIQUE NOT NULL,
  name VARCHAR(100) NOT NULL,
  tax_year_start_month INT DEFAULT 1,
  tax_year_start_day INT DEFAULT 1,
  currency VARCHAR(3) DEFAULT 'USD',
  version INT DEFAULT 1,
  effective_from DATE,
  effective_until DATE,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);


-- ============================================================================
-- 5. JURISDICTION INCOME BANDS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS jurisdiction_income_bands (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  jurisdiction_id UUID REFERENCES jurisdictions(id) ON DELETE CASCADE,
  income_classification VARCHAR(30),
  band_order INT NOT NULL,
  threshold_lower DECIMAL(15,2),
  threshold_upper DECIMAL(15,2),
  rate DECIMAL(5,4) NOT NULL,
  band_name VARCHAR(50)
);


-- ============================================================================
-- 6. JURISDICTION ALLOWANCES TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS jurisdiction_allowances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  jurisdiction_id UUID REFERENCES jurisdictions(id) ON DELETE CASCADE,
  allowance_type VARCHAR(50) NOT NULL,
  amount DECIMAL(15,2) NOT NULL,
  income_taper_threshold DECIMAL(15,2),
  taper_rate DECIMAL(5,4)
);


-- ============================================================================
-- 7. JURISDICTION CGT RULES TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS jurisdiction_cgt_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  jurisdiction_id UUID REFERENCES jurisdictions(id) ON DELETE CASCADE,
  asset_type VARCHAR(30),
  holding_period_months INT,
  short_term_rate DECIMAL(5,4),
  long_term_rate DECIMAL(5,4),
  primary_residence_exempt BOOLEAN DEFAULT false
);


-- ============================================================================
-- 8. JURISDICTION PENSION RULES TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS jurisdiction_pension_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  jurisdiction_id UUID REFERENCES jurisdictions(id) ON DELETE CASCADE,
  pension_wrapper VARCHAR(30),
  contribution_deductible BOOLEAN,
  growth_taxable BOOLEAN,
  withdrawal_taxable BOOLEAN,
  early_withdrawal_penalty DECIMAL(5,4),
  min_access_age INT,
  required_distribution_age INT
);


-- ============================================================================
-- 9. USER JURISDICTIONS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS user_jurisdictions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  jurisdiction_id UUID REFERENCES jurisdictions(id),
  is_primary BOOLEAN DEFAULT true,
  residency_status VARCHAR(20) DEFAULT 'expat',
  tax_residency_start DATE,
  tax_residency_end DATE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE user_jurisdictions ENABLE ROW LEVEL SECURITY;

-- RLS Policy
CREATE POLICY "Users can manage their jurisdiction settings" ON user_jurisdictions
  FOR ALL USING (user_id = auth.uid());


-- ============================================================================
-- 10. SEED DATA: JURISDICTIONS
-- ============================================================================

INSERT INTO jurisdictions (code, name, tax_year_start_month, tax_year_start_day, currency)
VALUES 
  ('BH', 'Bahrain', 1, 1, 'BHD'),
  ('UK', 'United Kingdom', 4, 6, 'GBP'),
  ('US', 'United States', 1, 1, 'USD')
ON CONFLICT (code) DO NOTHING;


-- ============================================================================
-- 11. SEED DATA: BAHRAIN RULES (Zero Tax for most)
-- ============================================================================

-- Bahrain has no income tax bands (0% for all)
INSERT INTO jurisdiction_income_bands (jurisdiction_id, band_order, threshold_lower, threshold_upper, rate, band_name)
SELECT id, 1, 0, 999999999, 0.0000, 'Zero Rate'
FROM jurisdictions WHERE code = 'BH'
ON CONFLICT DO NOTHING;

-- Bahrain has no capital gains tax
INSERT INTO jurisdiction_cgt_rules (jurisdiction_id, short_term_rate, long_term_rate, primary_residence_exempt)
SELECT id, 0.0000, 0.0000, true
FROM jurisdictions WHERE code = 'BH'
ON CONFLICT DO NOTHING;

-- Bahrain SIO allowances (stored as negative numbers to indicate contributions)
INSERT INTO jurisdiction_allowances (jurisdiction_id, allowance_type, amount)
SELECT id, 'sio_employee_rate', 0.07
FROM jurisdictions WHERE code = 'BH'
ON CONFLICT DO NOTHING;

INSERT INTO jurisdiction_allowances (jurisdiction_id, allowance_type, amount)
SELECT id, 'sio_employer_rate', 0.12
FROM jurisdictions WHERE code = 'BH'
ON CONFLICT DO NOTHING;

INSERT INTO jurisdiction_allowances (jurisdiction_id, allowance_type, amount)
SELECT id, 'sio_salary_cap', 4000
FROM jurisdictions WHERE code = 'BH'
ON CONFLICT DO NOTHING;


-- ============================================================================
-- 12. SEED DATA: UK PROGRESSIVE TAX BANDS (2024/25)
-- ============================================================================

-- UK Income Tax Bands
INSERT INTO jurisdiction_income_bands (jurisdiction_id, band_order, threshold_lower, threshold_upper, rate, band_name)
SELECT id, 1, 0, 12570, 0.0000, 'Personal Allowance'
FROM jurisdictions WHERE code = 'UK'
ON CONFLICT DO NOTHING;

INSERT INTO jurisdiction_income_bands (jurisdiction_id, band_order, threshold_lower, threshold_upper, rate, band_name)
SELECT id, 2, 12571, 50270, 0.2000, 'Basic Rate'
FROM jurisdictions WHERE code = 'UK'
ON CONFLICT DO NOTHING;

INSERT INTO jurisdiction_income_bands (jurisdiction_id, band_order, threshold_lower, threshold_upper, rate, band_name)
SELECT id, 3, 50271, 125140, 0.4000, 'Higher Rate'
FROM jurisdictions WHERE code = 'UK'
ON CONFLICT DO NOTHING;

INSERT INTO jurisdiction_income_bands (jurisdiction_id, band_order, threshold_lower, threshold_upper, rate, band_name)
SELECT id, 4, 125141, 999999999, 0.4500, 'Additional Rate'
FROM jurisdictions WHERE code = 'UK'
ON CONFLICT DO NOTHING;

-- UK Allowances
INSERT INTO jurisdiction_allowances (jurisdiction_id, allowance_type, amount, income_taper_threshold, taper_rate)
SELECT id, 'personal_allowance', 12570, 100000, 0.50
FROM jurisdictions WHERE code = 'UK'
ON CONFLICT DO NOTHING;

INSERT INTO jurisdiction_allowances (jurisdiction_id, allowance_type, amount)
SELECT id, 'dividend_allowance', 500
FROM jurisdictions WHERE code = 'UK'
ON CONFLICT DO NOTHING;

INSERT INTO jurisdiction_allowances (jurisdiction_id, allowance_type, amount)
SELECT id, 'cgt_annual_exempt', 3000
FROM jurisdictions WHERE code = 'UK'
ON CONFLICT DO NOTHING;

-- UK CGT Rules
INSERT INTO jurisdiction_cgt_rules (jurisdiction_id, short_term_rate, long_term_rate, primary_residence_exempt)
SELECT id, 0.20, 0.20, true
FROM jurisdictions WHERE code = 'UK'
ON CONFLICT DO NOTHING;
