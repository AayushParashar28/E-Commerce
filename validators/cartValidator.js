const Joi = require('joi');

const addToCartSchema = Joi.object({
  productId: Joi.string().hex().length(24).required(),
  quantity: Joi.number().min(1).default(1),
});

const updateCartItemSchema = Joi.object({
  quantity: Joi.number().min(1).required(),
});

module.exports = { addToCartSchema, updateCartItemSchema };