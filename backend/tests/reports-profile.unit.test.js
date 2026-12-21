// Unit tests: report aggregation and profile/report validation (no database queries).
const { describe, it, after } = require("node:test");
const assert = require("node:assert/strict");

const sequelize = require("../src/config/db");
const { buildProductReport } = require("../src/services/reports.service");
const { updateProfileSchema } = require("../src/validators/auth.validator");
const { productReportQuerySchema } = require("../src/validators/reports.validator");

// Let db.js's import-time authenticate() settle before closing the pool.
after(async () => {
    await sequelize.authenticate().catch(() => {});
    await sequelize.close();
});

const product = (id, code, name) => ({ id, code, name });
const MF = product(1, "MF", "Mutual Funds");
const STOCK = product(2, "STOCK", "Stocks / Equities");
const FD = product(3, "FD", "Fixed Deposits");
const GOLD = product(4, "GOLD", "Gold");
const NPS = product(5, "NPS", "NPS");
// DECIMAL columns arrive from pg as strings.
const inv = (p, invested, current) => ({ investment_product: p, invested_amount: invested, current_value: current });

describe("buildProductReport", () => {
    it("reproduces the project guide's sample dashboard", () => {
        const { summary, products } = buildProductReport([
            inv(STOCK, "125000.00", "145000.00"),
            inv(MF, "200000.00", "230000.00"),
            inv(FD, "100000.00", "108000.00"),
            inv(GOLD, "50000.00", "55000.00"),
            inv(NPS, "25000.00", "27000.00"),
        ]);
        assert.deepEqual(summary, {
            total_invested: 500000, current_value: 565000, total_profit: 65000, absolute_return_pct: 13, total_holdings: 5,
        });
        assert.deepEqual(products.map((p) => [p.code, p.return_pct, p.allocation_pct]), [
            ["MF", 15, 40], ["STOCK", 16, 25], ["FD", 8, 20], ["GOLD", 10, 10], ["NPS", 8, 5],
        ]);
    });

    it("computes overall return from totals, not by averaging product returns", () => {
        // MF: +100% on 100; STOCK: 0% on 9,900. Average of % = 50%; true return = 100/10,000 = 1%.
        const { summary } = buildProductReport([inv(MF, "100.00", "200.00"), inv(STOCK, "9900.00", "9900.00")]);
        assert.equal(summary.absolute_return_pct, 1);
    });

    it("sums in paise without floating-point drift", () => {
        const { summary, products } = buildProductReport([inv(MF, "0.10", "0.10"), inv(MF, "0.20", "0.20")]);
        assert.equal(products[0].invested_amount, 0.3); // 0.1 + 0.2 in floats would be 0.30000000000000004
        assert.equal(summary.total_invested, 0.3);
    });

    it("rounds return % to 2 decimals and handles losses", () => {
        const { products } = buildProductReport([inv(MF, "3.00", "2.00")]);
        assert.equal(products[0].profit_loss, -1);
        assert.equal(products[0].return_pct, -33.33);
    });

    it("returns 0% when invested is zero", () => {
        const { summary, products } = buildProductReport([inv(GOLD, "0.00", "500.00")]);
        assert.equal(products[0].return_pct, 0);
        assert.equal(summary.absolute_return_pct, 0);
    });

    it("keeps investments whose product was removed so totals still reconcile", () => {
        const { summary, products } = buildProductReport([inv(MF, "100.00", "110.00"), inv(null, "50.00", "40.00")]);
        assert.deepEqual(products.map((p) => [p.product_id, p.code]), [[1, "MF"], [null, null]]);
        assert.equal(summary.total_invested, 150);
    });

    it("returns zero summary and no products for no investments", () => {
        assert.deepEqual(buildProductReport([]), {
            summary: { total_invested: 0, current_value: 0, total_profit: 0, absolute_return_pct: 0, total_holdings: 0 },
            products: [],
        });
    });
});

describe("updateProfileSchema", () => {
    const errorsOf = (body) => updateProfileSchema.validate(body, { abortEarly: false }).error?.details.map((d) => d.message) || [];

    it("accepts name and/or mobile", () => {
        assert.deepEqual(errorsOf({ name: "Sampann Arora", mobile: "9876543210" }), []);
        assert.deepEqual(errorsOf({ name: "Al" }), []);
        assert.deepEqual(errorsOf({ mobile: "9876543210" }), []);
    });

    it("enforces name length 2-100 and allowed characters", () => {
        assert.notDeepEqual(errorsOf({ name: "A" }), []);
        assert.notDeepEqual(errorsOf({ name: "x".repeat(101) }), []);
        assert.deepEqual(errorsOf({ name: "x".repeat(100) }), []);
        assert.notDeepEqual(errorsOf({ name: "Robert'); DROP" }), []);
    });

    it("enforces the 10-digit mobile convention", () => {
        assert.notDeepEqual(errorsOf({ mobile: "987654321" }), []);
        assert.notDeepEqual(errorsOf({ mobile: "+919876543210" }), []);
    });

    it("rejects empty bodies and protected fields", () => {
        assert.notDeepEqual(errorsOf({}), []);
        for (const key of ["email", "password", "id", "userId", "createdAt"]) {
            assert.match(errorsOf({ name: "Valid", [key]: "x" }).join(), new RegExp(key));
        }
    });
});

describe("productReportQuerySchema", () => {
    const validate = (q) => productReportQuerySchema.validate(q, { abortEarly: false });

    it("accepts no filters, one filter, or a valid range", () => {
        assert.equal(validate({}).error, undefined);
        assert.equal(validate({ from: "2026-01-01" }).error, undefined);
        assert.equal(validate({ from: "2026-01-01", to: "2026-01-01" }).error, undefined);
    });

    it("rejects malformed dates, from > to, and unknown params", () => {
        assert.ok(validate({ from: "2026-13-01" }).error);
        assert.ok(validate({ to: "yesterday" }).error);
        assert.match(validate({ from: "2026-12-21", to: "2026-01-01" }).error.message, /from/);
        assert.ok(validate({ page: 1 }).error);
    });
});
