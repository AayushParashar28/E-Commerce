const Order = require("../models/orderModel");
const Cart = require("../models/cartModel");
const Product = require("../models/productModel");
const Coupon = require("../models/couponModel");
const AppError = require("../utils/AppError");
const catchAsync = require("../utils/catchAsync");

// ── Helper: calculate prices ─────────────────────────────────────
const calculatePrices = (items) => {
  const itemsPrice = items.reduce(
    (acc, item) => acc + item.price * item.quantity,
    0,
  );
  const shippingPrice = itemsPrice > 5000 ? 0 : 100; // free shipping above ₹5000
  const taxPrice = Math.round(itemsPrice * 0.18); // 18% GST
  return { itemsPrice, shippingPrice, taxPrice };
};

// ── Place order ──────────────────────────────────────────────────
exports.placeOrder = catchAsync(async (req, res, next) => {
  const { shippingAddress, paymentMethod, couponCode } = req.body;

  // Get cart
  const cart = await Cart.findOne({ user: req.user._id });
  if (!cart || cart.items.length === 0) {
    return next(new AppError("Your cart is empty", 400));
  }

  // Stock validation for all items
  for (const item of cart.items) {
    const product = await Product.findById(item.product);
    if (!product)
      return next(new AppError(`Product ${item.name} not found`, 404));
    if (!product.isActive)
      return next(new AppError(`${item.name} is no longer available`, 400));
    if (product.stock < item.quantity) {
      return next(
        new AppError(
          `Only ${product.stock} units of ${item.name} available`,
          400,
        ),
      );
    }
  }

  // Calculate prices
  const { itemsPrice, shippingPrice, taxPrice } = calculatePrices(cart.items);

  // Apply coupon if provided
  let discountAmount = 0;
  let appliedCoupon = null;

  if (couponCode) {
    const coupon = await Coupon.findOne({ code: couponCode.toUpperCase() });
    if (!coupon) return next(new AppError("Invalid coupon code", 400));

    const validation = coupon.isValid(req.user._id, itemsPrice);
    if (!validation.valid) return next(new AppError(validation.message, 400));

    discountAmount = coupon.calculateDiscount(itemsPrice);
    appliedCoupon = coupon;
  }

  const totalPrice = itemsPrice + shippingPrice + taxPrice - discountAmount;

  // Build order items snapshot
  const orderItems = cart.items.map((item) => ({
    product: item.product,
    name: item.name,
    image: item.image,
    price: item.price,
    quantity: item.quantity,
  }));

  // Create order
  const order = await Order.create({
    user: req.user._id,
    items: orderItems,
    shippingAddress,
    paymentMethod,
    itemsPrice,
    shippingPrice,
    taxPrice,
    discountAmount,
    couponCode: couponCode ? couponCode.toUpperCase() : null,
    totalPrice,
    isPaid: paymentMethod === "cod" ? false : false,
    status: "pending",
  });

  // Deduct stock for all products
  for (const item of cart.items) {
    const updated = await Product.findOneAndUpdate(
      {
        _id: item.product,
        stock: { $gte: item.quantity }, // only update if enough stock
      },
      {
        $inc: { stock: -item.quantity, sold: item.quantity },
      },
    );

    if (!updated) {
      // Stock ran out between validation and order — rollback
      await Order.findByIdAndDelete(order._id);
      return next(
        new AppError(
          `${item.name} just went out of stock. Please try again.`,
          400,
        ),
      );
    }
  }

  // Mark coupon as used
  if (appliedCoupon) {
    appliedCoupon.usedBy.push(req.user._id);
    appliedCoupon.usedCount += 1;
    await appliedCoupon.save();
  }

  // Clear cart
  cart.items = [];
  await cart.save();

  res.status(201).json({
    status: "success",
    data: { order },
  });
});

// ── Get my orders ────────────────────────────────────────────────
exports.getMyOrders = catchAsync(async (req, res, next) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip = (page - 1) * limit;

  const orders = await Order.find({ user: req.user._id })
    .sort("-createdAt")
    .skip(skip)
    .limit(limit)
    .populate("items.product", "name images slug");

  const total = await Order.countDocuments({ user: req.user._id });

  res.status(200).json({
    status: "success",
    results: orders.length,
    total,
    totalPages: Math.ceil(total / limit),
    currentPage: page,
    data: { orders },
  });
});

