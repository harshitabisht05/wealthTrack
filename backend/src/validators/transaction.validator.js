const Joi = require('joi');
const { dateOnly, fromNotAfterTo, DATE_RANGE_MESSAGES } = require('./common.validator');

const TRANSACTION_TYPES = ['INVEST', 'WITHDRAW'];
const MAX_INT_ID = 2147483647; // PostgreSQL INTEGER upper bound
const MAX_DECIMAL_15_2 = 9999999999999.99; // DECIMAL(15,2) upper bound
const REMARKS_MAX_LENGTH = 500; // transactions.remarks is STRING(500)

// Positive money amount with at most 2 decimal places. Rejects (instead of
// silently rounding) values like 10.555 so the stored amount is exactly what was sent.
const moneyAmount = Joi.number()
    .min(1)
    .max(MAX_DECIMAL_15_2)
    .custom((value, helpers) => {
        if (!/^\d+(\.\d{1,2})?$/.test(String(value))) return helpers.error('number.precision');
        return value;
    })
    .messages({
        'number.base': 'amount must be a valid number',
        'number.min': 'amount must be greater than zero (minimum ₹1)',
        'number.max': 'amount is too large',
        'number.precision': 'amount can have at most 2 decimal places',
        'number.infinity': 'amount must be a valid number',
    });

const investmentIdField = (label) =>
    Joi.number().integer().positive().max(MAX_INT_ID).messages({
        'number.base': `${label} must be a valid integer`,
        'number.integer': `${label} must be a valid integer`,
        'number.positive': `${label} must be a positive integer`,
        'number.max': `${label} is out of range`,
    });

// POST /api/transactions
// Unknown keys (e.g. user_id) are rejected by Joi's default object rules.
const createTransactionSchema = Joi.object({
    investment_id: investmentIdField('investment_id').required().messages({
        'any.required': 'investment_id is required',
    }),
    type: Joi.string().trim().uppercase().valid(...TRANSACTION_TYPES).required().messages({
        'any.only': 'type must be either INVEST or WITHDRAW',
        'any.required': 'type is required',
        'string.base': 'type must be either INVEST or WITHDRAW',
        'string.empty': 'type is required',
    }),
    amount: moneyAmount.required().messages({ 'any.required': 'amount is required' }),
    transaction_date: dateOnly('transaction_date', { notFuture: true }).required().messages({
        'any.required': 'transaction_date is required',
    }),
    remarks: Joi.string().trim().max(REMARKS_MAX_LENGTH).allow('', null).messages({
        'string.base': 'remarks must be text',
        'string.max': `remarks cannot exceed ${REMARKS_MAX_LENGTH} characters`,
    }),
}).messages({
    'object.unknown': '{#label} is not allowed',
});

// GET /api/transactions?type=&from=&to=&investmentId=&page=&limit=
const getTransactionsQuerySchema = Joi.object({
    type: Joi.string().trim().uppercase().valid(...TRANSACTION_TYPES).messages({
        'any.only': 'type must be either INVEST or WITHDRAW',
    }),
    from: dateOnly('from'),
    to: dateOnly('to'),
    investmentId: investmentIdField('investmentId'),
    page: Joi.number().integer().min(1).default(1).messages({
        'number.base': 'page must be a valid integer',
        'number.integer': 'page must be a valid integer',
        'number.min': 'page must be at least 1',
    }),
    limit: Joi.number().integer().min(1).max(100).default(10).messages({
        'number.base': 'limit must be a valid integer',
        'number.integer': 'limit must be a valid integer',
        'number.min': 'limit must be at least 1',
        'number.max': 'limit cannot exceed 100',
    }),
})
    .custom(fromNotAfterTo)
    .messages({
        ...DATE_RANGE_MESSAGES,
        'object.unknown': '{#label} is not a supported filter',
    });

module.exports = {
    TRANSACTION_TYPES,
    REMARKS_MAX_LENGTH,
    createTransactionSchema,
    getTransactionsQuerySchema,
};
