const { query } = require('../config/database');
const { SQL_ERROR_CODE, RAISE_EXCEPTION, INVALID_INPUT_ERROR, FORBIDDEN_ERROR } = require('../errors');

// Turns the error codes raised by get_sale_order_summary into the app's error classes.
// Filtering, sorting, totals and the admin check all happen in the database.
function mapError(error) {
    if (error.code === SQL_ERROR_CODE.RAISE_EXCEPTION) {
        return new RAISE_EXCEPTION(error.message);      // invalid filter or sort, message from the function
    }
    if (error.code === SQL_ERROR_CODE.INSUFFICIENT_PRIVILEGE) {
        return new FORBIDDEN_ERROR(error.message);      // not an admin
    }
    if (error.code === SQL_ERROR_CODE.INVALID_TEXT_REPRESENTATION) {
        return new INVALID_INPUT_ERROR('Invalid filter value.');
    }
    return error;
}

module.exports.getSaleOrderSummary = function getSaleOrderSummary(memberId, filters) {
    const sql = 'SELECT * FROM get_sale_order_summary($1, $2, $3, $4, $5, $6, $7, $8)';
    return query(sql, [
        memberId,
        filters.startDate,
        filters.endDate,
        filters.productType,
        filters.gender,
        filters.status,
        filters.ageGroup,
        filters.sortBy,
    ])
        .then(function (result) {
            return result.rows;
        })
        .catch(function (error) {
            throw mapError(error);
        });
};