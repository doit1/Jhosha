-- ============================================================================
-- JHOSHA PALM READING - SIMPLE DATABASE MIGRATION
-- Run this in Supabase Dashboard → SQL Editor
-- Purpose: Enable historical palm reading tracking with full insights
-- ============================================================================

-- Step 1: Create base_analysis table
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

CREATE INDEX IF NOT EXISTS idx_base_analysis_user ON base_analysis(user_id);
CREATE INDEX IF NOT EXISTS idx_base_analysis_session ON base_analysis(session_id);
CREATE INDEX IF NOT EXISTS idx_base_analysis_created ON base_analysis(created_at DESC);

-- Step 2: Add foreign keys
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

-- Step 3: Update insights table
-- ============================================================================
ALTER TABLE insights ALTER COLUMN base_analysis_id DROP NOT NULL;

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

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'insights' AND column_name = 'reading_number'
  ) THEN
    ALTER TABLE insights ADD COLUMN reading_number INTEGER;
  END IF;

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

CREATE INDEX IF NOT EXISTS idx_insights_user_created ON insights(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_insights_base_analysis ON insights(base_analysis_id) WHERE base_analysis_id IS NOT NULL;

-- Step 4: Enable RLS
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
-- SUCCESS! Core tables created
-- Next: Run SUPABASE_VIEWS.sql to create views and functions
-- ============================================================================
