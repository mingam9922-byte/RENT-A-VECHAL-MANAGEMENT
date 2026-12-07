const express = require('express');
const authMiddleware = require('../middleware/auth.middleware');
const roleMiddleware = require('../middleware/role.middleware');
const profileController = require('../controllers/profile.controller');
const customerHandoverRoutes = require('./handover.routes');
const { customerPenaltyRouter } = require('./late-penalty.routes');
const complaintRoutes = require('./complaint.routes');

const router = express.Router();

router.get('/profile', authMiddleware, roleMiddleware('CUSTOMER'), profileController.getCustomerProfile);
router.use('/bookings', customerHandoverRoutes);
router.use('/bookings', customerPenaltyRouter);
router.use('/complaints', complaintRoutes);

module.exports = router;
