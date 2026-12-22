const User = require("../models/users");
const sequelize = require("../config/db");
const { isValidPan } = require("../validators/common.validator");
const Investments = require("../models/investments");
const Transactions = require("../models/transactions");
const InvestmentProducts = require("../models/investment_products");

const createHttpError = (message, statusCode) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

const PAN_REQUIRED_CODE = "PAN_REQUIRED";
const PAN_REQUIRED_MESSAGE = "Please add a valid PAN number to your profile before creating an investment.";

const createInvestment = async (userId, investment_data) => {
    const { product_id, investment_name, invested_amount, current_value, investment_date, maturity_date, details, notes, remarks = "Initial investment" } = investment_data;

    const product = await InvestmentProducts.findByPk(product_id);
    if (!product) {
        throw createHttpError("Investment product not found!", 404);
    }

    return await sequelize.transaction(async (t) => {

        // PAN comes only from the authenticated user's saved profile, never from
        // the request body (investmentsSchema rejects a pan_no key). The row lock,
        // taken inside this transaction, stops the PAN changing mid-creation.
        const user = await User.findByPk(userId, {
            attributes: ["id", "pan_no"],
            transaction: t,
            lock: t.LOCK.UPDATE
        });

        if (!user) {
            throw createHttpError('User not found!', 404);
        }

        // PAN is mandatory, and must be well-formed, before any row is written:
        // no investment and no initial INVEST transaction are created.
        if (!isValidPan(user.pan_no)) {
            const error = createHttpError(PAN_REQUIRED_MESSAGE, 422);
            error.code = PAN_REQUIRED_CODE;
            throw error;
        }

        const created = await Investments.create({
            userId, investmentProductId: product_id, investment_name, invested_amount, current_value, investment_date, maturity_date, details, notes, pan_no: user.pan_no
        }, { transaction: t });

        // The PAN snapshot is stored on the row but kept out of the response,
        // which keeps the same shape as before.
        const { pan_no: _panSnapshot, ...investment } = created.get({ plain: true });

        let transaction = null;

        if (Number(invested_amount) > 0) {
            transaction = await Transactions.create({
                userId, investment_id: investment.id, transaction_type: "INVEST", amount: invested_amount, transaction_date: investment_date, remarks
            }, { transaction: t });
        }

        return { investment, transaction };
    });
};

const SORT_OPTIONS = {
    investment_date_desc: [["investment_date", "DESC"], ["id", "DESC"]],
    investment_date_asc: [["investment_date", "ASC"], ["id", "ASC"]],
    invested_amount_desc: [["invested_amount", "DESC"], ["id", "DESC"]],
    invested_amount_asc: [["invested_amount", "ASC"], ["id", "ASC"]],
};

const toCents = (decimalValue) => {
    const str = String(decimalValue).trim();
    const isNegative = str.startsWith("-");
    const unsigned = isNegative ? str.slice(1) : str;
    const [whole = "0", frac = ""] = unsigned.split(".");
    const paddedFrac = (frac + "00").slice(0, 2);
    const cents = BigInt(whole || "0") * 100n + BigInt(paddedFrac);
    return isNegative ? -cents : cents;
};

const formatCents = (cents) => {
    const isNegative = cents < 0n;
    const abs = isNegative ? -cents : cents;
    const whole = abs / 100n;
    const frac = (abs % 100n).toString().padStart(2, "0");
    return `${isNegative ? "-" : ""}${whole}.${frac}`;
};

const calculateInvestmentMetrics = (investedAmount, currentValue) => {
    const investedCents = toCents(investedAmount);
    const currentCents = toCents(currentValue);
    const profitLossCents = currentCents - investedCents;
    const profit_loss = formatCents(profitLossCents);

    if (investedCents === 0n) {
        return { profit_loss, absolute_return_pct: 0 };
    }

    const numerator = profitLossCents * 10000n;
    const isNegative = numerator < 0n;
    const absNum = isNegative ? -numerator : numerator;
    const absDen = investedCents < 0n ? -investedCents : investedCents;
    // Round half-up in integer basis points to avoid IEEE-754 precision errors.
    const roundedBasisPoints = (absNum * 2n + absDen) / (2n * absDen);
    const signedBasisPoints = isNegative ? -roundedBasisPoints : roundedBasisPoints;

    return {
        profit_loss,
        absolute_return_pct: Number(signedBasisPoints) / 100,
    };
};

const INVESTMENT_ATTRIBUTES = [
    "id",
    "userId",
    "investmentProductId",
    "investment_name",
    "invested_amount",
    "current_value",
    "investment_date",
    "maturity_date",
    "details",
    "notes",
    "createdAt",
    "updatedAt",
];

const TRANSACTION_ATTRIBUTES = [
    "id",
    "investment_id",
    "transaction_type",
    "amount",
    "transaction_date",
    "remarks",
    "createdAt",
    "updatedAt",
];

const PRODUCT_INCLUDE = {
    model: InvestmentProducts,
    attributes: ["id", "code", "name"],
};

