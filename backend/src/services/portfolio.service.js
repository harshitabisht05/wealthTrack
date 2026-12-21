const Investments = require("../models/investments");
const InvestmentProducts = require("../models/investment_products");

const toCents = (decimalValue) => {
    const str = String(decimalValue ?? "0").trim();
    const isNegative = str.startsWith("-");
    const unsigned = isNegative ? str.slice(1) : str;
    const [whole = "0", frac = ""] = unsigned.split(".");
    const paddedFrac = (frac + "00").slice(0, 2);
    const cents = BigInt(whole || "0") * 100n + BigInt(paddedFrac);
    return isNegative ? -cents : cents;
};

const centsToNumber = (cents) => Number(cents) / 100;

const calculatePct = (numeratorCents, denominatorCents) => {
    if (denominatorCents === 0n) {
        return 0;
    }
    const scaled = numeratorCents * 10000n;
    const isNegative = scaled < 0n;
    const absNum = isNegative ? -scaled : scaled;
    const absDen = denominatorCents < 0n ? -denominatorCents : denominatorCents;
    // Round half-up in basis points to avoid IEEE-754 floating-point errors.
    const roundedBasisPoints = (absNum * 2n + absDen) / (2n * absDen);
    const signedBasisPoints = isNegative ? -roundedBasisPoints : roundedBasisPoints;
    return Number(signedBasisPoints) / 100;
};

const getUserPortfolio = async (userId) => {
    const [products, investments] = await Promise.all([
        InvestmentProducts.findAll({
            attributes: ["id", "code", "name"],
            order: [["id", "ASC"]],
        }),
        Investments.findAll({
            where: { userId },
            attributes: ["id", "investmentProductId", "invested_amount", "current_value"],
        }),
    ]);

    const totalsByProduct = new Map();
    let totalInvestedCents = 0n;
    let totalCurrentCents = 0n;

    for (const inv of investments) {
        const productId = inv.investmentProductId;
        const investedCents = toCents(inv.invested_amount);
        const currentCents = toCents(inv.current_value);

        totalInvestedCents += investedCents;
        totalCurrentCents += currentCents;

        const existing = totalsByProduct.get(productId) || {
            holdings_count: 0,
            investedCents: 0n,
            currentCents: 0n,
        };
        existing.holdings_count += 1;
        existing.investedCents += investedCents;
        existing.currentCents += currentCents;
        totalsByProduct.set(productId, existing);
    }

    const productBreakdown = products.map((product) => {
        const agg = totalsByProduct.get(product.id) || {
            holdings_count: 0,
            investedCents: 0n,
            currentCents: 0n,
        };
        const profitLossCents = agg.currentCents - agg.investedCents;

        return {
            product_id: product.id,
            code: product.code,
            name: product.name,
            holdings_count: agg.holdings_count,
            invested_amount: centsToNumber(agg.investedCents),
            current_value: centsToNumber(agg.currentCents),
            profit_loss: centsToNumber(profitLossCents),
            return_pct: calculatePct(profitLossCents, agg.investedCents),
            allocation_pct: calculatePct(agg.investedCents, totalInvestedCents),
        };
    });

    const totalProfitCents = totalCurrentCents - totalInvestedCents;

    return {
        summary: {
            total_invested: centsToNumber(totalInvestedCents),
            current_value: centsToNumber(totalCurrentCents),
            total_profit: centsToNumber(totalProfitCents),
            absolute_return_pct: calculatePct(totalProfitCents, totalInvestedCents),
        },
        products: productBreakdown,
    };
};

module.exports = {
    getUserPortfolio,
    // Shared paise (BigInt) helpers, reused by the reports service.
    toCents,
    centsToNumber,
    calculatePct,
};
