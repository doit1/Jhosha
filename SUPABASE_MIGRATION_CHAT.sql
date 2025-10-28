-- =====================================================
-- Migration: Add Chat Functionality to Insights Table
-- =====================================================
-- This migration adds minimal fields to support multi-topic chat insights
-- while maintaining backward compatibility with existing data.

-- Add new columns for chat functionality
ALTER TABLE insights
ADD COLUMN IF NOT EXISTS user_question TEXT,
ADD COLUMN IF NOT EXISTS detected_topics TEXT[],
ADD COLUMN IF NOT EXISTS insight_type VARCHAR(50) DEFAULT 'generated',
ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();

-- Update existing records to mark them as 'generated' insights
UPDATE insights
SET insight_type = 'generated'
WHERE insight_type IS NULL;

-- Add helpful comments
COMMENT ON COLUMN insights.user_question IS 'User question that triggered this insight (NULL for auto-generated insights)';
COMMENT ON COLUMN insights.detected_topics IS 'Array of topics in this insight (e.g., [''career'', ''love'', ''health''])';
COMMENT ON COLUMN insights.insight_type IS 'Type: ''generated'' (auto-created) or ''chat'' (user-asked)';

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_insights_session_created
ON insights(session_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_insights_type
ON insights(insight_type);

-- GIN index for array search on detected_topics
CREATE INDEX IF NOT EXISTS idx_insights_topics
ON insights USING GIN(detected_topics);

-- Create helpful view for chat history
CREATE OR REPLACE VIEW chat_history AS
SELECT
  i.id,
  i.session_id,
  i.user_id,
  i.user_question,
  i.content AS insight_response,
  i.detected_topics,
  i.insight_type,
  i.created_at,
  ic.category_name,
  ic.category_code,
  ic.is_free
FROM insights i
LEFT JOIN insight_categories ic ON i.category_id = ic.id
ORDER BY i.session_id, i.created_at ASC;

COMMENT ON VIEW chat_history IS 'Complete chat and insight history per session with topics';

-- =====================================================
-- USAGE EXAMPLES:
-- =====================================================
-- Query chat insights for a session:
-- SELECT * FROM chat_history WHERE session_id = 'your-session-id';

-- Find insights about specific topic:
-- SELECT * FROM insights WHERE 'career' = ANY(detected_topics);

-- Get last 5 insights for a session:
-- SELECT * FROM insights
-- WHERE session_id = 'your-session-id'
-- ORDER BY created_at DESC
-- LIMIT 5;
