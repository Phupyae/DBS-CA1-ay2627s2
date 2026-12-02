const reviewModel = require('../models/reviewModel');
const { RAISE_EXCEPTION, UNIQUE_VIOLATION_ERROR, INVALID_INPUT_ERROR } = require('../errors');

module.exports.create = function (req, res) {
    // Member comes from the verified JWT, never from the request body,
    // so a user cannot create a review as someone else.
    const memberId = req.user.id;
    const productId = req.body.productId;
    const rating = req.body.rating;
    const reviewText = req.body.reviewText;

    return reviewModel
        .create(memberId, productId, rating, reviewText)
        .then(function () {
            return res.status(201).json({ success: true, message: 'Review created successfully.' });
        })
        .catch(function (error) {
            console.error(error);
            if (error instanceof RAISE_EXCEPTION || error instanceof INVALID_INPUT_ERROR) {
                return res.status(400).json({ success: false, message: error.message });
            }
            if (error instanceof UNIQUE_VIOLATION_ERROR) {
                return res.status(409).json({ success: false, message: error.message });
            }
            return res.status(500).json({ success: false, message: 'Server error.' });
        });
};