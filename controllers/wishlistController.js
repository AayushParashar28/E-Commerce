const Wishlist = require('../models/wishlistModel');
const Cart = require('../models/cartModel');
const Product = require('../models/productModel');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');

// ── Helper: get or create wishlist ───────────────────────────────
const getOrCreateWishlist = async (userId) => {
  let wishlist = await Wishlist.findOne({ user: userId });
  if (!wishlist) {
    wishlist = await Wishlist.create({ user: userId, products: [] });
  }
  return wishlist;
};

// ── Get wishlist ─────────────────────────────────────────────────
exports.getWishlist = catchAsync(async (req, res, next) => {
  const wishlist = await Wishlist.findOne({ user: req.user._id }).populate(
    'products.product',
    'name images price discountPrice ratings stock isActive slug brand'
  );

  if (!wishlist) {
    return res.status(200).json({
      status: 'success',
      data: { wishlist: { products: [] } },
    });
  }

  res.status(200).json({
    status: 'success',
    results: wishlist.products.length,
    data: { wishlist },
  });
});

// ── Add to wishlist ──────────────────────────────────────────────
exports.addToWishlist = catchAsync(async (req, res, next) => {
  const { productId } = req.body;

  const product = await Product.findById(productId);
  if (!product) return next(new AppError('Product not found', 404));

  const wishlist = await getOrCreateWishlist(req.user._id);

  // Check if already in wishlist
  const alreadyExists = wishlist.products.some(
    (item) => item.product.toString() === productId
  );

  if (alreadyExists) {
    return res.status(200).json({
      status: 'success',
      message: 'Product already in wishlist',
      data: { wishlist },
    });
  }

  wishlist.products.push({ product: productId });
  await wishlist.save();

  res.status(200).json({
    status: 'success',
    message: 'Product added to wishlist',
    data: { wishlist },
  });
});

// ── Remove from wishlist ─────────────────────────────────────────
exports.removeFromWishlist = catchAsync(async (req, res, next) => {
  const wishlist = await Wishlist.findOne({ user: req.user._id });
  if (!wishlist) return next(new AppError('Wishlist not found', 404));

  const itemExists = wishlist.products.some(
    (item) => item.product.toString() === req.params.productId
  );

  if (!itemExists) return next(new AppError('Product not in wishlist', 404));

  wishlist.products = wishlist.products.filter(
    (item) => item.product.toString() !== req.params.productId
  );

  await wishlist.save();

  res.status(200).json({
    status: 'success',
    message: 'Product removed from wishlist',
    data: { wishlist },
  });
});

// ── Clear wishlist ───────────────────────────────────────────────
exports.clearWishlist = catchAsync(async (req, res, next) => {
  const wishlist = await Wishlist.findOne({ user: req.user._id });
  if (!wishlist) return next(new AppError('Wishlist not found', 404));

  wishlist.products = [];
  await wishlist.save();

  res.status(200).json({
    status: 'success',
    message: 'Wishlist cleared',
    data: { wishlist },
  });
});

// ── Move to cart ─────────────────────────────────────────────────
exports.moveToCart = catchAsync(async (req, res, next) => {
  const { productId } = req.params;

  const wishlist = await Wishlist.findOne({ user: req.user._id });
  if (!wishlist) return next(new AppError('Wishlist not found', 404));

  const itemExists = wishlist.products.some(
    (item) => item.product.toString() === productId
  );
  if (!itemExists) return next(new AppError('Product not in wishlist', 404));

  // Validate product
  const product = await Product.findById(productId);
  if (!product) return next(new AppError('Product not found', 404));
  if (!product.isActive) return next(new AppError('Product is not available', 400));
  if (product.stock < 1) return next(new AppError('Product is out of stock', 400));

  // Add to cart
  let cart = await Cart.findOne({ user: req.user._id });
  if (!cart) cart = await Cart.create({ user: req.user._id, items: [] });

  const existingItem = cart.items.find(
    (item) => item.product.toString() === productId
  );

  if (existingItem) {
    if (existingItem.quantity + 1 > product.stock) {
      return next(new AppError(`Only ${product.stock} units available`, 400));
    }
    existingItem.quantity += 1;
  } else {
    const effectivePrice =
      product.discountPrice > 0 ? product.discountPrice : product.price;

    cart.items.push({
      product: productId,
      name: product.name,
      image: product.images[0]?.url || '',
      price: effectivePrice,
      quantity: 1,
    });
  }

  await cart.save();

  // Remove from wishlist
  wishlist.products = wishlist.products.filter(
    (item) => item.product.toString() !== productId
  );
  await wishlist.save();

  res.status(200).json({
    status: 'success',
    message: 'Product moved to cart',
    data: { cart, wishlist },
  });
});

// ── Check if product is in wishlist ──────────────────────────────
exports.checkWishlist = catchAsync(async (req, res, next) => {
  const wishlist = await Wishlist.findOne({ user: req.user._id });

  const isInWishlist = wishlist
    ? wishlist.products.some(
        (item) => item.product.toString() === req.params.productId
      )
    : false;

  res.status(200).json({
    status: 'success',
    data: { isInWishlist },
  });
});