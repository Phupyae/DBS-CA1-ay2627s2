const dashboardModel = require('../models/dashboardModel');
const { RAISE_EXCEPTION, INVALID_INPUT_ERROR, FORBIDDEN_ERROR } = require('../errors');

// Same status codes as the review and comment controllers
function sendError(res, error) {
    console.error(error);
    if (error instanceof RAISE_EXCEPTION || error instanceof INVALID_INPUT_ERROR) {
        return res.status(400).json({ success: false, message: error.message });
    }
    if (error instanceof FORBIDDEN_ERROR) {
        return res.status(403).json({ success: false, message: error.message });
    }
    return res.status(500).json({ success: false, message: 'Server error.' });
}

module.exports.getSaleOrderSummary = function (req, res) {
    // Member comes from the verified JWT; get_sale_order_summary checks they are an admin.
    // Filters are passed through as they are (missing = no filter); the function validates them.
    const memberId = req.user.id;
    const filters = {
        startDate: req.query.startDate ?? null,
        endDate: req.query.endDate ?? null,
        productType: req.query.productType ?? null,
        gender: req.query.gender ?? null,
        status: req.query.status ?? null,
        ageGroup: req.query.ageGroup ?? null,
        sortBy: req.query.sortBy ?? null,
    };

    return dashboardModel
        .getSaleOrderSummary(memberId, filters)
        .then(function (rows) {
            return res.status(200).json({ success: true, data: rows });
        })
        .catch(function (error) {
            return sendError(res, error);
        });
};