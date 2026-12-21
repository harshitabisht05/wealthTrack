const Joi = require('joi');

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

/**
 * Object-level rule for optional `from` / `to` query filters: from <= to.
 * Usage: Joi.object({...}).custom(fromNotAfterTo).messages(DATE_RANGE_MESSAGES)
 */
const fromNotAfterTo = (value, helpers) => {
    if (value.from && value.to && value.from > value.to) {
        return helpers.error('range.invalid');
    }
    return value;
};

const DATE_RANGE_MESSAGES = {
    'range.invalid': '"from" date cannot be later than "to" date',
};

module.exports = {
    todayDateOnly,
    dateOnly,
    fromNotAfterTo,
    DATE_RANGE_MESSAGES,
};
