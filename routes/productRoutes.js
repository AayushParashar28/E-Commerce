const express = require('express');
const router = express.Router();
const {
  getAllProducts,
  getProductBySlug,
  getProductById,
  getProductsByCategory,
  getFeaturedProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  deleteProductImage,
  getAllProductsAdmin,
} = require('../controllers/productController');
const { protect, restrictTo } = require('../middleware/authMiddleware');
const { uploadProductImages } = require('../middleware/uploadMiddleware');
const validate = require('../middleware/validateMiddleware');
const { createProductSchema, updateProductSchema } = require('../validators/productValidator');

// ── Public routes ────────────────────────────────────────────────
router.get('/', getAllProducts);
router.get('/featured', getFeaturedProducts);
router.get('/slug/:slug', getProductBySlug);
router.get('/category/:categorySlug', getProductsByCategory);
router.get('/:id', getProductById);

// ── Admin only ───────────────────────────────────────────────────
router.use(protect, restrictTo('admin'));
router.get('/admin/all', getAllProductsAdmin);
router.post('/', uploadProductImages, validate(createProductSchema), createProduct);
router.patch('/:id', uploadProductImages, validate(updateProductSchema), updateProduct);
router.delete('/:id/images', deleteProductImage);
router.delete('/:id', deleteProduct);

module.exports = router;