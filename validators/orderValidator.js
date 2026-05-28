const Joi = require('joi');

const placeOrderSchema = Joi.object({
  shippingAddress: Joi.object({
    label: Joi.string(),
    street: Joi.string().required(),
    city: Joi.string().required(),
    state: Joi.string().required(),
    pincode: Joi.string().required(),
    country: Joi.string().default('India'),
  }).required(),
  paymentMethod: Joi.string().valid('razorpay', 'cod').required(),
  couponCode: Joi.string().allow('', null),
});

const updateOrderStatusSchema = Joi.object({
  status: Joi.string()
    .valid('pending', 'processing', 'shipped', 'delivered', 'cancelled')
    .required(),
});

module.exports = { placeOrderSchema, updateOrderStatusSchema };