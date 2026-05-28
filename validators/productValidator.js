const Joi = require('joi');

const createProductSchema = Joi.object({
  name: Joi.string().min(2).max(200).required(),
  description: Joi.string().min(10).required(),
  price: Joi.number().min(0).required(),
  discountPrice: Joi.number().min(0).default(0),
  category: Joi.string().hex().length(24).required(),
  brand: Joi.string().max(100),
  stock: Joi.number().min(0).required(),
  tags: Joi.alternatives().try(
    Joi.array().items(Joi.string()),
    Joi.string()
  ),
  variants: Joi.alternatives().try(
    Joi.array().items(
      Joi.object({
        name: Joi.string().required(),
        options: Joi.array().items(Joi.string()),
      })
    ),
    Joi.string()
  ),
  isActive: Joi.boolean(),
  isFeatured: Joi.boolean(),
});

const updateProductSchema = Joi.object({
  name: Joi.string().min(2).max(200),
  description: Joi.string().min(10),
  price: Joi.number().min(0),
  discountPrice: Joi.number().min(0),
  category: Joi.string().hex().length(24),
  brand: Joi.string().max(100),
  stock: Joi.number().min(0),
  tags: Joi.alternatives().try(
    Joi.array().items(Joi.string()),
    Joi.string()
  ),
  variants: Joi.alternatives().try(
    Joi.array().items(
      Joi.object({
        name: Joi.string().required(),
        options: Joi.array().items(Joi.string()),
      })
    ),
    Joi.string()
  ),
  isActive: Joi.boolean(),
  isFeatured: Joi.boolean(),
});

module.exports = { createProductSchema, updateProductSchema };