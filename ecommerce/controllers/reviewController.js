const reviewModel = require('../models/reviewModel');
const { RAISE_EXCEPTION, UNIQUE_VIOLATION_ERROR, INVALID_INPUT_ERROR, EMPTY_RESULT_ERROR, FORBIDDEN_ERROR } = require('../errors');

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

module.exports.retrieveAll = function (req, res) {
    // Only the logged-in member's own reviews
    const memberId = req.user.id;

    return reviewModel
        .retrieveAll(memberId)
        .then(function (reviews) {
            return res.status(200).json({ success: true, reviews: reviews });
        })
        .catch(function (error) {
            console.error(error);
            if (error instanceof RAISE_EXCEPTION) {
                return res.status(400).json({ success: false, message: error.message });
            }
            return res.status(500).json({ success: false, message: 'Server error.' });
        });
};

module.exports.update = function (req, res) {
    // Member comes from the verified JWT; update_review checks the review is theirs.
    const memberId = req.user.id;
    const reviewId = req.body.reviewId;
    const rating = req.body.rating;
    const reviewText = req.body.reviewText;

    return reviewModel
        .update(memberId, reviewId, rating, reviewText)
        .then(function () {
            return res.status(200).json({ success: true, message: 'Review updated successfully.' });
        })
        .catch(function (error) {
            console.error(error);
            if (error instanceof RAISE_EXCEPTION || error instanceof INVALID_INPUT_ERROR) {
                return res.status(400).json({ success: false, message: error.message });
            }
            if (error instanceof FORBIDDEN_ERROR) {
                return res.status(403).json({ success: false, message: error.message });
            }
            if (error instanceof EMPTY_RESULT_ERROR) {
                return res.status(404).json({ success: false, message: error.message });
            }
            return res.status(500).json({ success: false, message: 'Server error.' });
        });
};

module.exports.delete = function (req, res) {
    // Member comes from the verified JWT; delete_review checks the review is theirs.
    const memberId = req.user.id;
    const reviewId = req.body.reviewId;

    return reviewModel
        .delete(memberId, reviewId)
        .then(function () {
            return res.status(200).json({ success: true, message: 'Review and its comments deleted successfully.' });
        })
        .catch(function (error) {
            console.error(error);
            if (error instanceof RAISE_EXCEPTION || error instanceof INVALID_INPUT_ERROR) {
                return res.status(400).json({ success: false, message: error.message });
            }
            if (error instanceof FORBIDDEN_ERROR) {
                return res.status(403).json({ success: false, message: error.message });
            }
            if (error instanceof EMPTY_RESULT_ERROR) {
                return res.status(404).json({ success: false, message: error.message });
            }
            return res.status(500).json({ success: false, message: 'Server error.' });
        });
};