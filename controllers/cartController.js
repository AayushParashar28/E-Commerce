const Cart = require('../models/cartModel');
const Product = require('../models/productModel');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');

// ── Helper: get or create cart ───────────────────────────────────
const getOrCreateCart = async (userId) => {
  let cart = await Cart.findOne({ user: userId });
  if (!cart) {
    cart = await Cart.create({ user: userId, items: [] });
  }
  return cart;
};

// ── Get my cart ──────────────────────────────────────────────────
exports.getCart = catchAsync(async (req, res, next) => {
  const cart = await Cart.findOne({ user: req.user._id });

  if (!cart || cart.items.length === 0) {
    return res.status(200).json({
      status: 'success',
      data: { cart: { items: [], totalPrice: 0, totalItems: 0 } },
    });
  }

  // Refresh prices from current product data
  let priceUpdated = false;
  for (const item of cart.items) {
    const product = await Product.findById(item.product);
    if (!product) continue;

    const currentPrice =
      product.discountPrice > 0 ? product.discountPrice : product.price;

    if (item.price !== currentPrice) {
      item.price = currentPrice;
      item.name = product.name;
      item.image = product.images[0]?.url || '';
      priceUpdated = true;
    }
  }

  if (priceUpdated) await cart.save();

  await cart.populate('items.product', 'name images price discountPrice stock isActive slug');

  res.status(200).json({
    status: 'success',
    data: { cart, priceUpdated },
  });
});

// ── Add item to cart ─────────────────────────────────────────────
exports.addToCart = catchAsync(async (req, res, next) => {
  const { productId, quantity = 1 } = req.body;

  // Validate product
  const product = await Product.findById(productId);
  if (!product) return next(new AppError('Product not found', 404));
  if (!product.isActive) return next(new AppError('Product is not available', 400));
  if (product.stock < quantity) {
    return next(new AppError(`Only ${product.stock} units available in stock`, 400));
  }

  const cart = await getOrCreateCart(req.user._id);

  // Check if product already in cart
  const existingItemIndex = cart.items.findIndex(
    (item) => item.product.toString() === productId
  );

  if (existingItemIndex > -1) {
    // Update quantity
    const newQuantity = cart.items[existingItemIndex].quantity + quantity;

    if (newQuantity > product.stock) {
      return next(
        new AppError(`Cannot add more. Only ${product.stock} units available`, 400)
      );
    }
    cart.items[existingItemIndex].quantity = newQuantity;
  } else {
    // Add new item with price snapshot
    const effectivePrice =
      product.discountPrice > 0 ? product.discountPrice : product.price;

    cart.items.push({
      product: productId,
      name: product.name,
      image: product.images[0]?.url || '',
      price: effectivePrice,
      quantity,
    });
  }

  await cart.save();

  res.status(200).json({
    status: 'success',
    message: 'Item added to cart',
    data: { cart },
  });
});

// ── Update item quantity ─────────────────────────────────────────
exports.updateCartItem = catchAsync(async (req, res, next) => {
  const { quantity } = req.body;
  const { itemId } = req.params;

  const cart = await Cart.findOne({ user: req.user._id });
  if (!cart) return next(new AppError('Cart not found', 404));

  const item = cart.items.id(itemId);
  if (!item) return next(new AppError('Item not found in cart', 404));

  // Check stock
  const product = await Product.findById(item.product);
  if (!product) return next(new AppError('Product not found', 404));
  if (quantity > product.stock) {
    return next(new AppError(`Only ${product.stock} units available`, 400));
  }

  item.quantity = quantity;
  await cart.save();

  res.status(200).json({
    status: 'success',
    message: 'Cart updated',
    data: { cart },
  });
});

// ── Remove item from cart ────────────────────────────────────────
exports.removeFromCart = catchAsync(async (req, res, next) => {
  const cart = await Cart.findOne({ user: req.user._id });
  if (!cart) return next(new AppError('Cart not found', 404));

  const item = cart.items.id(req.params.itemId);
  if (!item) return next(new AppError('Item not found in cart', 404));

  item.deleteOne();
  await cart.save();

  res.status(200).json({
    status: 'success',
    message: 'Item removed from cart',
    data: { cart },
  });
});

// ── Clear cart ───────────────────────────────────────────────────
exports.clearCart = catchAsync(async (req, res, next) => {
  const cart = await Cart.findOne({ user: req.user._id });
  if (!cart) return next(new AppError('Cart not found', 404));

  cart.items = [];
  await cart.save();

  res.status(200).json({
    status: 'success',
    message: 'Cart cleared',
    data: { cart },
  });
});

exports.validateCart = catchAsync(async (req, res, next) => {
  const cart = await Cart.findOne({ user: req.user._id });
  if (!cart) return next(new AppError('Cart not found', 404));

  const issues = [];

  for (const item of cart.items) {
    const product = await Product.findById(item.product);

    if (!product || !product.isActive) {
      issues.push({ item: item.name, issue: 'Product no longer available' });
      item.deleteOne();
      continue;
    }

    if (product.stock < item.quantity) {
      if (product.stock === 0) {
        issues.push({ item: item.name, issue: 'Out of stock — removed from cart' });
        item.deleteOne();
      } else {
        issues.push({
          item: item.name,
          issue: `Only ${product.stock} units available — quantity adjusted`,
        });
        item.quantity = product.stock;
      }
    }
  }

  if (issues.length > 0) await cart.save();

  res.status(200).json({
    status: 'success',
    data: { cart, issues },
  });
});