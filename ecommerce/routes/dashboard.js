const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboardController');
const { verifyToken } = require('../middleware/auth');

// get_sale_order_summary itself checks that the logged-in member is an admin
router.get('/salesOrderSummary', verifyToken, dashboardController.getSaleOrderSummary);

module.exports = router;