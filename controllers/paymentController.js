const Razorpay = require('razorpay');
const crypto = require('crypto');
const Order = require('../models/orderModel');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');

// ── Initialize Razorpay ──────────────────────────────────────────
const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

// ── Create Razorpay order ────────────────────────────────────────
// Called after placeOrder — creates a Razorpay payment session
exports.createRazorpayOrder = catchAsync(async (req, res, next) => {
  const { orderId } = req.body;

  // Find our order
  const order = await Order.findOne({ _id: orderId, user: req.user._id });
  if (!order) return next(new AppError('Order not found', 404));

  if (order.isPaid) return next(new AppError('Order is already paid', 400));
  if (order.status === 'cancelled') {
    return next(new AppError('Cannot pay for a cancelled order', 400));
  }

  // Create Razorpay order
  const razorpayOrder = await razorpay.orders.create({
    amount: Math.round(order.totalPrice * 100), // Razorpay takes amount in paise
    currency: 'INR',
    receipt: `receipt_${order._id}`,
    notes: {
      orderId: order._id.toString(),
      userId: req.user._id.toString(),
    },
  });

  // Save razorpay order id to our order
  order.paymentInfo.razorpayOrderId = razorpayOrder.id;
  await order.save();

  res.status(200).json({
    status: 'success',
    data: {
      razorpayOrderId: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
      orderId: order._id,
      keyId: process.env.RAZORPAY_KEY_ID,
    },
  });
});

// ── Verify payment ───────────────────────────────────────────────
// Called after Razorpay payment is completed on frontend
exports.verifyPayment = catchAsync(async (req, res, next) => {
  const { razorpayOrderId, razorpayPaymentId, razorpaySignature, orderId } = req.body;

  // ── Step 1: Verify signature ─────────────────────────────────
  const body = razorpayOrderId + '|' + razorpayPaymentId;
  const expectedSignature = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(body)
    .digest('hex');

  if (expectedSignature !== razorpaySignature) {
    return next(new AppError('Payment verification failed. Invalid signature.', 400));
  }

  // ── Step 2: Find order ───────────────────────────────────────
  const order = await Order.findOne({ _id: orderId, user: req.user._id });
  if (!order) return next(new AppError('Order not found', 404));

  // ── Step 3: Idempotency check ────────────────────────────────
  if (order.isPaid) {
    return res.status(200).json({
      status: 'success',
      message: 'Order is already paid',
      data: { order },
    });
  }

  // ── Step 4: Amount verification via Razorpay API ─────────────
  const razorpayPayment = await razorpay.payments.fetch(razorpayPaymentId);
  const expectedAmount = Math.round(order.totalPrice * 100);

  if (razorpayPayment.amount !== expectedAmount) {
    return next(
      new AppError(
        `Payment amount mismatch. Expected ₹${order.totalPrice}, got ₹${razorpayPayment.amount / 100}`,
        400
      )
    );
  }

  // ── Step 5: Mark order as paid ───────────────────────────────
  order.isPaid = true;
  order.paidAt = Date.now();
  order.status = 'processing';
  order.paymentInfo = {
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
  };
  await order.save();

  res.status(200).json({
    status: 'success',
    message: 'Payment verified successfully',
    data: { order },
  });
});

// ── Razorpay webhook ─────────────────────────────────────────────
// Razorpay calls this endpoint directly — needs raw body
exports.razorpayWebhook = async (req, res) => {
  try {
    const signature = req.headers['x-razorpay-signature'];

    if (!signature) {
      return res.status(400).json({ message: 'No signature found' });
    }

    // req.body is a raw Buffer — use it directly
    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(req.body)
      .digest('hex');

    if (signature !== expectedSignature) {
      return res.status(400).json({ message: 'Invalid webhook signature' });
    }

    // Parse body AFTER verification
    const event = JSON.parse(req.body.toString());

    if (event.event === 'payment.captured') {
      const payment = event.payload.payment.entity;
      const razorpayOrderId = payment.order_id;

      const order = await Order.findOne({
        'paymentInfo.razorpayOrderId': razorpayOrderId,
      });

      if (!order) {
        return res.status(200).json({ received: true }); // unknown order — ignore
      }

      // ── Fix 2: Idempotency check ─────────────────────────────
      if (order.isPaid) {
        return res.status(200).json({ received: true }); // already processed
      }

      // ── Fix 3: Amount verification ───────────────────────────
      const expectedAmount = Math.round(order.totalPrice * 100);
      if (payment.amount !== expectedAmount) {
        console.error(
          `Amount mismatch for order ${order._id}: expected ${expectedAmount}, got ${payment.amount}`
        );
        return res.status(400).json({ message: 'Payment amount mismatch' });
      }

      order.isPaid = true;
      order.paidAt = Date.now();
      order.status = 'processing';
      order.paymentInfo.razorpayPaymentId = payment.id;
      await order.save();

      console.log(`Order ${order._id} marked as paid via webhook`);
    }

    res.status(200).json({ received: true });
  } catch (err) {
    console.error('Webhook processing error:', err);
    res.status(500).json({ message: 'Webhook processing failed' });
  }
};

// ── Get Razorpay key (for frontend) ─────────────────────────────
exports.getRazorpayKey = catchAsync(async (req, res, next) => {
  res.status(200).json({
    status: 'success',
    data: { keyId: process.env.RAZORPAY_KEY_ID },
  });
});

// ── Get payment details for an order ────────────────────────────
exports.getPaymentDetails = catchAsync(async (req, res, next) => {
  const order = await Order.findOne({
    _id: req.params.orderId,
    user: req.user._id,
  });

  if (!order) return next(new AppError('Order not found', 404));
  if (!order.paymentInfo?.razorpayPaymentId) {
    return next(new AppError('No payment found for this order', 404));
  }

  // Fetch from Razorpay
  const payment = await razorpay.payments.fetch(
    order.paymentInfo.razorpayPaymentId
  );

  res.status(200).json({
    status: 'success',
    data: { payment },
  });
});