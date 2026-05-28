const Product = require('../models/productModel');
const Category = require('../models/categoryModel');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');
const slugify = require('../utils/slugify');
const APIFeatures = require('../utils/apiFeatures');
const { cloudinary } = require('../config/cloudinary');

// ── Get all products ─────────────────────────────────────────────
exports.getAllProducts = catchAsync(async (req, res, next) => {
  const features = new APIFeatures(
    Product.find({ isActive: true }).populate('category', 'name slug'),
    req.query
  )
    .filter()
    .search(['name', 'brand', 'tags'])
    .sort()
    .selectFields()
    .paginate();

  const products = await features.query;

  // Total count for pagination
  const totalFeatures = new APIFeatures(
    Product.find({ isActive: true }),
    req.query
  )
    .filter()
    .search(['name', 'brand', 'tags']);

  const total = await Product.countDocuments(
    totalFeatures.query.getFilter()
  );

  res.status(200).json({
    status: 'success',
    results: products.length,
    total,
    totalPages: Math.ceil(total / (parseInt(req.query.limit) || 20)),
    currentPage: parseInt(req.query.page) || 1,
    data: { products },
  });
});

// ── Get single product by slug ───────────────────────────────────
exports.getProductBySlug = catchAsync(async (req, res, next) => {
  const product = await Product.findOne({ slug: req.params.slug, isActive: true })
    .populate('category', 'name slug')
    .populate('createdBy', 'name');

  if (!product) return next(new AppError('Product not found', 404));

  res.status(200).json({
    status: 'success',
    data: { product },
  });
});

// ── Get single product by ID ─────────────────────────────────────
exports.getProductById = catchAsync(async (req, res, next) => {
  const product = await Product.findById(req.params.id)
    .populate('category', 'name slug')
    .populate('createdBy', 'name');

  if (!product) return next(new AppError('Product not found', 404));

  res.status(200).json({
    status: 'success',
    data: { product },
  });
});

// ── Get products by category ─────────────────────────────────────
exports.getProductsByCategory = catchAsync(async (req, res, next) => {
  const category = await Category.findOne({ slug: req.params.categorySlug });
  if (!category) return next(new AppError('Category not found', 404));

  const features = new APIFeatures(
    Product.find({ category: category._id, isActive: true }),
    req.query
  )
    .filter()
    .sort()
    .selectFields()
    .paginate();

  const products = await features.query;

  res.status(200).json({
    status: 'success',
    results: products.length,
    data: { products },
  });
});

// ── Get featured products ────────────────────────────────────────
exports.getFeaturedProducts = catchAsync(async (req, res, next) => {
  const products = await Product.find({ isFeatured: true, isActive: true })
    .populate('category', 'name slug')
    .limit(10)
    .sort('-createdAt');

  res.status(200).json({
    status: 'success',
    results: products.length,
    data: { products },
  });
});

// ── Create product ───────────────────────────────────────────────
exports.createProduct = catchAsync(async (req, res, next) => {
  // Parse tags and variants if sent as strings (form-data)
  if (req.body.tags && typeof req.body.tags === 'string') {
    req.body.tags = req.body.tags.split(',').map((t) => t.trim());
  }
  if (req.body.variants && typeof req.body.variants === 'string') {
    req.body.variants = JSON.parse(req.body.variants);
  }

  // Validate category exists
  const category = await Category.findById(req.body.category);
  if (!category) return next(new AppError('Category not found', 404));

  // Generate slug
  const slug = slugify(req.body.name);
  const existing = await Product.findOne({ slug });
  if (existing) return next(new AppError('Product with this name already exists', 400));

  // Handle image uploads
  const images = [];
  if (req.files && req.files.length > 0) {
    req.files.forEach((file) => {
      images.push({
        public_id: file.filename,
        url: file.path,
      });
    });
  }

  const product = await Product.create({
    ...req.body,
    slug,
    images,
    createdBy: req.user._id,
  });

  res.status(201).json({
    status: 'success',
    data: { product },
  });
});

// ── Update product ───────────────────────────────────────────────
exports.updateProduct = catchAsync(async (req, res, next) => {
  const product = await Product.findById(req.params.id);
  if (!product) return next(new AppError('Product not found', 404));

  // Parse tags and variants if sent as strings
  if (req.body.tags && typeof req.body.tags === 'string') {
    req.body.tags = req.body.tags.split(',').map((t) => t.trim());
  }
  if (req.body.variants && typeof req.body.variants === 'string') {
    req.body.variants = JSON.parse(req.body.variants);
  }

  // Regenerate slug if name changed
  if (req.body.name && req.body.name !== product.name) {
    const slug = slugify(req.body.name);
    const existing = await Product.findOne({ slug, _id: { $ne: req.params.id } });
    if (existing) return next(new AppError('Product with this name already exists', 400));
    req.body.slug = slug;
  }

  // Add new images if uploaded
  if (req.files && req.files.length > 0) {
    const newImages = req.files.map((file) => ({
      public_id: file.filename,
      url: file.path,
    }));
    req.body.images = [...product.images, ...newImages];
  }

  const updatedProduct = await Product.findByIdAndUpdate(
    req.params.id,
    req.body,
    { new: true, runValidators: true }
  ).populate('category', 'name slug');

  res.status(200).json({
    status: 'success',
    data: { product: updatedProduct },
  });
});

// ── Delete product image ─────────────────────────────────────────
exports.deleteProductImage = catchAsync(async (req, res, next) => {
  const product = await Product.findById(req.params.id);
  if (!product) return next(new AppError('Product not found', 404));

  const { publicId } = req.body;
  const image = product.images.find((img) => img.public_id === publicId);
  if (!image) return next(new AppError('Image not found', 404));

  await cloudinary.uploader.destroy(publicId);
  product.images = product.images.filter((img) => img.public_id !== publicId);
  await product.save();

  res.status(200).json({
    status: 'success',
    data: { images: product.images },
  });
});

// ── Delete product ───────────────────────────────────────────────
exports.deleteProduct = catchAsync(async (req, res, next) => {
  const product = await Product.findById(req.params.id);
  if (!product) return next(new AppError('Product not found', 404));

  // Delete all images from Cloudinary
  if (product.images.length > 0) {
    await Promise.all(
      product.images.map((img) => cloudinary.uploader.destroy(img.public_id))
    );
  }

  await product.deleteOne();

  res.status(200).json({
    status: 'success',
    message: 'Product deleted successfully',
  });
});

// ── Admin: get all products including inactive ───────────────────
exports.getAllProductsAdmin = catchAsync(async (req, res, next) => {
  const features = new APIFeatures(
    Product.find().populate('category', 'name slug'),
    req.query
  )
    .filter()
    .search(['name', 'brand'])
    .sort()
    .selectFields()
    .paginate();

  const products = await features.query;

  res.status(200).json({
    status: 'success',
    results: products.length,
    data: { products },
  });
});