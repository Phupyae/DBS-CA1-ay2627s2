const commentModel = require('../models/commentModel');
const { RAISE_EXCEPTION, INVALID_INPUT_ERROR, EMPTY_RESULT_ERROR, FORBIDDEN_ERROR } = require('../errors');

// Same status codes as the review controller
function sendError(res, error) {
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
}

module.exports.create = function (req, res) {
    // Member comes from the verified JWT, never from the request body.
    // create_comment checks whether this member may comment or reply.
    const memberId = req.user.id;
    const reviewId = req.body.reviewId;
    const parentCommentId = req.body.parentCommentId ?? null;   // missing = top-level comment
    const commentText = req.body.commentText;

    return commentModel
        .create(memberId, reviewId, parentCommentId, commentText)
        .then(function () {
            return res.status(201).json({ success: true, message: 'Comment posted.' });
        })
        .catch(function (error) {
            return sendError(res, error);
        });
};

module.exports.retrieveAll = function (req, res) {
    // memberId is only used to mark which comments are the member's own (for the Delete button)
    const memberId = req.user.id;
    const reviewId = req.params.reviewId;

    return commentModel
        .retrieveAll(memberId, reviewId)
        .then(function (comments) {
            return res.status(200).json({ success: true, comments: comments });
        })
        .catch(function (error) {
            return sendError(res, error);
        });
};

module.exports.delete = function (req, res) {
    // delete_comment checks the comment belongs to this member
    const memberId = req.user.id;
    const commentId = req.body.commentId;

    return commentModel
        .delete(memberId, commentId)
        .then(function () {
            return res.status(200).json({ success: true, message: 'Comment deleted.' });
        })
        .catch(function (error) {
            return sendError(res, error);
        });
};
