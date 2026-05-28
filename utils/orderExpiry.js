const Order = require('../models/orderModel');
const Product = require('../models/productModel');
const Coupon = require('../models/couponModel');

const cancelExpiredOrders = async () => {
  try {
    const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);

    const expiredOrders = await Order.find({
      status: 'pending',
      isPaid: false,
      paymentMethod: 'razorpay',
      createdAt: { $lt: thirtyMinutesAgo },
    });

    for (const order of expiredOrders) {
      // Restore stock
      for (const item of order.items) {
        await Product.findByIdAndUpdate(item.product, {
          $inc: { stock: item.quantity, sold: -item.quantity },
        });
      }

      // Restore coupon usage
      if (order.couponCode) {
        await Coupon.findOneAndUpdate(
          { code: order.couponCode },
          {
            $pull: { usedBy: order.user },
            $inc: { usedCount: -1 },
          }
        );
      }

      order.status = 'cancelled';
      order.cancelledAt = Date.now();
      order.cancelReason = 'Payment timeout — auto cancelled';
      await order.save();

      console.log(`Auto-cancelled expired order: ${order._id}`);
    }
  } catch (err) {
    console.error('Order expiry job error:', err);
  }
};

module.exports = cancelExpiredOrders;