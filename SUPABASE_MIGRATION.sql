-- ============================================================================
-- JHOSHA PALM READING - DATABASE MIGRATION
-- Run this in Supabase Dashboard → SQL Editor
-- Purpose: Enable historical palm reading tracking with full insights
-- ============================================================================

-- Step 1: Create base_analysis table
-- This stores the raw AI analysis for each reading (historical tracking)
-- ============================================================================
CREATE TABLE IF NOT EXISTS base_analysis (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Links
  session_id UUID NOT NULL,
  user_id UUID NOT NULL,

  -- Complete palm features from AI
  left_hand_features JSONB NOT NULL,
  right_hand_features JSONB NOT NULL,

  -- AI metadata
  ai_model VARCHAR(50) DEFAULT 'gemini-2.0-flash-exp',
  analysis_version INTEGER DEFAULT 1,

  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),

  -- Foreign keys with cascade delete
  CONSTRAINT fk_base_analysis_session
    FOREIGN KEY (session_id)
    REFERENCES palm_reading_sessions(session_id)
    ON DELETE CASCADE,

  CONSTRAINT fk_base_analysis_user
    FOREIGN KEY (user_id)
    REFERENCES auth.users(id)
    ON DELETE CASCADE
);

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_base_analysis_user
  ON base_analysis(user_id);

CREATE INDEX IF NOT EXISTS idx_base_analysis_session
  ON base_analysis(session_id);

CREATE INDEX IF NOT EXISTS idx_base_analysis_created
  ON base_analysis(created_at DESC);

-- Add comment
COMMENT ON TABLE base_analysis IS 'Stores complete AI palm analysis for historical tracking and comparison';


-- Step 2: Update insights table
-- Make base_analysis_id nullable and add session_id for easier queries
-- ============================================================================

-- Make base_analysis_id nullable (insights can exist temporarily without it)
ALTER TABLE insights
  ALTER COLUMN base_analysis_id DROP NOT NULL;

-- Add session_id column if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'insights' AND column_name = 'session_id'
  ) THEN
    ALTER TABLE insights ADD COLUMN session_id UUID;

    -- Add foreign key
    ALTER TABLE insights
      ADD CONSTRAINT fk_insights_session
      FOREIGN KEY (session_id)
      REFERENCES palm_reading_sessions(session_id)
      ON DELETE CASCADE;

    -- Add index
    CREATE INDEX idx_insights_session ON insights(session_id);
  END IF;
END $$;

-- Add reading_number column if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'insights' AND column_name = 'reading_number'
  ) THEN
    ALTER TABLE insights ADD COLUMN reading_number INTEGER;
  END IF;
END $$;

-- Add foreign key constraint for base_analysis_id if not exists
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

-- Add indexes on insights for better query performance
CREATE INDEX IF NOT EXISTS idx_insights_user_created
  ON insights(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_insights_base_analysis
  ON insights(base_analysis_id)
  WHERE base_analysis_id IS NOT NULL;


-- Step 3: Create helpful view for historical comparisons
-- ============================================================================
CREATE OR REPLACE VIEW user_reading_history AS
SELECT
  prs.user_id,
  prs.session_id,
  prs.reading_number,
  prs.created_at as reading_date,
  prs.status,
  ba.id as base_analysis_id,
  ba.ai_model,
  ba.analysis_version,
  COUNT(DISTINCT i.id) as insights_count,
  array_agg(DISTINCT ic.category_name ORDER BY ic.category_name) as categories_generated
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
  ba.ai_model,
  ba.analysis_version;

-- Add comment
COMMENT ON VIEW user_reading_history IS 'Shows all palm readings per user with insight counts for easy historical tracking';


-- Step 4: Create view for insight comparison across readings
-- ============================================================================
CREATE OR REPLACE VIEW insight_evolution AS
SELECT
  i.user_id,
  ic.category_name,
  ic.category_code,
  prs.reading_number,
  prs.created_at as reading_date,
  i.title,
  i.summary,
  i.content,
  ba.id as base_analysis_id
FROM insights i
JOIN insight_categories ic ON ic.id = i.category_id
JOIN base_analysis ba ON ba.id = i.base_analysis_id
JOIN palm_reading_sessions prs ON prs.session_id = ba.session_id
ORDER BY i.user_id, ic.category_code, prs.created_at DESC;

-- Add comment
COMMENT ON VIEW insight_evolution IS 'Shows how insights evolve over time for each category per user';


-- Step 5: Enable Row Level Security (RLS) on new table
-- ============================================================================
ALTER TABLE base_analysis ENABLE ROW LEVEL SECURITY;

-- Policy: Users can only see their own analyses
CREATE POLICY "Users can view own base_analysis"
  ON base_analysis FOR SELECT
  USING (auth.uid() = user_id);

-- Policy: Users can insert their own analyses
CREATE POLICY "Users can insert own base_analysis"
  ON base_analysis FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Policy: Service role can do everything (for backend)
CREATE POLICY "Service role full access to base_analysis"
  ON base_analysis FOR ALL
  USING (auth.jwt() ->> 'role' = 'service_role');


-- Step 6: Add helpful functions
-- ============================================================================

-- Function to get user's latest reading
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

-- Function to compare two readings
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
-- VERIFICATION QUERIES (Run these after migration to verify success)
-- ============================================================================

-- Check if base_analysis table was created
SELECT
  table_name,
  (SELECT COUNT(*) FROM base_analysis) as row_count
FROM information_schema.tables
WHERE table_name = 'base_analysis';

-- Check if insights table was updated correctly
SELECT
  column_name,
  data_type,
  is_nullable
FROM information_schema.columns
WHERE table_name = 'insights'
  AND column_name IN ('base_analysis_id', 'session_id', 'reading_number')
ORDER BY column_name;

-- Check if views were created
SELECT
  table_name as view_name
FROM information_schema.views
WHERE table_name IN ('user_reading_history', 'insight_evolution')
ORDER BY table_name;

-- Check if RLS policies were created
SELECT
  schemaname,
  tablename,
  policyname
FROM pg_policies
WHERE tablename = 'base_analysis'
ORDER BY policyname;

-- ============================================================================
-- SUCCESS!
-- ============================================================================
-- Migration complete! Your database now supports:
-- ✅ Historical palm reading tracking
-- ✅ Insight comparison across readings
-- ✅ Secure RLS policies
-- ✅ Helper functions and views
--
-- Next step: Update your backend code to use base_analysis table
-- Reference: UPDATED_INSIGHTS_CONTROLLER.md
-- ============================================================================
