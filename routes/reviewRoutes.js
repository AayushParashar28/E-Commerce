const express = require('express');
const router = express.Router({ mergeParams: true });
const {
  getProductReviews,
  getMyReview,
  createReview,
  updateReview,
  deleteReview,
  voteHelpful,
  adminDeleteReview,
} = require('../controllers/reviewController');
const { protect, restrictTo } = require('../middleware/authMiddleware');
const { uploadProductImages } = require('../middleware/uploadMiddleware');
const validate = require('../middleware/validateMiddleware');
const { createReviewSchema, updateReviewSchema } = require('../validators/reviewValidator');

// ── Public ────────────────────────────────────────────────────────
router.get('/', getProductReviews);

// ── Protected ─────────────────────────────────────────────────────
router.use(protect);
router.get('/my-review', getMyReview);
router.post('/', uploadProductImages, validate(createReviewSchema), createReview);
router.patch('/:reviewId', uploadProductImages, validate(updateReviewSchema), updateReview);
router.delete('/:reviewId', deleteReview);
router.patch('/:reviewId/helpful', voteHelpful);

// ── Admin ─────────────────────────────────────────────────────────
router.delete('/admin/:reviewId', restrictTo('admin'), adminDeleteReview);

module.exports = router;