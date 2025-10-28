const express = require('express');
const router = express.Router();
const { verifyToken } = require('../middleware/authMiddleware');
const {
  purchaseSession,
  purchaseSubscription,
  getPaymentStatus
} = require('../controllers/paymentController');

// GET payment status (check current subscription)
router.get('/status', verifyToken, getPaymentStatus);

// POST purchase session ($3 for 1 hour)
router.post('/purchase-session', verifyToken, purchaseSession);

// POST purchase monthly subscription ($10 for 30 days)
router.post('/purchase-subscription', verifyToken, purchaseSubscription);

module.exports = router;
