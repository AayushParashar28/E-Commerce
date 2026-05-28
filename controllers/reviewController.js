const Review = require('../models/reviewModel');
const Product = require('../models/productModel');
//const Order = require('../models/orderModel');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');
const { cloudinary } = require('../config/cloudinary');

// ── Get all reviews for a product ────────────────────────────────
exports.getProductReviews = catchAsync(async (req, res, next) => {
  const product = await Product.findById(req.params.productId);
  if (!product) return next(new AppError('Product not found', 404));

  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip = (page - 1) * limit;

  const reviews = await Review.find({ product: req.params.productId })
    .populate('user', 'name avatar')
    .sort(req.query.sort || '-createdAt')
    .skip(skip)
    .limit(limit);

  const total = await Review.countDocuments({ product: req.params.productId });

  res.status(200).json({
    status: 'success',
    results: reviews.length,
    total,
    totalPages: Math.ceil(total / limit),
    currentPage: page,
    data: { reviews },
  });
});

// ── Get my review for a product ───────────────────────────────────
exports.getMyReview = catchAsync(async (req, res, next) => {
  const review = await Review.findOne({
    product: req.params.productId,
    user: req.user._id,
  });

  if (!review) return next(new AppError('You have not reviewed this product', 404));

  res.status(200).json({
    status: 'success',
    data: { review },
  });
});

// ── Create review ────────────────────────────────────────────────
exports.createReview = catchAsync(async (req, res, next) => {
  const product = await Product.findById(req.params.productId);
  if (!product) return next(new AppError('Product not found', 404));

  // Check if already reviewed
  const existingReview = await Review.findOne({
    product: req.params.productId,
    user: req.user._id,
  });
  if (existingReview) return next(new AppError('You have already reviewed this product', 400));

  // Check if verified purchase
  let isVerifiedPurchase = false;
  try {
    const Order = require('../models/orderModel');
    const order = await Order.findOne({
      user: req.user._id,
      'items.product': req.params.productId,
      status: 'delivered',
    });
    if (order) isVerifiedPurchase = true;
  } catch (err) {
    // Order model may not exist yet — skip verified check
  }

  // Handle images
  const images = [];
  if (req.files && req.files.length > 0) {
    req.files.forEach((file) => {
      images.push({ public_id: file.filename, url: file.path });
    });
  }

  const review = await Review.create({
    product: req.params.productId,
    user: req.user._id,
    rating: req.body.rating,
    title: req.body.title,
    comment: req.body.comment,
    images,
    isVerifiedPurchase,
  });

  await review.populate('user', 'name avatar');

  res.status(201).json({
    status: 'success',
    data: { review },
  });
});

// ── Update review ────────────────────────────────────────────────
exports.updateReview = catchAsync(async (req, res, next) => {
  const review = await Review.findOne({
    _id: req.params.reviewId,
    user: req.user._id,
  });

  if (!review) return next(new AppError('Review not found or not yours to edit', 404));

  if (req.body.rating !== undefined) review.rating = req.body.rating;
  if (req.body.title !== undefined) review.title = req.body.title;
  if (req.body.comment !== undefined) review.comment = req.body.comment;

  // Add new images
  if (req.files && req.files.length > 0) {
    const newImages = req.files.map((file) => ({
      public_id: file.filename,
      url: file.path,
    }));
    review.images = [...review.images, ...newImages];
  }

  await review.save();

  res.status(200).json({
    status: 'success',
    data: { review },
  });
});

// ── Delete review ────────────────────────────────────────────────
exports.deleteReview = catchAsync(async (req, res, next) => {
  const review = await Review.findOne({
    _id: req.params.reviewId,
    user: req.user._id,
  });

  if (!review) return next(new AppError('Review not found or not yours to delete', 404));

  // Delete review images from Cloudinary
  if (review.images.length > 0) {
    await Promise.all(
      review.images.map((img) => cloudinary.uploader.destroy(img.public_id))
    );
  }

  await review.deleteOne();

  res.status(200).json({
    status: 'success',
    message: 'Review deleted successfully',
  });
});

// ── Vote review as helpful ────────────────────────────────────────
exports.voteHelpful = catchAsync(async (req, res, next) => {
  const review = await Review.findById(req.params.reviewId);
  if (!review) return next(new AppError('Review not found', 404));

  // Can't vote your own review
  if (review.user.toString() === req.user._id.toString()) {
    return next(new AppError('You cannot vote your own review', 400));
  }

  const alreadyVoted = review.helpfulVotedBy.includes(req.user._id);

  if (alreadyVoted) {
    // Remove vote
    review.helpfulVotedBy.pull(req.user._id);
    review.helpfulVotes -= 1;
  } else {
    // Add vote
    review.helpfulVotedBy.push(req.user._id);
    review.helpfulVotes += 1;
  }

  await review.save();

  res.status(200).json({
    status: 'success',
    message: alreadyVoted ? 'Vote removed' : 'Marked as helpful',
    data: { helpfulVotes: review.helpfulVotes },
  });
});

// ── Admin: delete any review ──────────────────────────────────────
exports.adminDeleteReview = catchAsync(async (req, res, next) => {
  const review = await Review.findById(req.params.reviewId);
  if (!review) return next(new AppError('Review not found', 404));

  if (review.images.length > 0) {
    await Promise.all(
      review.images.map((img) => cloudinary.uploader.destroy(img.public_id))
    );
  }

  await review.deleteOne();

  res.status(200).json({
    status: 'success',
    message: 'Review deleted successfully',
  });
});