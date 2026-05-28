const { upload } = require('../config/cloudinary');

// Single avatar upload
exports.uploadAvatar = upload.single('avatar');

// Multiple product images (max 5)
exports.uploadProductImages = upload.array('images', 5);

// Single category cover image
exports.uploadCategoryImage = upload.single('coverImage');