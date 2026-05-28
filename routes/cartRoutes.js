const express = require('express');
const router = express.Router();
const {
  getCart,
  addToCart,
  updateCartItem,
  removeFromCart,
  clearCart,
  validateCart,
} = require('../controllers/cartController');
const { protect } = require('../middleware/authMiddleware');
const validate = require('../middleware/validateMiddleware');
const { addToCartSchema, updateCartItemSchema } = require('../validators/cartValidator');

// All cart routes require login
router.use(protect);

router.get('/', getCart);
router.post('/', validate(addToCartSchema), addToCart);
router.patch('/:itemId', validate(updateCartItemSchema), updateCartItem);
router.delete('/clear', clearCart);
router.delete('/:itemId', removeFromCart);
router.get('/validate', validateCart);

module.exports = router;