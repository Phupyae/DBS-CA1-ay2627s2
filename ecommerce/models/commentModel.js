const { query } = require('../config/database');
const { SQL_ERROR_CODE, RAISE_EXCEPTION, INVALID_INPUT_ERROR, EMPTY_RESULT_ERROR, FORBIDDEN_ERROR } = require('../errors');

// Turns the error codes raised by the comment procedures into the app's error classes.
// All the rules (who may comment, reply or delete) live in the database.
function mapError(error, invalidInputMessage) {
    if (error.code === SQL_ERROR_CODE.RAISE_EXCEPTION) {
        return new RAISE_EXCEPTION(error.message);      // validation message from the procedure
    }
    if (error.code === SQL_ERROR_CODE.NO_DATA_FOUND) {
        return new EMPTY_RESULT_ERROR(error.message);   // review or comment does not exist
    }
    if (error.code === SQL_ERROR_CODE.INSUFFICIENT_PRIVILEGE) {
        return new FORBIDDEN_ERROR(error.message);      // not allowed for this member
    }
    if (error.code === SQL_ERROR_CODE.INVALID_TEXT_REPRESENTATION) {
        return new INVALID_INPUT_ERROR(invalidInputMessage);
    }
    return error;
}

module.exports.create = function create(memberId, reviewId, parentCommentId, commentText) {
    // parentCommentId is null for a top-level comment, or the id of the comment being replied to
    const sql = 'CALL create_comment($1, $2, $3, $4)';
    return query(sql, [memberId, reviewId, parentCommentId, commentText])
        .then(function (result) {
            console.log(`Comment created by member ${memberId} on review ${reviewId}`);
        })
        .catch(function (error) {
            throw mapError(error, 'Review and parent comment must be whole numbers.');
        });
};

module.exports.retrieveAll = function retrieveAll(memberId, reviewId) {
    const sql = 'SELECT * FROM get_comments($1, $2)';
    return query(sql, [memberId, reviewId])
        .then(function (result) {
            return result.rows;
        })
        .catch(function (error) {
            throw mapError(error, 'Review must be a whole number.');
        });
};

module.exports.delete = function deleteComment(memberId, commentId) {
    const sql = 'CALL delete_comment($1, $2)';
    return query(sql, [memberId, commentId])
        .then(function (result) {
            console.log(`Comment ${commentId} deleted by member ${memberId}`);
        })
        .catch(function (error) {
            throw mapError(error, 'Comment must be a whole number.');
        });
};
