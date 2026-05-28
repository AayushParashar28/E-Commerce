const express = require('express');
const router = express.Router();
const {
  createCoupon,
  getAllCoupons,
  getCoupon,
  updateCoupon,
  deleteCoupon,
  applyCoupon,
  validateCoupon,
} = require('../controllers/couponController');
const { protect, restrictTo } = require('../middleware/authMiddleware');
const validate = require('../middleware/validateMiddleware');
const {
  createCouponSchema,
  updateCouponSchema,
  applyCouponSchema,
} = require('../validators/couponValidator');

// ── User routes ───────────────────────────────────────────────────
router.use(protect);
router.post('/apply', validate(applyCouponSchema), applyCoupon);
router.get('/validate/:code', validateCoupon);

// ── Admin routes ──────────────────────────────────────────────────
router.use(restrictTo('admin'));
router.get('/', getAllCoupons);
router.post('/', validate(createCouponSchema), createCoupon);
router.get('/:id', getCoupon);
router.patch('/:id', validate(updateCouponSchema), updateCoupon);
router.delete('/:id', deleteCoupon);

module.exports = router;