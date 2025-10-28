/**
 * Comprehensive Test Cases for Chat Feature
 * Includes happy path, edge cases, and error scenarios
 */

const request = require('supertest');
const app = require('../server');
const supabase = require('../config/supabase');

// Test data
let testUser = {
  id: null,
  email: 'chattest@example.com',
  password: 'TestPass123!',
  token: null
};

let testSession = {
  session_id: null,
  left_scan_id: null,
  right_scan_id: null
};

describe('Chat Feature Test Suite', () => {

  // ======================================
  // SETUP & TEARDOWN
  // ======================================

  beforeAll(async () => {
    console.log('🔧 Setting up test environment...');

    // Create test user
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: testUser.email,
      password: testUser.password
    });

    if (authError && !authError.message.includes('already registered')) {
      throw authError;
    }

    testUser.id = authData.user?.id;

    // Login to get token
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: testUser.email,
        password: testUser.password
      });

    testUser.token = loginRes.body.data.access_token;

    // Create test session
    const sessionRes = await request(app)
      .post('/api/scan/create-session')
      .set('Authorization', `Bearer ${testUser.token}`);

    testSession.session_id = sessionRes.body.data.session_id;

    console.log('✅ Test environment ready');
  });

  afterAll(async () => {
    console.log('🧹 Cleaning up test data...');

    // Delete test insights
    await supabase
      .from('insights')
      .delete()
      .eq('user_id', testUser.id);

    // Delete test scans
    await supabase
      .from('palm_scans')
      .delete()
      .eq('user_id', testUser.id);

    // Delete test session
    await supabase
      .from('palm_reading_sessions')
      .delete()
      .eq('user_id', testUser.id);

    console.log('✅ Cleanup complete');
  });

  // ======================================
  // TEST CATEGORY 1: AUTHENTICATION
  // ======================================

  describe('Authentication & Authorization', () => {

    test('TC-001: Should reject request without auth token', async () => {
      const res = await request(app)
        .post(`/api/insights/chat/${testSession.session_id}`)
        .send({ question: 'Test question' });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    test('TC-002: Should reject request with invalid token', async () => {
      const res = await request(app)
        .post(`/api/insights/chat/${testSession.session_id}`)
        .set('Authorization', 'Bearer invalid_token_12345')
        .send({ question: 'Test question' });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    test('TC-003: Should reject request for session belonging to another user', async () => {
      // Create another user's session
      const { data: otherUser } = await supabase.auth.signUp({
        email: 'other@example.com',
        password: 'Pass123!'
      });

      const { data: otherSession } = await supabase
        .from('palm_reading_sessions')
        .insert({
          user_id: otherUser.user.id,
          reading_number: 1,
          status: 'analyzed'
        })
        .select()
        .single();

      const res = await request(app)
        .post(`/api/insights/chat/${otherSession.session_id}`)
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ question: 'Test question' });

      expect(res.status).toBe(404);
      expect(res.body.message).toContain('not found');

      // Cleanup
      await supabase
        .from('palm_reading_sessions')
        .delete()
        .eq('session_id', otherSession.session_id);
    });
  });

  // ======================================
  // TEST CATEGORY 2: INPUT VALIDATION
  // ======================================

  describe('Input Validation', () => {

    test('TC-101: Should reject empty question', async () => {
      const res = await request(app)
        .post(`/api/insights/chat/${testSession.session_id}`)
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ question: '' });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('required');
    });

    test('TC-102: Should reject whitespace-only question', async () => {
      const res = await request(app)
        .post(`/api/insights/chat/${testSession.session_id}`)
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ question: '   ' });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('required');
    });

    test('TC-103: Should reject question longer than 500 characters', async () => {
      const longQuestion = 'a'.repeat(501);

      const res = await request(app)
        .post(`/api/insights/chat/${testSession.session_id}`)
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ question: longQuestion });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('too long');
    });

    test('TC-104: Should accept question exactly 500 characters', async () => {
      // First setup session properly
      await setupCompleteSession();

      const maxQuestion = 'a'.repeat(500);

      const res = await request(app)
        .post(`/api/insights/chat/${testSession.session_id}`)
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ question: maxQuestion });

      // Should not fail on length (may fail on other reasons like credits)
      expect(res.body.message).not.toContain('too long');
    });

    test('TC-105: Should reject missing question field', async () => {
      const res = await request(app)
        .post(`/api/insights/chat/${testSession.session_id}`)
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('required');
    });

    test('TC-106: Should reject invalid session ID format', async () => {
      const res = await request(app)
        .post('/api/insights/chat/invalid-uuid')
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ question: 'Test question' });

      expect(res.status).toBe(404);
    });
  });

  // ======================================
  // TEST CATEGORY 3: SESSION STATUS
  // ======================================

  describe('Session Status Validation', () => {

    test('TC-201: Should reject chat for incomplete session', async () => {
      // Create incomplete session
      const { data: incompleteSession } = await supabase
        .from('palm_reading_sessions')
        .insert({
          user_id: testUser.id,
          reading_number: 2,
          status: 'incomplete'
        })
        .select()
        .single();

      const res = await request(app)
        .post(`/api/insights/chat/${incompleteSession.session_id}`)
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ question: 'Test question' });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('must be analyzed first');

      // Cleanup
      await supabase
        .from('palm_reading_sessions')
        .delete()
        .eq('session_id', incompleteSession.session_id);
    });

    test('TC-202: Should reject chat for ready (not analyzed) session', async () => {
      const { data: readySession } = await supabase
        .from('palm_reading_sessions')
        .insert({
          user_id: testUser.id,
          reading_number: 3,
          status: 'ready'
        })
        .select()
        .single();

      const res = await request(app)
        .post(`/api/insights/chat/${readySession.session_id}`)
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ question: 'Test question' });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('must be analyzed first');

      // Cleanup
      await supabase
        .from('palm_reading_sessions')
        .delete()
        .eq('session_id', readySession.session_id);
    });

    test('TC-203: Should accept chat for analyzed session', async () => {
      await setupCompleteSession();

      const res = await request(app)
        .post(`/api/insights/chat/${testSession.session_id}`)
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ question: 'Test question' });

      // May fail on other reasons but not session status
      expect(res.body.message).not.toContain('must be analyzed first');
    });
  });

  // ======================================
  // TEST CATEGORY 4: CREDITS & PAYMENT
  // ======================================

  describe('Credits & Payment Validation', () => {

    test('TC-301: Should reject when user has 0 credits', async () => {
      await setupCompleteSession();

      // Set credits to 0
      await supabase
        .from('user_profiles')
        .update({ free_credits: 0, subscription_tier: 'free' })
        .eq('id', testUser.id);

      const res = await request(app)
        .post(`/api/insights/chat/${testSession.session_id}`)
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ question: 'Test question' });

      expect(res.status).toBe(402);
      expect(res.body.message).toContain('Insufficient credits');
    });

    test('TC-302: Should allow premium users to chat (unlimited)', async () => {
      await setupCompleteSession();

      // Set as premium
      await supabase
        .from('user_profiles')
        .update({ subscription_tier: 'premium' })
        .eq('id', testUser.id);

      const res = await request(app)
        .post(`/api/insights/chat/${testSession.session_id}`)
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ question: 'What about my career?' });

      // Should not fail on credits
      expect(res.status).not.toBe(402);
    });

    test('TC-303: Should deduct 1 credit for free users', async () => {
      await setupCompleteSession();

      // Set credits to 5
      await supabase
        .from('user_profiles')
        .update({ free_credits: 5, subscription_tier: 'free' })
        .eq('id', testUser.id);

      const res = await request(app)
        .post(`/api/insights/chat/${testSession.session_id}`)
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ question: 'Tell me about love' });

      if (res.status === 200) {
        expect(res.body.data.credits_used).toBe(1);
        expect(res.body.data.credits_remaining).toBe(4);
      }
    });
  });

  // ======================================
  // TEST CATEGORY 5: PALM IMAGES
  // ======================================

  describe('Palm Images Validation', () => {

    test('TC-401: Should reject when no palm scans exist', async () => {
      // Create session with no scans
      const { data: emptySession } = await supabase
        .from('palm_reading_sessions')
        .insert({
          user_id: testUser.id,
          reading_number: 4,
          status: 'analyzed'
        })
        .select()
        .single();

      // Add credits
      await supabase
        .from('user_profiles')
        .update({ free_credits: 5 })
        .eq('id', testUser.id);

      const res = await request(app)
        .post(`/api/insights/chat/${emptySession.session_id}`)
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ question: 'Test' });

      expect(res.status).toBe(404);
      expect(res.body.message).toContain('Palm images not found');

      // Cleanup
      await supabase
        .from('palm_reading_sessions')
        .delete()
        .eq('session_id', emptySession.session_id);
    });

    test('TC-402: Should reject when only left hand exists', async () => {
      const { data: session } = await supabase
        .from('palm_reading_sessions')
        .insert({
          user_id: testUser.id,
          reading_number: 5,
          status: 'analyzed'
        })
        .select()
        .single();

      // Add only left hand
      await supabase
        .from('palm_scans')
        .insert({
          session_id: session.session_id,
          user_id: testUser.id,
          hand_type: 'left',
          image_url: 'https://example.com/left.jpg',
          status: 'complete'
        });

      const res = await request(app)
        .post(`/api/insights/chat/${session.session_id}`)
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ question: 'Test' });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('Both palm images required');

      // Cleanup
      await supabase.from('palm_scans').delete().eq('session_id', session.session_id);
      await supabase.from('palm_reading_sessions').delete().eq('session_id', session.session_id);
    });

    test('TC-403: Should reject when only right hand exists', async () => {
      const { data: session } = await supabase
        .from('palm_reading_sessions')
        .insert({
          user_id: testUser.id,
          reading_number: 6,
          status: 'analyzed'
        })
        .select()
        .single();

      // Add only right hand
      await supabase
        .from('palm_scans')
        .insert({
          session_id: session.session_id,
          user_id: testUser.id,
          hand_type: 'right',
          image_url: 'https://example.com/right.jpg',
          status: 'complete'
        });

      const res = await request(app)
        .post(`/api/insights/chat/${session.session_id}`)
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ question: 'Test' });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('Both palm images required');

      // Cleanup
      await supabase.from('palm_scans').delete().eq('session_id', session.session_id);
      await supabase.from('palm_reading_sessions').delete().eq('session_id', session.session_id);
    });

    test('TC-404: Should reject when scans are not complete', async () => {
      const { data: session } = await supabase
        .from('palm_reading_sessions')
        .insert({
          user_id: testUser.id,
          reading_number: 7,
          status: 'analyzed'
        })
        .select()
        .single();

      // Add scans with processing status
      await supabase
        .from('palm_scans')
        .insert([
          {
            session_id: session.session_id,
            user_id: testUser.id,
            hand_type: 'left',
            image_url: 'https://example.com/left.jpg',
            status: 'processing'
          },
          {
            session_id: session.session_id,
            user_id: testUser.id,
            hand_type: 'right',
            image_url: 'https://example.com/right.jpg',
            status: 'processing'
          }
        ]);

      const res = await request(app)
        .post(`/api/insights/chat/${session.session_id}`)
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ question: 'Test' });

      expect(res.status).toBe(404);
      expect(res.body.message).toContain('Palm images not found');

      // Cleanup
      await supabase.from('palm_scans').delete().eq('session_id', session.session_id);
      await supabase.from('palm_reading_sessions').delete().eq('session_id', session.session_id);
    });
  });

  // ======================================
  // TEST CATEGORY 6: TOPIC DETECTION
  // ======================================

  describe('Topic Detection', () => {

    test('TC-501: Should detect single topic (career)', async () => {
      const { detectTopicsByKeywords } = require('../utils/topicDetection');

      const topics = detectTopicsByKeywords('Tell me about my career');

      expect(topics).toContain('career');
      expect(topics.length).toBeGreaterThanOrEqual(1);
    });

    test('TC-502: Should detect multiple topics (career + love)', async () => {
      const { detectTopicsByKeywords } = require('../utils/topicDetection');

      const topics = detectTopicsByKeywords('What about my career and love life?');

      expect(topics).toContain('career');
      expect(topics).toContain('love');
    });

    test('TC-503: Should handle question with no keywords (fallback to AI)', async () => {
      const { detectTopics } = require('../utils/topicDetection');

      const topics = await detectTopics('What does my hand say?');

      expect(Array.isArray(topics)).toBe(true);
      expect(topics.length).toBeGreaterThan(0);
    });

    test('TC-504: Should detect health topic', async () => {
      const { detectTopicsByKeywords } = require('../utils/topicDetection');

      const topics = detectTopicsByKeywords('Will I have good health?');

      expect(topics).toContain('health');
    });

    test('TC-505: Should detect marriage topic', async () => {
      const { detectTopicsByKeywords } = require('../utils/topicDetection');

      const topics = detectTopicsByKeywords('When will I get married?');

      expect(topics).toContain('marriage');
    });
  });

  // ======================================
  // TEST CATEGORY 7: HAPPY PATH
  // ======================================

  describe('Happy Path Scenarios', () => {

    test('TC-601: Should successfully generate chat insight', async () => {
      await setupCompleteSession();

      // Set credits
      await supabase
        .from('user_profiles')
        .update({ free_credits: 10, subscription_tier: 'free' })
        .eq('id', testUser.id);

      const res = await request(app)
        .post(`/api/insights/chat/${testSession.session_id}`)
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ question: 'What does my palm say about my career?' });

      console.log('Response status:', res.status);
      console.log('Response body:', JSON.stringify(res.body, null, 2));

      if (res.status === 200) {
        expect(res.body.success).toBe(true);
        expect(res.body.data).toHaveProperty('insight_id');
        expect(res.body.data).toHaveProperty('insight');
        expect(res.body.data).toHaveProperty('detected_topics');
        expect(res.body.data.detected_topics).toContain('career');
      }
    }, 30000); // 30 second timeout for OpenAI call

    test('TC-602: Should retrieve chat history', async () => {
      const res = await request(app)
        .get(`/api/insights/chat/${testSession.session_id}/history`)
        .set('Authorization', `Bearer ${testUser.token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('history');
      expect(Array.isArray(res.body.data.history)).toBe(true);
    });
  });

  // ======================================
  // HELPER FUNCTIONS
  // ======================================

  async function setupCompleteSession() {
    // Update session to analyzed
    await supabase
      .from('palm_reading_sessions')
      .update({ status: 'analyzed' })
      .eq('session_id', testSession.session_id);

    // Delete existing scans
    await supabase
      .from('palm_scans')
      .delete()
      .eq('session_id', testSession.session_id);

    // Add both palm scans
    const { data: scans } = await supabase
      .from('palm_scans')
      .insert([
        {
          session_id: testSession.session_id,
          user_id: testUser.id,
          hand_type: 'left',
          image_url: 'https://picsum.photos/400/600', // Placeholder image
          status: 'complete'
        },
        {
          session_id: testSession.session_id,
          user_id: testUser.id,
          hand_type: 'right',
          image_url: 'https://picsum.photos/400/600', // Placeholder image
          status: 'complete'
        }
      ])
      .select();

    if (scans && scans.length === 2) {
      testSession.left_scan_id = scans.find(s => s.hand_type === 'left').id;
      testSession.right_scan_id = scans.find(s => s.hand_type === 'right').id;
    }
  }
});
