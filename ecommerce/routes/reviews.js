const express = require('express');
const router = express.Router();
const reviewController = require('../controllers/reviewController');
const { verifyToken } = require('../middleware/auth');

router.post('/create', verifyToken, reviewController.create);
router.get('/retrieve/all', verifyToken, reviewController.retrieveAll);
router.put('/update', verifyToken, reviewController.update);
router.delete('/delete', verifyToken, reviewController.delete);

module.exports = router;