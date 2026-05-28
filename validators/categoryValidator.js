const Joi = require('joi');

const createCategorySchema = Joi.object({
  name: Joi.string().min(2).max(50).required(),
  description: Joi.string().max(500),
  parent: Joi.string().hex().length(24), // valid ObjectId
  isActive: Joi.boolean(),
});

const updateCategorySchema = Joi.object({
  name: Joi.string().min(2).max(50),
  description: Joi.string().max(500),
  parent: Joi.string().hex().length(24).allow(null),
  isActive: Joi.boolean(),
});

module.exports = { createCategorySchema, updateCategorySchema };