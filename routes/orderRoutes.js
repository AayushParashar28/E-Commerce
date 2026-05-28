const express = require('express');
const router = express.Router();
const {
  placeOrder,
  getMyOrders,
  getOrder,
  cancelOrder,
  getAllOrders,
  getOrderAdmin,
  updateOrderStatus,
  getOrderStats,
} = require('../controllers/orderController');
const { protect, restrictTo } = require('../middleware/authMiddleware');
const validate = require('../middleware/validateMiddleware');
const { placeOrderSchema, updateOrderStatusSchema } = require('../validators/orderValidator');

// ── User routes ───────────────────────────────────────────────────
router.use(protect);
router.post('/', validate(placeOrderSchema), placeOrder);
router.get('/my-orders', getMyOrders);
router.get('/my-orders/:id', getOrder);
router.patch('/my-orders/:id/cancel', cancelOrder);

// ── Admin routes ──────────────────────────────────────────────────
router.use(restrictTo('admin'));
router.get('/', getAllOrders);
router.get('/:id', getOrderAdmin);
router.patch('/:id/status', validate(updateOrderStatusSchema), updateOrderStatus);
router.get('/stats', restrictTo('admin'), getOrderStats);

module.exports = router;