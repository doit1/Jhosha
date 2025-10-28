# Database Migration Instructions

## Overview
This migration enables historical palm reading tracking so users can see how their readings have changed over time.

## Files Created
1. **SUPABASE_MIGRATION_SIMPLE.sql** - Creates tables and RLS policies
2. **SUPABASE_VIEWS.sql** - Creates views and helper functions
3. **insightsController.js** - Updated to save insights properly

## Migration Steps

### Step 1: Run SUPABASE_MIGRATION_SIMPLE.sql
Open Supabase Dashboard → SQL Editor and run the entire content of `SUPABASE_MIGRATION_SIMPLE.sql`.

This will:
- Create `base_analysis` table to store complete AI palm analysis
- Add `session_id` and `reading_number` columns to `insights` table
- Set up foreign keys and indexes
- Enable Row Level Security (RLS) policies

Wait for success message before proceeding.

### Step 2: Run SUPABASE_VIEWS.sql
In the same SQL Editor, run the entire content of `SUPABASE_VIEWS.sql`.

This will:
- Create `user_reading_history` view for tracking all readings
- Create `insight_evolution` view for comparing insights over time
- Create `get_latest_reading()` function
- Create `compare_readings()` function

### Step 3: Restart Your Backend
```bash
# Stop the server
pkill -f "node server.js"

# Start the server
node server.js
```

## What Changed in Code

### insightsController.js
**Added (after line 98):**
- Saves complete palm analysis to `base_analysis` table
- Links insights to `base_analysis_id` for historical tracking
- Includes `session_id` and `reading_number` in insights

**Key additions:**
1. Create `base_analysis` record after palm feature extraction
2. Link each insight to the `base_analysis_id`
3. Store `reading_number` with each insight
4. Return `base_analysis_id` in API response

## Database Schema Changes

### New Table: base_analysis
```sql
- id (UUID, primary key)
- session_id (UUID, references palm_reading_sessions)
- user_id (UUID, references auth.users)
- left_hand_features (JSONB) - Complete AI analysis of left hand
- right_hand_features (JSONB) - Complete AI analysis of right hand
- ai_model (VARCHAR) - Model used (gemini-2.0-flash-exp)
- analysis_version (INTEGER) - Version tracking
- created_at (TIMESTAMPTZ) - When analysis was performed
- updated_at (TIMESTAMPTZ) - Last update
```

### Updated Table: insights
**New columns:**
- `session_id` (UUID) - Link to palm_reading_session
- `reading_number` (INTEGER) - Which reading # this is for the user
- `base_analysis_id` (nullable) - Link to the source analysis

## How to Use Historical Tracking

### Query user's reading history:
```sql
SELECT * FROM user_reading_history
WHERE user_id = '<user-uuid>'
ORDER BY analysis_date DESC;
```

### Compare insights across readings:
```sql
SELECT * FROM insight_evolution
WHERE user_id = '<user-uuid>'
  AND category_code = 'personality'
ORDER BY reading_date DESC;
```

### Get user's latest reading:
```sql
SELECT * FROM get_latest_reading('<user-uuid>');
```

### Compare two specific readings:
```sql
SELECT * FROM compare_readings(
  '<user-uuid>',
  '<reading1-base-analysis-id>',
  '<reading2-base-analysis-id>'
);
```

## Testing After Migration

1. **Create a test user** (if not already exists)
2. **Upload palm images** for both hands
3. **Generate insights** via `/api/insights/generate`
4. **Verify data:**
   ```bash
   node -e "
   const supabase = require('./config/supabase');

   async function test() {
     const userId = '<your-test-user-id>';

     // Check base_analysis
     const { data: ba } = await supabase
       .from('base_analysis')
       .select('*')
       .eq('user_id', userId);
     console.log('Base analyses:', ba);

     // Check insights
     const { data: insights } = await supabase
       .from('insights')
       .select('*, base_analysis_id, session_id, reading_number')
       .eq('user_id', userId);
     console.log('Insights:', insights);
   }

   test().then(() => process.exit(0));
   "
   ```

## Benefits

✅ **Complete Historical Record** - Every analysis saved with full palm features
✅ **Time Tracking** - Each reading has timestamp and reading_number
✅ **Easy Comparisons** - Views make it simple to compare readings over time
✅ **User Engagement** - Show users "how you've changed since last reading"
✅ **Data Integrity** - Foreign keys prevent orphaned records
✅ **Scalable** - Supports unlimited readings per user

## Troubleshooting

### Error: "table base_analysis does not exist"
- Make sure you ran `SUPABASE_MIGRATION_SIMPLE.sql` first
- Check Supabase dashboard → Database → Tables to verify table exists

### Error: "column created_at does not exist"
- This means you're using the old migration file
- Use `SUPABASE_MIGRATION_SIMPLE.sql` followed by `SUPABASE_VIEWS.sql`

### Insights not saving
- Check console logs for error messages
- Verify `base_analysis_id` is being returned from the insert
- Check RLS policies allow service role to insert

### Views not working
- Make sure base_analysis table exists first
- Run `SUPABASE_VIEWS.sql` separately after `SUPABASE_MIGRATION_SIMPLE.sql`

## Support
If you encounter issues:
1. Check Supabase logs in Dashboard → Logs
2. Check backend console logs
3. Verify all migration steps completed successfully
