-- Make category_id nullable for chat insights
-- This allows follow-up questions to be stored without a specific category

ALTER TABLE insights
ALTER COLUMN category_id DROP NOT NULL;

-- Add comment explaining why this can be null
COMMENT ON COLUMN insights.category_id IS 'Category ID - NULL for chat/follow-up insights that span multiple topics';

-- Verify the change
SELECT column_name, is_nullable, data_type
FROM information_schema.columns
WHERE table_name = 'insights' AND column_name IN ('category_id', 'user_question', 'insight_type');
