const express = require('express');
const authMiddleware = require('../middleware/auth.middleware');
const roleMiddleware = require('../middleware/role.middleware');
const profileController = require('../controllers/profile.controller');

const router = express.Router();

router.get('/profile', authMiddleware, roleMiddleware('CUSTOMER'), profileController.getCustomerProfile);

module.exports = router;
