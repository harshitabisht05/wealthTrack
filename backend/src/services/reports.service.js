const { Op } = require("sequelize");
const Investments = require("../models/investments");
const InvestmentProducts = require("../models/investment_products");
const { toCents, centsToNumber, calculatePct } = require("./portfolio.service");

/**
 * Groups investments by their associated product and computes per-product and
 * grand totals. Pure function (no DB access), so it is unit-testable.
 *
 * All sums are done in integer paise (BigInt) and converted to rupees only for
 * the response, using the same helpers as GET /api/portfolio, so the numbers match it.
 *
 * Output field names follow the existing GET /api/portfolio product breakdown.
 */
const buildProductReport = (investments = []) => {
    const groups = new Map();
    let totalInvestedCents = 0n;
    let totalCurrentCents = 0n;

    for (const inv of investments) {
        const product = inv.investment_product || null;
        const key = product ? product.id : null; // null = investment whose product was removed

        if (!groups.has(key)) {
            groups.set(key, {
                product_id: key,
                code: product ? product.code : null,
                name: product ? product.name : "Unassigned product",
                holdings_count: 0,
                investedCents: 0n,
                currentCents: 0n,
            });
        }

        const investedCents = toCents(inv.invested_amount);
        const currentCents = toCents(inv.current_value);
        const group = groups.get(key);
        group.holdings_count += 1;
        group.investedCents += investedCents;
        group.currentCents += currentCents;
        totalInvestedCents += investedCents;
        totalCurrentCents += currentCents;
    }

    const products = [...groups.values()]
        // Product id order (same as GET /api/portfolio); unassigned last.
        .sort((a, b) => (a.product_id ?? Infinity) - (b.product_id ?? Infinity))
        .map(({ investedCents, currentCents, ...group }) => {
            const profitLossCents = currentCents - investedCents;
            return {
                ...group,
                invested_amount: centsToNumber(investedCents),
                current_value: centsToNumber(currentCents),
                profit_loss: centsToNumber(profitLossCents),
                // (P/L / invested) * 100, rounded to 2 dp; 0 when invested is 0.
                return_pct: calculatePct(profitLossCents, investedCents),
                allocation_pct: calculatePct(investedCents, totalInvestedCents),
            };
        });

    // Grand total comes from the summed paise, never from averaging product percentages.
    const totalProfitCents = totalCurrentCents - totalInvestedCents;

    return {
        summary: {
            total_invested: centsToNumber(totalInvestedCents),
            current_value: centsToNumber(totalCurrentCents),
            total_profit: centsToNumber(totalProfitCents),
            absolute_return_pct: calculatePct(totalProfitCents, totalInvestedCents),
            total_holdings: investments.length,
        },
        products,
    };
};

/**
 * GET /api/reports/products — read-only product-wise report for one user.
 * Optional from/to filter on investment_date (inclusive).
 */
const getProductReport = async (userId, { from, to } = {}) => {
    // userId always comes from the verified token. Investments is a paranoid
    // model, so soft-deleted investments are excluded automatically.
    const where = { userId };
    if (from || to) {
        where.investment_date = {};
        if (from) where.investment_date[Op.gte] = from;
        if (to) where.investment_date[Op.lte] = to;
    }

    const rows = await Investments.findAll({
        where,
        attributes: ["id", "investmentProductId", "invested_amount", "current_value"],
        include: [
            {
                model: InvestmentProducts,
                attributes: ["id", "code", "name"],
                required: false,
            },
        ],
    });

    const report = buildProductReport(rows.map((row) => row.get({ plain: true })));

    return {
        ...report,
        filters: { from: from || null, to: to || null },
    };
};

module.exports = {
    buildProductReport,
    getProductReport,
};
