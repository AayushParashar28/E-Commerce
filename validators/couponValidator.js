const Joi = require('joi');

const createCouponSchema = Joi.object({
  code: Joi.string().min(3).max(20).required(),
  description: Joi.string().max(200),
  discountType: Joi.string().valid('percentage', 'fixed').required(),
  discountValue: Joi.number().min(0).required(),
  minimumOrderAmount: Joi.number().min(0).default(0),
  maximumDiscountAmount: Joi.number().min(0).allow(null),
  startDate: Joi.date(),
  expiryDate: Joi.date().greater('now').required(),
  usageLimit: Joi.number().min(1).allow(null),
  isActive: Joi.boolean(),
  applicableCategories: Joi.array().items(Joi.string().hex().length(24)),
});

const updateCouponSchema = Joi.object({
  description: Joi.string().max(200),
  discountType: Joi.string().valid('percentage', 'fixed'),
  discountValue: Joi.number().min(0),
  minimumOrderAmount: Joi.number().min(0),
  maximumDiscountAmount: Joi.number().min(0).allow(null),
  startDate: Joi.date(),
  expiryDate: Joi.date(),
  usageLimit: Joi.number().min(1).allow(null),
  isActive: Joi.boolean(),
  applicableCategories: Joi.array().items(Joi.string().hex().length(24)),
});

const applyCouponSchema = Joi.object({
  code: Joi.string().required(),
});

module.exports = { createCouponSchema, updateCouponSchema, applyCouponSchema };