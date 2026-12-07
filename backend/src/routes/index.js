const express = require('express');
const healthRoutes = require('./health.routes');
const authRoutes = require('./auth.routes');
const customerRoutes = require('./customer.routes');
const shopkeeperRoutes = require('./shopkeeper.routes');
const adminRoutes = require('./admin.routes');
const vehicleRoutes = require('./vehicle.routes');
const bookingRoutes = require('./booking.routes');
const paymentRoutes = require('./payment.routes');
const notificationRoutes = require('./notification.routes');
const { publicShopRouter } = require('./shop-location.routes');

const router = express.Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/customer', customerRoutes);
router.use('/shopkeeper', shopkeeperRoutes);
router.use('/admin', adminRoutes);
router.use('/vehicles', vehicleRoutes);
router.use('/bookings', bookingRoutes);
router.use('/payments', paymentRoutes);
router.use('/notifications', notificationRoutes);
router.use('/shop', publicShopRouter);

module.exports = router;
