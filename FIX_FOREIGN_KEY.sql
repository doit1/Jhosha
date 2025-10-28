-- Fix foreign key constraint that references wrong table name
-- The constraint is pointing to "scan_base_analysis" but should point to "base_analysis"

-- Drop the incorrect foreign key
ALTER TABLE insights
  DROP CONSTRAINT IF EXISTS insights_base_analysis_id_fkey;

-- Add the correct foreign key
ALTER TABLE insights
  ADD CONSTRAINT insights_base_analysis_id_fkey
  FOREIGN KEY (base_analysis_id)
  REFERENCES base_analysis(id)
  ON DELETE CASCADE;

-- Verify
SELECT
  constraint_name,
  table_name,
  constraint_type
FROM information_schema.table_constraints
WHERE table_name = 'insights'
  AND constraint_name LIKE '%base_analysis%';
