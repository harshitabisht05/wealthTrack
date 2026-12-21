const Joi = require('joi');

const TRANSACTION_TYPES = ['INVEST', 'WITHDRAW'];
const MAX_INT_ID = 2147483647; // PostgreSQL INTEGER upper bound
const MAX_DECIMAL_15_2 = 9999999999999.99; // DECIMAL(15,2) upper bound
const REMARKS_MAX_LENGTH = 500; // transactions.remarks is STRING(500)

// Today's date (YYYY-MM-DD) in the server's local timezone.
const todayDateOnly = () => {
    const now = new Date();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    return `${now.getFullYear()}-${mm}-${dd}`;
};

const isRealCalendarDate = (value) => {
    const [y, m, d] = value.split('-').map(Number);
    const date = new Date(Date.UTC(y, m - 1, d));
    return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
};

/**
 * Strict YYYY-MM-DD date. Compared as a date-only string so timezone offsets
 * never shift "today" into "the future" (DATEONLY column semantics).
 */
const dateOnly = (label, { notFuture = false } = {}) =>
    Joi.string()
        .pattern(/^\d{4}-\d{2}-\d{2}$/)
        .custom((value, helpers) => {
            if (!isRealCalendarDate(value)) return helpers.error('date.invalid');
            if (notFuture && value > todayDateOnly()) return helpers.error('date.future');
            return value;
        })
        .messages({
            'string.base': `${label} must be a valid date (YYYY-MM-DD)`,
            'string.empty': `${label} is required`,
            'string.pattern.base': `${label} must be a valid date (YYYY-MM-DD)`,
            'date.invalid': `${label} must be a valid calendar date`,
            'date.future': `${label} cannot be in the future`,
        });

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
    .custom((value, helpers) => {
        if (value.from && value.to && value.from > value.to) {
            return helpers.error('range.invalid');
        }
        return value;
    })
    .messages({
        'range.invalid': '"from" date cannot be later than "to" date',
        'object.unknown': '{#label} is not a supported filter',
    });

module.exports = {
    TRANSACTION_TYPES,
    REMARKS_MAX_LENGTH,
    createTransactionSchema,
    getTransactionsQuerySchema,
};
