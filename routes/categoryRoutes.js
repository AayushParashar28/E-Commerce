const express = require('express');
const router = express.Router();
const {
  getAllCategories,
  getAllCategoriesAdmin,
  getCategoryBySlug,
  createCategory,
  updateCategory,
  deleteCategory,
} = require('../controllers/categoryController');
const { protect, restrictTo } = require('../middleware/authMiddleware');
const { uploadCategoryImage } = require('../middleware/uploadMiddleware');
const validate = require('../middleware/validateMiddleware');
const {
  createCategorySchema,
  updateCategorySchema,
} = require('../validators/categoryValidator');

// ── Public routes ─────────────────────────────────────────────────
router.get('/', getAllCategories);
router.get('/slug/:slug', getCategoryBySlug);

// ── Admin only ────────────────────────────────────────────────────
router.use(protect, restrictTo('admin'));
router.get('/admin/all', getAllCategoriesAdmin);
router.post('/', uploadCategoryImage, validate(createCategorySchema), createCategory);
router.patch('/:id', uploadCategoryImage, validate(updateCategorySchema), updateCategory);
router.delete('/:id', deleteCategory);

module.exports = router;