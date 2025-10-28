// Generate insights for existing session with palm images
require('dotenv').config();
const supabase = require('./config/supabase');
const aiService = require('./utils/aiService');

const sessionId = '4b088806-7f56-4418-86e0-8f3134ac2c85'; // Session with both hands uploaded

async function generateInsights() {
  try {
    console.log('\n🔮 Generating Insights for Production Session\n');
    console.log('='.repeat(60));
    console.log(`Session ID: ${sessionId}\n`);

    // Step 1: Fetch session
    console.log('1️⃣  Fetching session...');
    const { data: session, error: sessionError } = await supabase
      .from('palm_reading_sessions')
      .select('*')
      .eq('session_id', sessionId)
      .single();

    if (sessionError || !session) {
      console.error('❌ Session not found:', sessionError);
      return;
    }

    console.log('   ✅ Session found');
    console.log(`   User ID: ${session.user_id}`);
    console.log(`   Status: ${session.status}`);
    console.log(`   Left Hand: ${session.left_hand_uploaded ? '✅' : '❌'}`);
    console.log(`   Right Hand: ${session.right_hand_uploaded ? '✅' : '❌'}`);

    // Step 2: Fetch palm scans
    console.log('\n2️⃣  Fetching palm scans...');
    const { data: scans, error: scansError } = await supabase
      .from('palm_scans')
      .select('*')
      .eq('session_id', sessionId)
      .in('hand_type', ['left', 'right']);

    if (scansError || !scans || scans.length !== 2) {
      console.error('❌ Error fetching scans:', scansError);
      return;
    }

    const leftHandScan = scans.find(s => s.hand_type === 'left');
    const rightHandScan = scans.find(s => s.hand_type === 'right');

    console.log('   ✅ Found both hand scans');
    console.log(`   Left hand image: ${leftHandScan.image_url.substring(0, 50)}...`);
    console.log(`   Right hand image: ${rightHandScan.image_url.substring(0, 50)}...`);

    // Step 3: Analyze palm images with AI
    console.log('\n3️⃣  Analyzing palm images with AI...');
    console.log('   (This may take 30-60 seconds...)\n');

    const leftHandFeatures = await aiService.analyzePalmImage(leftHandScan.image_url);
    console.log('   ✅ Left hand analyzed');

    const rightHandFeatures = await aiService.analyzePalmImage(rightHandScan.image_url);
    console.log('   ✅ Right hand analyzed');

    // Step 4: Store base analysis
    console.log('\n4️⃣  Saving base analysis...');
    const { data: baseAnalysis, error: baseError } = await supabase
      .from('base_analysis')
      .insert({
        session_id: sessionId,
        user_id: session.user_id,
        left_hand_features: leftHandFeatures,
        right_hand_features: rightHandFeatures,
        ai_model: process.env.GEMINI_MODEL || 'gemini-2.0-flash-exp',
        analysis_version: 1
      })
      .select()
      .single();

    if (baseError) {
      console.error('❌ Error saving base analysis:', baseError);
      return;
    }

    console.log('   ✅ Base analysis saved');
    console.log(`   Analysis ID: ${baseAnalysis.id}`);

    // Step 5: Get FREE insight categories
    console.log('\n5️⃣  Fetching free insight categories...');
    const { data: freeCategories, error: catError } = await supabase
      .from('insight_categories')
      .select('*')
      .eq('is_free', true)
      .order('category_name');

    if (catError) {
      console.error('❌ Error fetching categories:', catError);
      return;
    }

    console.log(`   ✅ Found ${freeCategories.length} free categories\n`);

    // Step 6: Generate insights for each category
    console.log('6️⃣  Generating insights for each category...\n');
    const generatedInsights = [];

    for (const category of freeCategories) {
      console.log(`   📝 Generating: ${category.category_name}...`);

      const insightPrompt = `Based on palm reading analysis of BOTH hands:

LEFT HAND (past, potential, inherited traits):
- Life line: ${JSON.stringify(leftHandFeatures.life_line)}
- Heart line: ${JSON.stringify(leftHandFeatures.heart_line)}
- Head line: ${JSON.stringify(leftHandFeatures.head_line)}
- Fate line: ${JSON.stringify(leftHandFeatures.fate_line)}

RIGHT HAND (present, reality, developed traits):
- Life line: ${JSON.stringify(rightHandFeatures.life_line)}
- Heart line: ${JSON.stringify(rightHandFeatures.heart_line)}
- Head line: ${JSON.stringify(rightHandFeatures.head_line)}
- Fate line: ${JSON.stringify(rightHandFeatures.fate_line)}

Generate a detailed insight for category: ${category.category_name}

Provide a comprehensive reading that compares both hands and explains:
1. What the left hand reveals about natural tendencies
2. What the right hand shows about current reality
3. How these differ and what that means
4. Actionable guidance

Keep it engaging, accurate, and helpful (200-300 words).`;

      const insightText = await aiService.generateInsightText(insightPrompt);

      // Save insight
      const { data: insight, error: insightError } = await supabase
        .from('insights')
        .insert({
          scan_id: leftHandScan.id,
          user_id: session.user_id,
          session_id: sessionId,
          category_id: category.id,
          base_analysis_id: baseAnalysis.id,
          reading_number: session.reading_number,
          title: `${category.category_name} Insight`,
          summary: insightText.substring(0, 200),
          content: insightText
        })
        .select()
        .single();

      if (insightError) {
        console.error(`   ❌ Error saving ${category.category_name}:`, insightError);
      } else {
        console.log(`   ✅ Saved: ${category.category_name}`);
        generatedInsights.push({
          id: insight.id,
          category: category.category_name,
          title: insight.title,
          content: insightText,
          created_at: insight.created_at
        });
      }
    }

    // Step 7: Update session status
    console.log('\n7️⃣  Updating session status...');
    await supabase
      .from('palm_reading_sessions')
      .update({
        status: 'analyzed',
        analyzed_at: new Date().toISOString()
      })
      .eq('session_id', sessionId);

    console.log('   ✅ Session marked as analyzed');

    // Final summary
    console.log('\n' + '='.repeat(60));
    console.log('\n✅ INSIGHTS GENERATED SUCCESSFULLY!\n');
    console.log(`Session ID: ${sessionId}`);
    console.log(`Total Insights: ${generatedInsights.length}`);
    console.log(`Base Analysis ID: ${baseAnalysis.id}`);
    console.log('\n📊 Generated Insights:\n');

    generatedInsights.forEach((insight, index) => {
      console.log(`${index + 1}. ${insight.category}`);
      console.log(`   ID: ${insight.id}`);
      console.log(`   Preview: ${insight.content.substring(0, 100)}...`);
      console.log('');
    });

    console.log('='.repeat(60) + '\n');

  } catch (error) {
    console.error('\n❌ ERROR:', error);
    console.error(error.stack);
  }
}

generateInsights();
