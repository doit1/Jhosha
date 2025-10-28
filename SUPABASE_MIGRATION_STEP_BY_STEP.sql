-- ============================================================================
-- JHOSHA PALM READING - DATABASE MIGRATION (STEP BY STEP)
-- Run each section separately in Supabase Dashboard → SQL Editor
-- Purpose: Enable historical palm reading tracking with full insights
-- ============================================================================

-- ============================================================================
-- STEP 1: Create base_analysis table
-- Run this first, wait for success
-- ============================================================================
CREATE TABLE IF NOT EXISTS base_analysis (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL,
  user_id UUID NOT NULL,
  left_hand_features JSONB NOT NULL,
  right_hand_features JSONB NOT NULL,
  ai_model VARCHAR(50) DEFAULT 'gemini-2.0-flash-exp',
  analysis_version INTEGER DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add indexes
CREATE INDEX IF NOT EXISTS idx_base_analysis_user ON base_analysis(user_id);
CREATE INDEX IF NOT EXISTS idx_base_analysis_session ON base_analysis(session_id);
CREATE INDEX IF NOT EXISTS idx_base_analysis_created ON base_analysis(created_at DESC);

COMMENT ON TABLE base_analysis IS 'Stores complete AI palm analysis for historical tracking';

-- ============================================================================
-- STEP 2: Add foreign keys to base_analysis
-- Run this second, wait for success
-- ============================================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'fk_base_analysis_session'
  ) THEN
    ALTER TABLE base_analysis
      ADD CONSTRAINT fk_base_analysis_session
      FOREIGN KEY (session_id)
      REFERENCES palm_reading_sessions(session_id)
      ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'fk_base_analysis_user'
  ) THEN
    ALTER TABLE base_analysis
      ADD CONSTRAINT fk_base_analysis_user
      FOREIGN KEY (user_id)
      REFERENCES auth.users(id)
      ON DELETE CASCADE;
  END IF;
END $$;

-- ============================================================================
-- STEP 3: Update insights table
-- Run this third, wait for success
-- ============================================================================

-- Make base_analysis_id nullable
ALTER TABLE insights ALTER COLUMN base_analysis_id DROP NOT NULL;

-- Add session_id column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'insights' AND column_name = 'session_id'
  ) THEN
    ALTER TABLE insights ADD COLUMN session_id UUID;
    ALTER TABLE insights
      ADD CONSTRAINT fk_insights_session
      FOREIGN KEY (session_id)
      REFERENCES palm_reading_sessions(session_id)
      ON DELETE CASCADE;
    CREATE INDEX idx_insights_session ON insights(session_id);
  END IF;
END $$;

-- Add reading_number column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'insights' AND column_name = 'reading_number'
  ) THEN
    ALTER TABLE insights ADD COLUMN reading_number INTEGER;
  END IF;
END $$;

-- Add foreign key for base_analysis_id
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'fk_insights_base_analysis'
  ) THEN
    ALTER TABLE insights
      ADD CONSTRAINT fk_insights_base_analysis
      FOREIGN KEY (base_analysis_id)
      REFERENCES base_analysis(id)
      ON DELETE CASCADE;
  END IF;
END $$;

