const { query } = require('../config/database');
const { SQL_ERROR_CODE, RAISE_EXCEPTION, UNIQUE_VIOLATION_ERROR, INVALID_INPUT_ERROR } = require('../errors');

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