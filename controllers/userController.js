const User = require('../models/userModel');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');
const { cloudinary } = require('../config/cloudinary');

// ── Get my profile ───────────────────────────────────────────────
exports.getProfile = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.user._id);

  res.status(200).json({
    status: 'success',
    data: { user },
  });
});

// ── Update my profile ────────────────────────────────────────────
exports.updateProfile = catchAsync(async (req, res, next) => {
  const { name, email } = req.body;

  // Check if email is taken by another user
  if (email) {
    const existingUser = await User.findOne({ email, _id: { $ne: req.user._id } });
    if (existingUser) return next(new AppError('Email already in use', 400));
  }

  const user = await User.findByIdAndUpdate(
    req.user._id,
    { name, email },
    { new: true, runValidators: true }
  );

  res.status(200).json({
    status: 'success',
    data: { user },
  });
});

// ── Upload / update avatar ───────────────────────────────────────
exports.updateAvatar = catchAsync(async (req, res, next) => {
  if (!req.file) return next(new AppError('Please upload an image', 400));

  // Delete old avatar from Cloudinary if exists
  const user = await User.findById(req.user._id);
  if (user.avatar?.public_id) {
    await cloudinary.uploader.destroy(user.avatar.public_id);
  }

  const updatedUser = await User.findByIdAndUpdate(
    req.user._id,
    {
      avatar: {
        public_id: req.file.filename,
        url: req.file.path,
      },
    },
    { new: true }
  );

  res.status(200).json({
    status: 'success',
    data: { user: updatedUser },
  });
});

// ── Delete avatar ────────────────────────────────────────────────
exports.deleteAvatar = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.user._id);

  if (!user.avatar?.public_id) {
    return next(new AppError('No avatar to delete', 400));
  }

  await cloudinary.uploader.destroy(user.avatar.public_id);

  await User.findByIdAndUpdate(req.user._id, {
    $unset: { avatar: 1 },
  });

  res.status(200).json({
    status: 'success',
    message: 'Avatar deleted successfully',
  });
});

// ── Get all addresses ────────────────────────────────────────────
exports.getAddresses = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.user._id);

  res.status(200).json({
    status: 'success',
    results: user.addresses.length,
    data: { addresses: user.addresses },
  });
});

// ── Add address ──────────────────────────────────────────────────
exports.addAddress = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.user._id);

  // If new address is default, unset all others
  if (req.body.isDefault) {
    user.addresses.forEach((addr) => (addr.isDefault = false));
  }

  // If this is the first address, make it default automatically
  if (user.addresses.length === 0) req.body.isDefault = true;

  user.addresses.push(req.body);
  await user.save({ validateBeforeSave: false });

  res.status(201).json({
    status: 'success',
    data: { addresses: user.addresses },
  });
});

// ── Update address ───────────────────────────────────────────────
exports.updateAddress = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.user._id);
  const address = user.addresses.id(req.params.addressId);

  if (!address) return next(new AppError('Address not found', 404));

  // If updating to default, unset all others first
  if (req.body.isDefault) {
    user.addresses.forEach((addr) => (addr.isDefault = false));
  }

  Object.assign(address, req.body);
  await user.save({ validateBeforeSave: false });

  res.status(200).json({
    status: 'success',
    data: { addresses: user.addresses },
  });
});

// ── Delete address ───────────────────────────────────────────────
exports.deleteAddress = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.user._id);
  const address = user.addresses.id(req.params.addressId);

  if (!address) return next(new AppError('Address not found', 404));

  const wasDefault = address.isDefault;
  address.deleteOne();

  // If deleted address was default, make first remaining address default
  if (wasDefault && user.addresses.length > 0) {
    user.addresses[0].isDefault = true;
  }

  await user.save({ validateBeforeSave: false });

  res.status(200).json({
    status: 'success',
    message: 'Address deleted successfully',
    data: { addresses: user.addresses },
  });
});

// ── Set default address ──────────────────────────────────────────
exports.setDefaultAddress = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.user._id);
  const address = user.addresses.id(req.params.addressId);

  if (!address) return next(new AppError('Address not found', 404));

  user.addresses.forEach((addr) => (addr.isDefault = false));
  address.isDefault = true;

  await user.save({ validateBeforeSave: false });

  res.status(200).json({
    status: 'success',
    data: { addresses: user.addresses },
  });
});

// ── Admin: get all users ─────────────────────────────────────────
exports.getAllUsers = catchAsync(async (req, res, next) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 20;
  const skip = (page - 1) * limit;

  const filter = {};
  if (req.query.role) filter.role = req.query.role;
  if (req.query.search) {
    filter.$or = [
      { name: new RegExp(req.query.search, 'i') },
      { email: new RegExp(req.query.search, 'i') },
    ];
  }

  const users = await User.find(filter)
    .skip(skip)
    .limit(limit)
    .sort('-createdAt');

  const total = await User.countDocuments(filter);

  res.status(200).json({
    status: 'success',
    results: users.length,
    total,
    totalPages: Math.ceil(total / limit),
    currentPage: page,
    data: { users },
  });
});

// ── Admin: get user by id ────────────────────────────────────────
exports.getUserById = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.params.id);
  if (!user) return next(new AppError('User not found', 404));

  res.status(200).json({
    status: 'success',
    data: { user },
  });
});

// ── Admin: deactivate user ───────────────────────────────────────
exports.deactivateUser = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.params.id);
  if (!user) return next(new AppError('User not found', 404));

  user.isActive = false;
  await user.save({ validateBeforeSave: false });

  res.status(200).json({
    status: 'success',
    message: 'User deactivated successfully',
  });
});

// ── Admin: activate user ─────────────────────────────────────────
exports.activateUser = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.params.id);
  if (!user) return next(new AppError('User not found', 404));

  user.isActive = true;
  await user.save({ validateBeforeSave: false });

  res.status(200).json({
    status: 'success',
    message: 'User activated successfully',
  });
});