const mongoose = require('mongoose');

const cartItemSchema = new mongoose.Schema({
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true,
  },
  name: String,        // snapshot at time of adding
  image: String,       // snapshot at time of adding
  price: Number,       // snapshot at time of adding
  quantity: {
    type: Number,
    required: true,
    min: [1, 'Quantity must be at least 1'],
    default: 1,
  },
});

const cartSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true, // one cart per user
    },
    items: [cartItemSchema],
    totalPrice: {
      type: Number,
      default: 0,
    },
    totalItems: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

// ── Auto-calculate totals before save ────────────────────────────
cartSchema.pre('save', async function () {
  this.totalPrice = this.items.reduce(
    (acc, item) => acc + item.price * item.quantity,
    0
  );
  this.totalItems = this.items.reduce(
    (acc, item) => acc + item.quantity,
    0
  );
});

const Cart = mongoose.model('Cart', cartSchema);
module.exports = Cart;