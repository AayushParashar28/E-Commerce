const Joi = require('joi');

const createReviewSchema = Joi.object({
  rating: Joi.number().min(1).max(5).required(),
  title: Joi.string().max(100),
  comment: Joi.string().min(5).required(),
});

const updateReviewSchema = Joi.object({
  rating: Joi.number().min(1).max(5),
  title: Joi.string().max(100),
  comment: Joi.string().min(5),
});

module.exports = { createReviewSchema, updateReviewSchema };