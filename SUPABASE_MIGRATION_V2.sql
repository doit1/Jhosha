-- ============================================================================
-- JHOSHA PALM READING - DATABASE MIGRATION V2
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

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_base_analysis_user ON base_analysis(user_id);
CREATE INDEX IF NOT EXISTS idx_base_analysis_session ON base_analysis(session_id);
CREATE INDEX IF NOT EXISTS idx_base_analysis_created ON base_analysis(created_at DESC);

-- Step 2: Add foreign keys to base_analysis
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

-- Step 3: Update insights table - make base_analysis_id nullable
-- ============================================================================
DO $$
BEGIN
  -- Check if base_analysis_id column exists and is NOT NULL
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'insights'
      AND column_name = 'base_analysis_id'
      AND is_nullable = 'NO'
  ) THEN
    ALTER TABLE insights ALTER COLUMN base_analysis_id DROP NOT NULL;
    RAISE NOTICE 'Made base_analysis_id nullable';
  ELSE
    RAISE NOTICE 'base_analysis_id is already nullable or does not exist';
  END IF;
END $$;

-- Step 4: Add session_id column to insights
-- ============================================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'insights' AND column_name = 'session_id'
  ) THEN
    ALTER TABLE insights ADD COLUMN session_id UUID;
    RAISE NOTICE 'Added session_id column';
  ELSE
    RAISE NOTICE 'session_id column already exists';
  END IF;
END $$;

-- Step 5: Add foreign key for session_id
-- ============================================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'fk_insights_session'
  ) THEN
    ALTER TABLE insights
      ADD CONSTRAINT fk_insights_session
      FOREIGN KEY (session_id)
      REFERENCES palm_reading_sessions(session_id)
      ON DELETE CASCADE;
    RAISE NOTICE 'Added foreign key for session_id';
  ELSE
    RAISE NOTICE 'Foreign key for session_id already exists';
  END IF;
END $$;

-- Step 6: Create index on session_id
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_insights_session ON insights(session_id);

-- Step 7: Add reading_number column to insights
-- ============================================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'insights' AND column_name = 'reading_number'
  ) THEN
    ALTER TABLE insights ADD COLUMN reading_number INTEGER;
    RAISE NOTICE 'Added reading_number column';
  ELSE
    RAISE NOTICE 'reading_number column already exists';
  END IF;
END $$;

-- Step 8: Add foreign key for base_analysis_id
-- ============================================================================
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
    RAISE NOTICE 'Added foreign key for base_analysis_id';
  ELSE
    RAISE NOTICE 'Foreign key for base_analysis_id already exists';
  END IF;
END $$;

-- Step 9: Create additional indexes
-- ============================================================================
-- Create index on base_analysis_id only (created_at index removed as column may not exist)
CREATE INDEX IF NOT EXISTS idx_insights_base_analysis ON insights(base_analysis_id) WHERE base_analysis_id IS NOT NULL;

-- Add created_at index only if column exists
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'insights' AND column_name = 'created_at'
  ) THEN
    CREATE INDEX IF NOT EXISTS idx_insights_user_created ON insights(user_id, created_at DESC);
    RAISE NOTICE 'Created index on insights(user_id, created_at)';
  ELSE
    RAISE NOTICE 'Skipped created_at index - column does not exist';
  END IF;
END $$;

-- Step 10: Enable Row Level Security
-- ============================================================================
ALTER TABLE base_analysis ENABLE ROW LEVEL SECURITY;

-- Step 11: Create RLS policies
-- ============================================================================
DO $$
BEGIN
  -- Drop existing policies if they exist
  DROP POLICY IF EXISTS "Users can view own base_analysis" ON base_analysis;
  DROP POLICY IF EXISTS "Users can insert own base_analysis" ON base_analysis;
  DROP POLICY IF EXISTS "Service role full access to base_analysis" ON base_analysis;

  -- Create new policies
  CREATE POLICY "Users can view own base_analysis"
    ON base_analysis FOR SELECT
    USING (auth.uid() = user_id);

  CREATE POLICY "Users can insert own base_analysis"
    ON base_analysis FOR INSERT
    WITH CHECK (auth.uid() = user_id);

  CREATE POLICY "Service role full access to base_analysis"
    ON base_analysis FOR ALL
    USING (auth.jwt() ->> 'role' = 'service_role');

  RAISE NOTICE 'RLS policies created successfully';
END $$;

-- ============================================================================
-- VERIFICATION
-- ============================================================================
SELECT 'base_analysis table created' as status;

SELECT
  column_name,
  data_type,
  is_nullable
FROM information_schema.columns
WHERE table_name = 'insights'
  AND column_name IN ('base_analysis_id', 'session_id', 'reading_number')
ORDER BY column_name;

-- ============================================================================
-- SUCCESS! Migration Part 1 Complete
-- Next: Run SUPABASE_VIEWS.sql
-- ============================================================================
