-- ============================================================================
-- JHOSHA PALM READING - VIEWS AND FUNCTIONS
-- Run this AFTER SUPABASE_MIGRATION_SIMPLE.sql succeeds
-- Purpose: Create views and helper functions for historical tracking
-- ============================================================================

-- Step 1: Create user_reading_history view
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

-- Step 2: Create insight_evolution view
-- ============================================================================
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

-- Step 3: Create get_latest_reading function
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

-- Step 4: Create compare_readings function
-- ============================================================================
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
-- VERIFICATION
-- ============================================================================

-- Check views
SELECT table_name as view_name
FROM information_schema.views
WHERE table_name IN ('user_reading_history', 'insight_evolution')
ORDER BY table_name;

-- Check functions
SELECT routine_name
FROM information_schema.routines
WHERE routine_name IN ('get_latest_reading', 'compare_readings')
ORDER BY routine_name;

-- ============================================================================
-- SUCCESS! All views and functions created
-- ✅ user_reading_history view
-- ✅ insight_evolution view
-- ✅ get_latest_reading function
-- ✅ compare_readings function
-- ============================================================================
