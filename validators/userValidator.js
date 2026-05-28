const Joi = require('joi');

const updateProfileSchema = Joi.object({
  name: Joi.string().min(2).max(50),
  email: Joi.string().email(),
});

const addAddressSchema = Joi.object({
  label: Joi.string().valid('home', 'work', 'other').default('home'),
  street: Joi.string().required(),
  city: Joi.string().required(),
  state: Joi.string().required(),
  pincode: Joi.string().required(),
  country: Joi.string().default('India'),
  isDefault: Joi.boolean().default(false),
});

const updateAddressSchema = Joi.object({
  label: Joi.string().valid('home', 'work', 'other'),
  street: Joi.string(),
  city: Joi.string(),
  state: Joi.string(),
  pincode: Joi.string(),
  country: Joi.string(),
  isDefault: Joi.boolean(),
});

module.exports = {
  updateProfileSchema,
  addAddressSchema,
  updateAddressSchema,
};