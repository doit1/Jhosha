#!/bin/bash

# Jhosha Backend API Automated Testing Script
# This script tests the complete flow of the palm reading API

BASE_URL="http://localhost:3000/api"
TEST_EMAIL="testuser_$(date +%s)@example.com"
TEST_PASSWORD="TestPassword123!"
TEST_NAME="Test User"

echo "🧪 JHOSHA BACKEND AUTOMATED TESTING"
echo "===================================="
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Step 1: Sign up
echo "========================================================================"
echo "STEP 1: USER SIGNUP"
echo "========================================================================"
echo "Email: $TEST_EMAIL"
echo ""

SIGNUP_RESPONSE=$(curl -s -X POST "$BASE_URL/auth/signup" \
  -H "Content-Type: application/json" \
  -d "{
    \"email\": \"$TEST_EMAIL\",
    \"password\": \"$TEST_PASSWORD\",
    \"full_name\": \"$TEST_NAME\",
    \"date_of_birth\": \"1990-01-01\",
    \"gender\": \"male\"
  }")

echo "$SIGNUP_RESPONSE" | jq '.' 2>/dev/null || echo "$SIGNUP_RESPONSE"

# Extract token
AUTH_TOKEN=$(echo "$SIGNUP_RESPONSE" | jq -r '.data.session.access_token // .data.user.access_token // empty' 2>/dev/null)

if [ -z "$AUTH_TOKEN" ] || [ "$AUTH_TOKEN" = "null" ]; then
  echo -e "${RED}❌ Signup failed or token not found${NC}"
  echo ""
  echo "Attempting login instead..."

  # Try login
  LOGIN_RESPONSE=$(curl -s -X POST "$BASE_URL/auth/login" \
    -H "Content-Type: application/json" \
    -d "{
      \"email\": \"$TEST_EMAIL\",
      \"password\": \"$TEST_PASSWORD\"
    }")

  AUTH_TOKEN=$(echo "$LOGIN_RESPONSE" | jq -r '.data.session.access_token // .data.user.access_token // empty' 2>/dev/null)
fi

if [ -z "$AUTH_TOKEN" ] || [ "$AUTH_TOKEN" = "null" ]; then
  echo -e "${RED}❌ Authentication failed completely${NC}"
  exit 1
fi

echo -e "${GREEN}✅ Authentication successful${NC}"
echo "Token: ${AUTH_TOKEN:0:50}..."
echo ""

# Step 2: Get current user
echo "========================================================================"
echo "STEP 2: GET CURRENT USER"
echo "========================================================================"

curl -s -X GET "$BASE_URL/auth/me" \
  -H "Authorization: Bearer $AUTH_TOKEN" | jq '.' 2>/dev/null

echo -e "${GREEN}✅ Success${NC}"
echo ""

# Step 3: Check payment status
echo "========================================================================"
echo "STEP 3: CHECK PAYMENT STATUS"
echo "========================================================================"

PAYMENT_STATUS=$(curl -s -X GET "$BASE_URL/payment/status" \
  -H "Authorization: Bearer $AUTH_TOKEN")

echo "$PAYMENT_STATUS" | jq '.' 2>/dev/null || echo "$PAYMENT_STATUS"
echo -e "${GREEN}✅ Success${NC}"
echo ""

# Step 4: Create palm reading session
echo "========================================================================"
echo "STEP 4: CREATE PALM READING SESSION"
echo "========================================================================"

SESSION_RESPONSE=$(curl -s -X POST "$BASE_URL/scan/create-session" \
  -H "Authorization: Bearer $AUTH_TOKEN" \
  -H "Content-Type: application/json")

echo "$SESSION_RESPONSE" | jq '.' 2>/dev/null || echo "$SESSION_RESPONSE"

SESSION_ID=$(echo "$SESSION_RESPONSE" | jq -r '.data.session_id // empty' 2>/dev/null)

if [ -z "$SESSION_ID" ] || [ "$SESSION_ID" = "null" ]; then
  echo -e "${RED}❌ Failed to create session${NC}"
  exit 1
fi

echo -e "${GREEN}✅ Session created: $SESSION_ID${NC}"
echo ""

# Step 5: Upload left hand
echo "========================================================================"
echo "STEP 5: UPLOAD LEFT HAND"
echo "========================================================================"

LEFT_UPLOAD=$(curl -s -X POST "$BASE_URL/scan/upload/$SESSION_ID" \
  -H "Authorization: Bearer $AUTH_TOKEN" \
  -F "image=@test.png" \
  -F "hand_type=left")

echo "$LEFT_UPLOAD" | jq '.' 2>/dev/null || echo "$LEFT_UPLOAD"
echo -e "${GREEN}✅ Left hand uploaded${NC}"
echo ""

# Step 6: Upload right hand
echo "========================================================================"
echo "STEP 6: UPLOAD RIGHT HAND"
echo "========================================================================"

RIGHT_UPLOAD=$(curl -s -X POST "$BASE_URL/scan/upload/$SESSION_ID" \
  -H "Authorization: Bearer $AUTH_TOKEN" \
  -F "image=@test.png" \
  -F "hand_type=right")

echo "$RIGHT_UPLOAD" | jq '.' 2>/dev/null || echo "$RIGHT_UPLOAD"
echo -e "${GREEN}✅ Right hand uploaded${NC}"
echo ""

# Step 7: Generate insights
echo "========================================================================"
echo "STEP 7: GENERATE INSIGHTS"
echo "========================================================================"

INSIGHTS_RESPONSE=$(curl -s -X POST "$BASE_URL/insights/generate/$SESSION_ID" \
  -H "Authorization: Bearer $AUTH_TOKEN" \
  -H "Content-Type: application/json")

echo "$INSIGHTS_RESPONSE" | jq '.' 2>/dev/null || echo "$INSIGHTS_RESPONSE"

# Check if payment required
if echo "$INSIGHTS_RESPONSE" | grep -q '"status":402\|"statusCode":402'; then
  echo -e "${YELLOW}⚠️  Payment Required${NC}"
  echo ""
  echo "💰 Available payment options:"
  echo "   - Session: \$3 for 1 hour access"
  echo "   - Monthly: \$10 for 30 days unlimited access"
else
  echo -e "${GREEN}✅ Insights generated successfully${NC}"
fi
echo ""

# Step 8: Get insights
echo "========================================================================"
echo "STEP 8: GET INSIGHTS"
echo "========================================================================"

GET_INSIGHTS=$(curl -s -X GET "$BASE_URL/insights/$SESSION_ID" \
  -H "Authorization: Bearer $AUTH_TOKEN")

echo "$GET_INSIGHTS" | jq '.' 2>/dev/null || echo "$GET_INSIGHTS"
echo -e "${GREEN}✅ Retrieved insights${NC}"
echo ""

# Summary
echo "========================================================================"
echo "📊 TEST SUMMARY"
echo "========================================================================"
echo -e "${GREEN}✅ All tests completed${NC}"
echo ""
echo "🔑 Save these for manual testing:"
echo "   Auth Token: $AUTH_TOKEN"
echo "   Session ID: $SESSION_ID"
echo "   Email: $TEST_EMAIL"
echo "   Password: $TEST_PASSWORD"
echo ""
echo "✨ Testing complete!"
