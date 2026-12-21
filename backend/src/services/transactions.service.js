const { Op } = require("sequelize");
const sequelize = require("../config/db");
const Investments = require("../models/investments");
const Transactions = require("../models/transactions");
const InvestmentProducts = require("../models/investment_products");
const {
    toCents,
    formatCents,
    calculateInvestmentMetrics,
    createHttpError,
} = require("./investments.service");

// DECIMAL(15,2) upper bound, in paise.
const MAX_DECIMAL_15_2_CENTS = 999999999999999n;

const TRANSACTION_ATTRIBUTES = [
    "id",
    "investment_id",
    "transaction_type",
    "amount",
    "transaction_date",
    "remarks",
    "createdAt",
];

/**
 * INVEST of A: invested_amount += A, current_value += A.
 * All values are BigInt paise, so there is no floating-point rounding.
 */
const applyInvest = ({ investedCents, currentCents }, amountCents) => ({
    investedCents: investedCents + amountCents,
    currentCents: currentCents + amountCents,
});

/**
 * WITHDRAW of W:
 *   invested_amount = invested * (1 - W / current)  =  invested * (current - W) / current
 *   current_value   = current - W
 * The single division is done last and rounded half-up to the nearest paisa,
 * which keeps the investment's return % unchanged after the withdrawal.
 * Caller must ensure 0 < W <= current.
 */
const applyWithdraw = ({ investedCents, currentCents }, amountCents) => {
    const remainingCents = currentCents - amountCents;
    if (remainingCents === 0n) {
        return { investedCents: 0n, currentCents: 0n };
    }
    const numerator = investedCents * remainingCents;
    const newInvestedCents = (numerator * 2n + currentCents) / (2n * currentCents);
    return { investedCents: newInvestedCents, currentCents: remainingCents };
};

const toDateOnlyString = (value) =>
    value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10);

/**
 * POST /api/transactions
 * Records an INVEST / WITHDRAW against one of the user's active investments and
 * updates that investment's balances atomically.
 */
const createTransaction = async (userId, { investment_id, type, amount, transaction_date, remarks }) => {
    const amountCents = toCents(amount);
    const cleanRemarks = typeof remarks === "string" && remarks.trim() !== "" ? remarks.trim() : null;

    // Managed transaction: COMMIT if the callback resolves, ROLLBACK if it throws.
    return sequelize.transaction(async (t) => {
        // SELECT ... FOR UPDATE: locks the investment row until COMMIT/ROLLBACK, so a
        // concurrent transaction on the same investment waits and then reads the
        // updated balances instead of overwriting them (no lost updates).
        // The userId condition enforces ownership; paranoid mode excludes soft-deleted rows.
        const investment = await Investments.findOne({
            where: { id: investment_id, userId },
            transaction: t,
            lock: t.LOCK.UPDATE,
        });

        if (!investment) {
            throw createHttpError("Investment not found", 404);
        }

        if (transaction_date < toDateOnlyString(investment.investment_date)) {
            throw createHttpError(
                `transaction_date cannot be earlier than the investment date (${toDateOnlyString(investment.investment_date)})`,
                422
            );
        }

        const balances = {
            investedCents: toCents(investment.invested_amount),
            currentCents: toCents(investment.current_value),
        };

        let updated;
        if (type === "WITHDRAW") {
            if (amountCents > balances.currentCents) {
                throw createHttpError(
                    `Withdrawal amount exceeds the current value of this investment (${formatCents(balances.currentCents)})`,
                    422
                );
            }
            updated = applyWithdraw(balances, amountCents);
        } else {
            updated = applyInvest(balances, amountCents);
            if (updated.investedCents > MAX_DECIMAL_15_2_CENTS || updated.currentCents > MAX_DECIMAL_15_2_CENTS) {
                throw createHttpError("This investment would exceed the maximum supported balance", 422);
            }
        }

        await investment.update(
            {
                invested_amount: formatCents(updated.investedCents),
                current_value: formatCents(updated.currentCents),
            },
            { transaction: t }
        );

        const transaction = await Transactions.create(
            {
                userId,
                investment_id: investment.id,
                transaction_type: type,
                amount: formatCents(amountCents),
                transaction_date,
                remarks: cleanRemarks,
            },
            { transaction: t }
        );

        const investedAmount = formatCents(updated.investedCents);
        const currentValue = formatCents(updated.currentCents);

        return {
            transaction: {
                id: transaction.id,
                investment_id: transaction.investment_id,
                transaction_type: transaction.transaction_type,
                amount: transaction.amount,
                transaction_date: transaction.transaction_date,
                remarks: transaction.remarks,
                createdAt: transaction.createdAt,
            },
            investment: {
                id: investment.id,
                investment_name: investment.investment_name,
                invested_amount: investedAmount,
                current_value: currentValue,
                ...calculateInvestmentMetrics(investedAmount, currentValue),
            },
        };
    });
};

/**
 * GET /api/transactions
 * Lists the user's transactions, latest first, with optional filters and pagination.
 */
const getUserTransactions = async (userId, { type, from, to, investmentId, page = 1, limit = 10 } = {}) => {
    // userId always comes from the verified token, never from the query.
    const where = { userId };

    if (type) where.transaction_type = type;
    if (investmentId !== undefined) where.investment_id = investmentId;
    if (from || to) {
        where.transaction_date = {};
        if (from) where.transaction_date[Op.gte] = from;
        if (to) where.transaction_date[Op.lte] = to;
    }

    const offset = (page - 1) * limit;

    const { count, rows } = await Transactions.findAndCountAll({
        where,
        attributes: TRANSACTION_ATTRIBUTES,
        include: [
            {
                model: Investments,
                attributes: ["id", "investment_name", "deletedAt"],
                // Transactions are a permanent ledger: keep showing the investment
                // name even after the investment has been soft-deleted.
                paranoid: false,
                required: false,
                include: [
                    {
                        model: InvestmentProducts,
                        attributes: ["id", "code", "name"],
                        required: false,
                    },
                ],
            },
        ],
        order: [
            ["transaction_date", "DESC"],
            ["createdAt", "DESC"],
            ["id", "DESC"],
        ],
        limit,
        offset,
    });

    return {
        transactions: rows.map((row) => row.get({ plain: true })),
        pagination: {
            totalRecords: count,
            currentPage: page,
            totalPages: Math.ceil(count / limit),
            limit,
        },
    };
};

module.exports = {
    createTransaction,
    getUserTransactions,
    applyInvest,
    applyWithdraw,
};
