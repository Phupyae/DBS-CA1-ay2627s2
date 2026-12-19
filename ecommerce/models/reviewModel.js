const { query } = require('../config/database');
const { SQL_ERROR_CODE, RAISE_EXCEPTION, UNIQUE_VIOLATION_ERROR, INVALID_INPUT_ERROR, EMPTY_RESULT_ERROR, FORBIDDEN_ERROR } = require('../errors');

module.exports.create = function create(memberId, productId, rating, reviewText) {
    const sql = 'CALL create_review($1, $2, $3, $4)';
    return query(sql, [memberId, productId, rating, reviewText])
        .then(function (result) {
            console.log(`Review created by member ${memberId} for product ${productId}`);
        })
        .catch(function (error) {
            if (error.code === SQL_ERROR_CODE.RAISE_EXCEPTION) {
                // Validation message written in create_review
                throw new RAISE_EXCEPTION(error.message);
            }
            if (error.code === SQL_ERROR_CODE.UNIQUE_VIOLATION) {
                // Backup for two requests arriving at the same time
                throw new UNIQUE_VIOLATION_ERROR('You have already reviewed this product.');
            }
            if (error.code === SQL_ERROR_CODE.INVALID_TEXT_REPRESENTATION) {
                throw new INVALID_INPUT_ERROR('Product and rating must be whole numbers.');
            }
            throw error;
        });
};

module.exports.retrieveAll = function retrieveAll(memberId) {
    const sql = 'SELECT * FROM get_reviews($1)';
    return query(sql, [memberId])
        .then(function (result) {
            return result.rows;
        })
        .catch(function (error) {
            if (error.code === SQL_ERROR_CODE.RAISE_EXCEPTION) {
                // Validation message written in get_reviews
                throw new RAISE_EXCEPTION(error.message);
            }
            throw error;
        });
};

module.exports.update = function update(memberId, reviewId, rating, reviewText) {
    const sql = 'CALL update_review($1, $2, $3, $4)';
    return query(sql, [memberId, reviewId, rating, reviewText])
        .then(function (result) {
            console.log(`Review ${reviewId} updated by member ${memberId}`);
        })
        .catch(function (error) {
            if (error.code === SQL_ERROR_CODE.RAISE_EXCEPTION) {
                // Validation message written in update_review
                throw new RAISE_EXCEPTION(error.message);
            }
            if (error.code === SQL_ERROR_CODE.NO_DATA_FOUND) {
                throw new EMPTY_RESULT_ERROR(error.message);
            }
            if (error.code === SQL_ERROR_CODE.INSUFFICIENT_PRIVILEGE) {
                throw new FORBIDDEN_ERROR(error.message);
            }
            if (error.code === SQL_ERROR_CODE.INVALID_TEXT_REPRESENTATION) {
                throw new INVALID_INPUT_ERROR('Review and rating must be whole numbers.');
            }
            throw error;
        });
};

module.exports.delete = function deleteReview(memberId, reviewId) {
    const sql = 'CALL delete_review($1, $2)';
    return query(sql, [memberId, reviewId])
        .then(function (result) {
            console.log(`Review ${reviewId} and its comments deleted by member ${memberId}`);
        })
        .catch(function (error) {
            if (error.code === SQL_ERROR_CODE.RAISE_EXCEPTION) {
                // Validation message written in delete_review
                throw new RAISE_EXCEPTION(error.message);
            }
            if (error.code === SQL_ERROR_CODE.NO_DATA_FOUND) {
                throw new EMPTY_RESULT_ERROR(error.message);
            }
            if (error.code === SQL_ERROR_CODE.INSUFFICIENT_PRIVILEGE) {
                throw new FORBIDDEN_ERROR(error.message);
            }
            if (error.code === SQL_ERROR_CODE.INVALID_TEXT_REPRESENTATION) {
                throw new INVALID_INPUT_ERROR('Review must be a whole number.');
            }
            throw error;
        });
};