const Coupon = require('../models/couponModel');
const Cart = require('../models/cartModel');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');

// ── Admin: create coupon ─────────────────────────────────────────
exports.createCoupon = catchAsync(async (req, res, next) => {
  const coupon = await Coupon.create(req.body);

  res.status(201).json({
    status: 'success',
    data: { coupon },
  });
});

// ── Admin: get all coupons ───────────────────────────────────────
exports.getAllCoupons = catchAsync(async (req, res, next) => {
  const coupons = await Coupon.find().sort('-createdAt');

  res.status(200).json({
    status: 'success',
    results: coupons.length,
    data: { coupons },
  });
});

// ── Admin: get single coupon ─────────────────────────────────────
exports.getCoupon = catchAsync(async (req, res, next) => {
  const coupon = await Coupon.findById(req.params.id)
    .populate('usedBy', 'name email')
    .populate('applicableCategories', 'name slug');

  if (!coupon) return next(new AppError('Coupon not found', 404));

  res.status(200).json({
    status: 'success',
    data: { coupon },
  });
});

// ── Admin: update coupon ─────────────────────────────────────────
exports.updateCoupon = catchAsync(async (req, res, next) => {
  const coupon = await Coupon.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });

  if (!coupon) return next(new AppError('Coupon not found', 404));

  res.status(200).json({
    status: 'success',
    data: { coupon },
  });
});

// ── Admin: delete coupon ─────────────────────────────────────────
exports.deleteCoupon = catchAsync(async (req, res, next) => {
  const coupon = await Coupon.findByIdAndDelete(req.params.id);
  if (!coupon) return next(new AppError('Coupon not found', 404));

  res.status(200).json({
    status: 'success',
    message: 'Coupon deleted successfully',
  });
});

// ── Apply coupon to cart ─────────────────────────────────────────
exports.applyCoupon = catchAsync(async (req, res, next) => {
  const { code } = req.body;

  // Find coupon
  const coupon = await Coupon.findOne({ code: code.toUpperCase() });
  if (!coupon) return next(new AppError('Invalid coupon code', 404));

  // Get user cart
  const cart = await Cart.findOne({ user: req.user._id });
  if (!cart || cart.items.length === 0) {
    return next(new AppError('Your cart is empty', 400));
  }

  // Validate coupon
  const validation = coupon.isValid(req.user._id, cart.totalPrice);
  if (!validation.valid) return next(new AppError(validation.message, 400));

  // Calculate discount
  const discount = coupon.calculateDiscount(cart.totalPrice);
  const finalPrice = cart.totalPrice - discount;

  res.status(200).json({
    status: 'success',
    message: 'Coupon applied successfully',
    data: {
      couponCode: coupon.code,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      discount,
      originalPrice: cart.totalPrice,
      finalPrice,
    },
  });
});

// ── Validate coupon (check without applying) ─────────────────────
exports.validateCoupon = catchAsync(async (req, res, next) => {
  const coupon = await Coupon.findOne({ code: req.params.code.toUpperCase() });
  if (!coupon) return next(new AppError('Invalid coupon code', 404));

  const cart = await Cart.findOne({ user: req.user._id });
  const orderAmount = cart ? cart.totalPrice : 0;

  const validation = coupon.isValid(req.user._id, orderAmount);

  res.status(200).json({
    status: 'success',
    data: {
      valid: validation.valid,
      message: validation.message,
      coupon: validation.valid
        ? {
            code: coupon.code,
            discountType: coupon.discountType,
            discountValue: coupon.discountValue,
            minimumOrderAmount: coupon.minimumOrderAmount,
            expiryDate: coupon.expiryDate,
          }
        : null,
    },
  });
});