const Joi = require('joi');
const { dateOnly, fromNotAfterTo, DATE_RANGE_MESSAGES } = require('./common.validator');

// GET /api/reports/products?from=YYYY-MM-DD&to=YYYY-MM-DD
// Both filters are optional and apply to investments.investment_date (inclusive).
const productReportQuerySchema = Joi.object({
    from: dateOnly('from'),
    to: dateOnly('to'),
})
    .custom(fromNotAfterTo)
    .messages({
        ...DATE_RANGE_MESSAGES,
        'object.unknown': '{#label} is not a supported filter',
    });

module.exports = { productReportQuerySchema };
