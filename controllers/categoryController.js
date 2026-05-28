const Category = require('../models/categoryModel');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');
const slugify = require('../utils/slugify');
const { cloudinary } = require('../config/cloudinary');

// ── Get all top-level categories (with children populated) ───────
exports.getAllCategories = catchAsync(async (req, res, next) => {
  const categories = await Category.find({ parent: null, isActive: true })
    .populate('children')
    .sort('name');

  res.status(200).json({
    status: 'success',
    results: categories.length,
    data: { categories },
  });
});

// ── Get all categories flat list (admin) ─────────────────────────
exports.getAllCategoriesAdmin = catchAsync(async (req, res, next) => {
  const categories = await Category.find()
    .populate('parent', 'name slug')
    .sort('name');

  res.status(200).json({
    status: 'success',
    results: categories.length,
    data: { categories },
  });
});

// ── Get single category by slug (with children) ──────────────────
exports.getCategoryBySlug = catchAsync(async (req, res, next) => {
  const category = await Category.findOne({ slug: req.params.slug })
    .populate('children')
    .populate('parent', 'name slug');

  if (!category) return next(new AppError('Category not found', 404));

  res.status(200).json({
    status: 'success',
    data: { category },
  });
});

// ── Create category ──────────────────────────────────────────────
exports.createCategory = catchAsync(async (req, res, next) => {
  const { name, description, parent, isActive } = req.body;

  // Check if parent exists
  if (parent) {
    const parentCategory = await Category.findById(parent);
    if (!parentCategory) return next(new AppError('Parent category not found', 404));
  }

  const slug = slugify(name);

  // Check slug uniqueness
  const existing = await Category.findOne({ slug });
  if (existing) return next(new AppError('Category with this name already exists', 400));

  const categoryData = { name, slug, description, parent: parent || null, isActive };

  // Handle cover image upload
  if (req.file) {
    categoryData.coverImage = {
      public_id: req.file.filename,
      url: req.file.path,
    };
  }

  const category = await Category.create(categoryData);

  res.status(201).json({
    status: 'success',
    data: { category },
  });
});

// ── Update category ──────────────────────────────────────────────
exports.updateCategory = catchAsync(async (req, res, next) => {
  const category = await Category.findById(req.params.id);
  if (!category) return next(new AppError('Category not found', 404));

  const { name, description, parent, isActive } = req.body;

  // Regenerate slug if name changed
  if (name && name !== category.name) {
    const slug = slugify(name);
    const existing = await Category.findOne({ slug, _id: { $ne: req.params.id } });
    if (existing) return next(new AppError('Category with this name already exists', 400));
    category.slug = slug;
    category.name = name;
  }

  if (description !== undefined) category.description = description;
  if (isActive !== undefined) category.isActive = isActive;
  if (parent !== undefined) category.parent = parent || null;

  // Handle new cover image
  if (req.file) {
    // Delete old image from Cloudinary
    if (category.coverImage?.public_id) {
      await cloudinary.uploader.destroy(category.coverImage.public_id);
    }
    category.coverImage = {
      public_id: req.file.filename,
      url: req.file.path,
    };
  }

  await category.save();

  res.status(200).json({
    status: 'success',
    data: { category },
  });
});

// ── Delete category ──────────────────────────────────────────────
exports.deleteCategory = catchAsync(async (req, res, next) => {
  const category = await Category.findById(req.params.id);
  if (!category) return next(new AppError('Category not found', 404));

  // Check if category has children
  const children = await Category.find({ parent: req.params.id });
  if (children.length > 0) {
    return next(
      new AppError('Cannot delete category with subcategories. Delete subcategories first.', 400)
    );
  }

  // Delete cover image from Cloudinary
  if (category.coverImage?.public_id) {
    await cloudinary.uploader.destroy(category.coverImage.public_id);
  }

  await category.deleteOne();

  res.status(200).json({
    status: 'success',
    message: 'Category deleted successfully',
  });
});