-- Add indexes
CREATE INDEX IF NOT EXISTS idx_insights_user_created ON insights(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_insights_base_analysis ON insights(base_analysis_id) WHERE base_analysis_id IS NOT NULL;

-- ============================================================================
-- STEP 4: Create views
-- Run this fourth, wait for success
-- ============================================================================

CREATE OR REPLACE VIEW user_reading_history AS
SELECT
  prs.user_id,
  prs.session_id,
  prs.reading_number,
  prs.created_at as session_created_at,
  ba.created_at as analysis_date,
  prs.status,
  ba.id as base_analysis_id,
  ba.ai_model,
  ba.analysis_version,
  COUNT(DISTINCT i.id) as insights_count,
  COALESCE(array_agg(DISTINCT ic.category_name) FILTER (WHERE ic.category_name IS NOT NULL), ARRAY[]::text[]) as categories_generated
FROM palm_reading_sessions prs
LEFT JOIN base_analysis ba ON ba.session_id = prs.session_id
LEFT JOIN insights i ON i.base_analysis_id = ba.id
LEFT JOIN insight_categories ic ON ic.id = i.category_id
GROUP BY
  prs.user_id,
  prs.session_id,
  prs.reading_number,
  prs.created_at,
  prs.status,
  ba.id,
  ba.created_at,
  ba.ai_model,
  ba.analysis_version;

COMMENT ON VIEW user_reading_history IS 'Shows all palm readings per user with insight counts';

CREATE OR REPLACE VIEW insight_evolution AS
SELECT
  i.user_id,
  ic.category_name,
  ic.category_code,
  prs.reading_number,
  ba.created_at as reading_date,
  i.title,
  i.summary,
  i.content,
  ba.id as base_analysis_id
FROM insights i
JOIN insight_categories ic ON ic.id = i.category_id
JOIN base_analysis ba ON ba.id = i.base_analysis_id
JOIN palm_reading_sessions prs ON prs.session_id = ba.session_id
ORDER BY i.user_id, ic.category_code, ba.created_at DESC;

COMMENT ON VIEW insight_evolution IS 'Shows how insights evolve over time for each category';

-- ============================================================================
-- STEP 5: Enable Row Level Security
-- Run this fifth, wait for success
-- ============================================================================
ALTER TABLE base_analysis ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own base_analysis" ON base_analysis;
CREATE POLICY "Users can view own base_analysis"
  ON base_analysis FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own base_analysis" ON base_analysis;
CREATE POLICY "Users can insert own base_analysis"
  ON base_analysis FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Service role full access to base_analysis" ON base_analysis;
CREATE POLICY "Service role full access to base_analysis"
  ON base_analysis FOR ALL
  USING (auth.jwt() ->> 'role' = 'service_role');

-- ============================================================================
-- STEP 6: Create helper functions
-- Run this last
-- ============================================================================

CREATE OR REPLACE FUNCTION get_latest_reading(p_user_id UUID)
RETURNS TABLE (
  base_analysis_id UUID,
  session_id UUID,
  reading_number INTEGER,
  reading_date TIMESTAMPTZ,
  left_hand_features JSONB,
  right_hand_features JSONB,
  insights_count BIGINT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    ba.id as base_analysis_id,
    ba.session_id,
    prs.reading_number,
    ba.created_at as reading_date,
    ba.left_hand_features,
    ba.right_hand_features,
    COUNT(i.id) as insights_count
  FROM base_analysis ba
  JOIN palm_reading_sessions prs ON prs.session_id = ba.session_id
  LEFT JOIN insights i ON i.base_analysis_id = ba.id
  WHERE ba.user_id = p_user_id
  GROUP BY ba.id, ba.session_id, prs.reading_number, ba.created_at, ba.left_hand_features, ba.right_hand_features
  ORDER BY ba.created_at DESC
  LIMIT 1;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


CREATE OR REPLACE FUNCTION compare_readings(
  p_user_id UUID,
  p_reading1_id UUID,
  p_reading2_id UUID
)
RETURNS TABLE (
  category_name TEXT,
  reading1_content TEXT,
  reading2_content TEXT,
  reading1_date TIMESTAMPTZ,
  reading2_date TIMESTAMPTZ
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    ic.category_name,
    i1.content as reading1_content,
    i2.content as reading2_content,
    ba1.created_at as reading1_date,
    ba2.created_at as reading2_date
  FROM insight_categories ic
  LEFT JOIN insights i1 ON i1.category_id = ic.id AND i1.base_analysis_id = p_reading1_id
  LEFT JOIN insights i2 ON i2.category_id = ic.id AND i2.base_analysis_id = p_reading2_id
  LEFT JOIN base_analysis ba1 ON ba1.id = p_reading1_id
  LEFT JOIN base_analysis ba2 ON ba2.id = p_reading2_id
  WHERE ba1.user_id = p_user_id AND ba2.user_id = p_user_id
  ORDER BY ic.sort_order;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- VERIFICATION - Run this to check everything worked
-- ============================================================================

-- Check tables
SELECT 'base_analysis' as table_name, COUNT(*) as row_count FROM base_analysis
UNION ALL
SELECT 'insights', COUNT(*) FROM insights;

-- Check new columns
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'insights'
  AND column_name IN ('base_analysis_id', 'session_id', 'reading_number')
ORDER BY column_name;

-- Check views
SELECT table_name as view_name
FROM information_schema.views
WHERE table_name IN ('user_reading_history', 'insight_evolution')
ORDER BY table_name;

-- ============================================================================
-- SUCCESS! Migration Complete
-- ✅ base_analysis table created
-- ✅ insights table updated
-- ✅ Views and functions created
-- ✅ RLS policies enabled
-- ============================================================================