// ── Get single order ─────────────────────────────────────────────
exports.getOrder = catchAsync(async (req, res, next) => {
  const order = await Order.findOne({
    _id: req.params.id,
    user: req.user._id,
  }).populate("items.product", "name images slug");

  if (!order) return next(new AppError("Order not found", 404));

  res.status(200).json({
    status: "success",
    data: { order },
  });
});

// ── Cancel order ─────────────────────────────────────────────────
exports.cancelOrder = catchAsync(async (req, res, next) => {
  const order = await Order.findOne({
    _id: req.params.id,
    user: req.user._id,
  });

  if (!order) return next(new AppError("Order not found", 404));

  if (["shipped", "delivered"].includes(order.status)) {
    return next(
      new AppError(
        "Cannot cancel order that has been shipped or delivered",
        400,
      ),
    );
  }

  if (order.status === "cancelled") {
    return next(new AppError("Order is already cancelled", 400));
  }

  // Restore stock
  for (const item of order.items) {
    await Product.findByIdAndUpdate(item.product, {
      $inc: { stock: item.quantity, sold: -item.quantity },
    });
  }

  // Restore coupon usage
  if (order.couponCode) {
    await Coupon.findOneAndUpdate(
      { code: order.couponCode },
      {
        $pull: { usedBy: req.user._id },
        $inc: { usedCount: -1 },
      },
    );
  }

  order.status = "cancelled";
  order.cancelledAt = Date.now();
  order.cancelReason = req.body.reason || "Cancelled by user";
  await order.save();

  res.status(200).json({
    status: "success",
    message: "Order cancelled successfully",
    data: { order },
  });
});

// ── Admin: get all orders ────────────────────────────────────────
exports.getAllOrders = catchAsync(async (req, res, next) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 20;
  const skip = (page - 1) * limit;

  // In getAllOrders, enhance the filter:
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.isPaid) filter.isPaid = req.query.isPaid === "true";
  if (req.query.search) {
    // search by order ID
    filter._id = req.query.search;
  }

  // Date range filter
  if (req.query.startDate && req.query.endDate) {
    filter.createdAt = {
      $gte: new Date(req.query.startDate),
      $lte: new Date(req.query.endDate),
    };
  }

  const orders = await Order.find(filter)
    .sort("-createdAt")
    .skip(skip)
    .limit(limit)
    .populate("user", "name email")
    .populate("items.product", "name images");

  const total = await Order.countDocuments(filter);

  res.status(200).json({
    status: "success",
    results: orders.length,
    total,
    totalPages: Math.ceil(total / limit),
    currentPage: page,
    data: { orders },
  });
});

// ── Admin: get single order ──────────────────────────────────────
exports.getOrderAdmin = catchAsync(async (req, res, next) => {
  const order = await Order.findById(req.params.id)
    .populate("user", "name email")
    .populate("items.product", "name images slug");

  if (!order) return next(new AppError("Order not found", 404));

  res.status(200).json({
    status: "success",
    data: { order },
  });
});

// ── Admin: update order status ───────────────────────────────────
exports.updateOrderStatus = catchAsync(async (req, res, next) => {
  const order = await Order.findById(req.params.id);
  if (!order) return next(new AppError("Order not found", 404));

  if (order.status === "cancelled") {
    return next(new AppError("Cannot update a cancelled order", 400));
  }

  order.status = req.body.status;

  if (req.body.status === "delivered") {
    order.isDelivered = true;
    order.deliveredAt = Date.now();
    order.isPaid = true;
    order.paidAt = Date.now();
  }

  await order.save();

  res.status(200).json({
    status: "success",
    data: { order },
  });
});

exports.getOrderStats = catchAsync(async (req, res, next) => {
  const stats = await Order.aggregate([
    {
      $group: {
        _id: "$status",
        count: { $sum: 1 },
        totalRevenue: { $sum: "$totalPrice" },
      },
    },
  ]);

  const totalRevenue = await Order.aggregate([
    { $match: { isPaid: true } },
    { $group: { _id: null, total: { $sum: "$totalPrice" } } },
  ]);

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const todayOrders = await Order.countDocuments({
    createdAt: { $gte: todayStart },
  });

  const todayRevenue = await Order.aggregate([
    { $match: { isPaid: true, createdAt: { $gte: todayStart } } },
    { $group: { _id: null, total: { $sum: "$totalPrice" } } },
  ]);

  res.status(200).json({
    status: "success",
    data: {
      byStatus: stats,
      totalRevenue: totalRevenue[0]?.total || 0,
      todayOrders,
      todayRevenue: todayRevenue[0]?.total || 0,
    },
  });
});