const UPDATABLE_FIELDS = [
    "investment_name",
    "invested_amount",
    "current_value",
    "investment_date",
    "maturity_date",
    "details",
    "notes",
];

const toDateOnly = (dateValue) => new Date(dateValue).toISOString().slice(0, 10);

const formatInvestmentWithMetrics = (record) => {
    const plain = record.get({ plain: true });
    const metrics = calculateInvestmentMetrics(plain.invested_amount, plain.current_value);
    return {
        ...plain,
        ...metrics,
    };
};

const getUserInvestments = async (userId, { productId, page = 1, limit = 10, sort = "investment_date_desc" } = {}) => {
    const where = { userId };
    if (productId !== undefined) {
        where.investmentProductId = productId;
    }

    const offset = (page - 1) * limit;
    const order = SORT_OPTIONS[sort] || SORT_OPTIONS.investment_date_desc;

    const { count, rows } = await Investments.findAndCountAll({
        where,
        include: [PRODUCT_INCLUDE],
        attributes: INVESTMENT_ATTRIBUTES,
        order,
        limit,
        offset,
    });

    const investments = rows.map(formatInvestmentWithMetrics);
    const totalPages = Math.ceil(count / limit);

    return {
        investments,
        pagination: {
            totalRecords: count,
            currentPage: page,
            totalPages,
            limit,
        },
    };
};

const getUserInvestmentById = async (userId, investmentId) => {
    const record = await Investments.findOne({
        where: { id: investmentId, userId },
        include: [
            PRODUCT_INCLUDE,
            {
                model: Transactions,
                where: { userId },
                required: false,
                attributes: TRANSACTION_ATTRIBUTES,
            },
        ],
        attributes: INVESTMENT_ATTRIBUTES,
        order: [
            [Transactions, "transaction_date", "DESC"],
            [Transactions, "id", "DESC"],
        ],
    });

    if (!record) {
        throw createHttpError("Investment not found", 404);
    }

    const plain = record.get({ plain: true });
    const { transactions = [], ...investmentData } = plain;
    const metrics = calculateInvestmentMetrics(investmentData.invested_amount, investmentData.current_value);

    return {
        investment: {
            ...investmentData,
            ...metrics,
        },
        transactions,
    };
};

const updateUserInvestment = async (userId, investmentId, updateData) => {
    const investment = await Investments.findOne({
        where: { id: investmentId, userId },
        include: [PRODUCT_INCLUDE],
        attributes: INVESTMENT_ATTRIBUTES,
    });

    if (!investment) {
        throw createHttpError("Investment not found", 404);
    }

    if (updateData.invested_amount !== undefined) {
        const txCount = await Transactions.count({
            where: { investment_id: investmentId, userId },
        });
        if (txCount > 0) {
            throw createHttpError(
                "invested_amount cannot be modified directly once transactions exist. Use the transactions API instead.",
                400
            );
        }
    }

    if (updateData.investment_date !== undefined) {
        const earliestTxDate = await Transactions.min("transaction_date", {
            where: { investment_id: investmentId, userId },
        });
        if (earliestTxDate && toDateOnly(updateData.investment_date) > toDateOnly(earliestTxDate)) {
            throw createHttpError("investment_date cannot be later than existing transaction dates", 400);
        }
    }

    const effectiveInvestmentDate =
        updateData.investment_date !== undefined
            ? toDateOnly(updateData.investment_date)
            : toDateOnly(investment.investment_date);
    const effectiveMaturityDate =
        updateData.maturity_date !== undefined
            ? toDateOnly(updateData.maturity_date)
            : toDateOnly(investment.maturity_date);

    if (effectiveMaturityDate <= effectiveInvestmentDate) {
        throw createHttpError("maturity_date must be later than investment_date", 400);
    }

    const updates = {};
    for (const field of UPDATABLE_FIELDS) {
        if (updateData[field] === undefined) continue;
        if (field === "investment_name") {
            updates[field] = updateData[field].trim();
        } else if (field === "investment_date" || field === "maturity_date") {
            updates[field] = toDateOnly(updateData[field]);
        } else {
            updates[field] = updateData[field];
        }
    }

    await investment.update(updates);
    await investment.reload({
        include: [PRODUCT_INCLUDE],
        attributes: INVESTMENT_ATTRIBUTES,
    });

    return {
        investment: formatInvestmentWithMetrics(investment),
    };
};

const deleteUserInvestment = async (userId, investmentId) => {
    const investment = await Investments.findOne({
        where: { id: investmentId, userId },
    });

    if (!investment) {
        throw createHttpError("Investment not found", 404);
    }

    // Soft-delete using Sequelize paranoid mode so associated transactions stay intact.
    await investment.destroy();
};

module.exports = {
    createInvestment,
    getUserInvestments,
    getUserInvestmentById,
    updateUserInvestment,
    deleteUserInvestment,
    // Shared paise (BigInt) helpers, reused by the transactions service.
    toCents,
    formatCents,
    calculateInvestmentMetrics,
    createHttpError,
};