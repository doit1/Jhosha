-- ============================================================================
-- MIGRATION: Fix Insights Table for Historical Palm Reading Tracking
-- Purpose: Enable tracking of palm readings over time with full history
-- ============================================================================

-- Step 1: Create base_analysis table to store AI analysis results
CREATE TABLE IF NOT EXISTS base_analysis (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Link to reading session
  session_id UUID NOT NULL,
  user_id UUID NOT NULL,

  -- Store complete palm features from AI analysis
  left_hand_features JSONB NOT NULL,
  right_hand_features JSONB NOT NULL,

  -- AI metadata
  ai_model VARCHAR(50) DEFAULT 'gemini-2.0-flash-exp',
  analysis_version INTEGER DEFAULT 1,

  -- Timestamps for historical tracking
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),

  -- Foreign keys
  CONSTRAINT fk_session FOREIGN KEY (session_id)
    REFERENCES palm_reading_sessions(session_id) ON DELETE CASCADE,
  CONSTRAINT fk_user FOREIGN KEY (user_id)
    REFERENCES auth.users(id) ON DELETE CASCADE
);

-- Step 2: Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_base_analysis_user
  ON base_analysis(user_id);

CREATE INDEX IF NOT EXISTS idx_base_analysis_session
  ON base_analysis(session_id);

CREATE INDEX IF NOT EXISTS idx_base_analysis_created
  ON base_analysis(created_at DESC);

-- Step 3: Make base_analysis_id nullable temporarily (if it exists)
ALTER TABLE insights
  ALTER COLUMN base_analysis_id DROP NOT NULL;

-- Step 4: Add foreign key constraint if not exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'insights_base_analysis_id_fkey'
  ) THEN
    ALTER TABLE insights
      ADD CONSTRAINT insights_base_analysis_id_fkey
      FOREIGN KEY (base_analysis_id)
      REFERENCES base_analysis(id) ON DELETE CASCADE;
  END IF;
END $$;

-- Step 5: Add helpful columns to insights if they don't exist
DO $$
BEGIN
  -- Add session_id for easier querying
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'insights' AND column_name = 'session_id'
  ) THEN
    ALTER TABLE insights ADD COLUMN session_id UUID;
    ALTER TABLE insights ADD CONSTRAINT insights_session_id_fkey
      FOREIGN KEY (session_id) REFERENCES palm_reading_sessions(session_id) ON DELETE CASCADE;
  END IF;

  -- Add reading_number for quick reference
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'insights' AND column_name = 'reading_number'
  ) THEN
    ALTER TABLE insights ADD COLUMN reading_number INTEGER;
  END IF;
END $$;

-- Step 6: Create indexes on insights for historical queries
CREATE INDEX IF NOT EXISTS idx_insights_user_created
  ON insights(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_insights_session
  ON insights(session_id);

CREATE INDEX IF NOT EXISTS idx_insights_base_analysis
  ON insights(base_analysis_id) WHERE base_analysis_id IS NOT NULL;

-- Step 7: Add helpful view for historical comparisons
CREATE OR REPLACE VIEW user_reading_history AS
SELECT
  prs.user_id,
  prs.session_id,
  prs.reading_number,
  prs.created_at as reading_date,
  ba.id as base_analysis_id,
  ba.ai_model,
  COUNT(DISTINCT i.id) as insights_generated,
  array_agg(DISTINCT ic.category_name ORDER BY ic.category_name) as categories
FROM palm_reading_sessions prs
LEFT JOIN base_analysis ba ON ba.session_id = prs.session_id
LEFT JOIN insights i ON i.base_analysis_id = ba.id
LEFT JOIN insight_categories ic ON ic.id = i.category_id
GROUP BY prs.user_id, prs.session_id, prs.reading_number, prs.created_at, ba.id, ba.ai_model;

-- Step 8: Add helpful comments
COMMENT ON TABLE base_analysis IS 'Stores raw AI analysis of palm features for historical tracking';
COMMENT ON COLUMN base_analysis.left_hand_features IS 'Complete JSON of left hand palm features from AI';
COMMENT ON COLUMN base_analysis.right_hand_features IS 'Complete JSON of right hand palm features from AI';
COMMENT ON VIEW user_reading_history IS 'View showing all historical palm readings per user with insight counts';

-- ============================================================================
-- VERIFICATION QUERIES
-- ============================================================================

-- Check if tables were created successfully
SELECT
  'base_analysis' as table_name,
  COUNT(*) as record_count
FROM base_analysis
UNION ALL
SELECT
  'insights' as table_name,
  COUNT(*) as record_count
FROM insights;

-- ============================================================================
-- SUCCESS!
-- ============================================================================
-- You can now:
-- 1. Track every palm reading with full history
-- 2. Compare readings over time
-- 3. Show users how their life has evolved
-- 4. Generate insights with proper foreign key relationships
-- ============================================================================
