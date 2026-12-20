const express = require('express');
const router = express.Router();
const commentController = require('../controllers/commentController');
const { verifyToken } = require('../middleware/auth');

router.post('/create', verifyToken, commentController.create);
router.get('/retrieve/:reviewId', verifyToken, commentController.retrieveAll);
router.delete('/delete', verifyToken, commentController.delete);

module.exports = router;