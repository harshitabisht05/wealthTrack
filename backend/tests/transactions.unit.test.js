// Unit tests: balance calculations and request validation (no database queries).
// Run: npm test
const { describe, it, after } = require("node:test");
const assert = require("node:assert/strict");

const sequelize = require("../src/config/db");
const { applyInvest, applyWithdraw } = require("../src/services/transactions.service");
const { toCents, formatCents, calculateInvestmentMetrics } = require("../src/services/investments.service");
const { createTransactionSchema, getTransactionsQuerySchema } = require("../src/validators/transaction.validator");

// Let db.js's import-time authenticate() settle before closing the pool.
after(async () => {
    await sequelize.authenticate().catch(() => {});
    await sequelize.close();
});

const balances = (invested, current) => ({ investedCents: toCents(invested), currentCents: toCents(current) });
const fmt = ({ investedCents, currentCents }) => ({ invested: formatCents(investedCents), current: formatCents(currentCents) });

describe("INVEST calculation", () => {
    it("adds the amount to both invested_amount and current_value", () => {
        const result = applyInvest(balances("20000", "23000"), toCents("10000"));
        assert.deepEqual(fmt(result), { invested: "30000.00", current: "33000.00" });
    });

    it("keeps paise exact (no floating-point drift)", () => {
        const result = applyInvest(balances("0.10", "0.20"), toCents("0.20"));
        assert.deepEqual(fmt(result), { invested: "0.30", current: "0.40" });
    });
});

describe("WITHDRAW calculation", () => {
    it("matches the project guide worked example (2,00,000 / 2,30,000, withdraw 23,000)", () => {
        const result = applyWithdraw(balances("200000", "230000"), toCents("23000"));
        assert.deepEqual(fmt(result), { invested: "180000.00", current: "207000.00" });
    });

    it("preserves the absolute return % after a proportional withdrawal", () => {
        const before = calculateInvestmentMetrics("200000.00", "230000.00").absolute_return_pct;
        const result = fmt(applyWithdraw(balances("200000", "230000"), toCents("23000")));
        const afterPct = calculateInvestmentMetrics(result.invested, result.current).absolute_return_pct;
        assert.equal(before, 15);
        assert.equal(afterPct, 15);
    });

    it("withdrawing the full current value zeroes both balances", () => {
        const result = applyWithdraw(balances("50000", "56450.75"), toCents("56450.75"));
        assert.deepEqual(fmt(result), { invested: "0.00", current: "0.00" });
    });

    it("rounds the proportional invested amount half-up to the nearest paisa", () => {
        // 100 * (3 - 1) / 3 = 66.666... -> 66.67
        const result = applyWithdraw(balances("100", "3"), toCents("1"));
        assert.deepEqual(fmt(result), { invested: "66.67", current: "2.00" });
    });

    it("works for a loss-making investment", () => {
        // invested 1000, current 800 (-20%); withdraw 200 (25% of value) -> invested 750, current 600
        const result = applyWithdraw(balances("1000", "800"), toCents("200"));
        assert.deepEqual(fmt(result), { invested: "750.00", current: "600.00" });
    });
});

describe("createTransactionSchema", () => {
    const valid = { investment_id: 101, type: "INVEST", amount: 10000, transaction_date: "2026-01-15", remarks: "Additional investment" };
    const errorsOf = (body) => createTransactionSchema.validate(body, { abortEarly: false }).error?.details.map((d) => d.message) || [];

    it("accepts a valid body", () => {
        assert.deepEqual(errorsOf(valid), []);
    });

    it("rejects invalid transaction types", () => {
        assert.match(errorsOf({ ...valid, type: "TRANSFER" }).join(), /INVEST or WITHDRAW/);
    });

    it("rejects zero, negative and >2-decimal amounts", () => {
        assert.notDeepEqual(errorsOf({ ...valid, amount: 0 }), []);
        assert.notDeepEqual(errorsOf({ ...valid, amount: -500 }), []);
        assert.match(errorsOf({ ...valid, amount: 10.555 }).join(), /2 decimal/);
    });

    it("rejects future and malformed dates", () => {
        const future = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
        assert.match(errorsOf({ ...valid, transaction_date: future }).join(), /future/);
        assert.notDeepEqual(errorsOf({ ...valid, transaction_date: "2026-02-30" }), []);
        assert.notDeepEqual(errorsOf({ ...valid, transaction_date: "21-12-2026" }), []);
    });

    it("rejects unknown fields such as user_id", () => {
        assert.match(errorsOf({ ...valid, user_id: 2 }).join(), /user_id/);
    });

    it("rejects remarks longer than 500 characters", () => {
        assert.match(errorsOf({ ...valid, remarks: "x".repeat(501) }).join(), /500/);
    });

    it("requires investment_id, type, amount and transaction_date", () => {
        assert.equal(errorsOf({}).length, 4);
    });
});

describe("getTransactionsQuerySchema", () => {
    const validate = (q) => getTransactionsQuerySchema.validate(q, { abortEarly: false });

    it("applies pagination defaults", () => {
        assert.deepEqual(validate({}).value, { page: 1, limit: 10 });
    });

    it("rejects from > to", () => {
        assert.match(validate({ from: "2026-12-21", to: "2026-12-01" }).error.message, /from/);
    });

    it("rejects invalid type, investmentId and unknown filters", () => {
        assert.ok(validate({ type: "BUY" }).error);
        assert.ok(validate({ investmentId: "abc" }).error);
        assert.ok(validate({ userId: "1" }).error);
    });
});
