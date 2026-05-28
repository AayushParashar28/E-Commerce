const express = require('express');
const router = express.Router();
const {
  getProfile,
  updateProfile,
  updateAvatar,
  deleteAvatar,
  getAddresses,
  addAddress,
  updateAddress,
  deleteAddress,
  setDefaultAddress,
  getAllUsers,
  getUserById,
  deactivateUser,
  activateUser,
} = require('../controllers/userController');
const { protect, restrictTo } = require('../middleware/authMiddleware');
const { uploadAvatar } = require('../middleware/uploadMiddleware');
const validate = require('../middleware/validateMiddleware');
const {
  updateProfileSchema,
  addAddressSchema,
  updateAddressSchema,
} = require('../validators/userValidator');

// All routes require login
router.use(protect);

// ── Profile ──────────────────────────────────────────────────────
router.get('/me', getProfile);
router.patch('/me', validate(updateProfileSchema), updateProfile);
router.patch('/me/avatar', uploadAvatar, updateAvatar);
router.delete('/me/avatar', deleteAvatar);

// ── Addresses ────────────────────────────────────────────────────
router.get('/me/addresses', getAddresses);
router.post('/me/addresses', validate(addAddressSchema), addAddress);
router.patch('/me/addresses/:addressId', validate(updateAddressSchema), updateAddress);
router.delete('/me/addresses/:addressId', deleteAddress);
router.patch('/me/addresses/:addressId/default', setDefaultAddress);

// ── Admin only ───────────────────────────────────────────────────
router.use(restrictTo('admin'));
router.get('/', getAllUsers);
router.get('/:id', getUserById);
router.patch('/:id/deactivate', deactivateUser);
router.patch('/:id/activate', activateUser);

module.exports = router;