const express = require('express');
const router = express.Router();
const {
  createRazorpayOrder,
  verifyPayment,
  razorpayWebhook,
  getRazorpayKey,
  getPaymentDetails,
} = require('../controllers/paymentController');
const { protect } = require('../middleware/authMiddleware');

// ── Webhook — MUST be before any body parser ──────────────────
// express.raw gives us a Buffer — required for signature verification
router.post(
  '/webhook',
  express.raw({ type: '*/*' }), // accepts any content-type as raw buffer
  razorpayWebhook
);

// ── Public ────────────────────────────────────────────────────
router.get('/key', getRazorpayKey);

// ── Protected ─────────────────────────────────────────────────
router.use(protect);
router.post('/create-order', createRazorpayOrder);
router.post('/verify', verifyPayment);
router.get('/:orderId', getPaymentDetails);

module.exports = router;