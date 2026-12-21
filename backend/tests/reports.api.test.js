// API integration tests for GET /api/reports/products. See tests/helpers/apiHarness.js.
const { describe, it, before } = require("node:test");
const assert = require("node:assert/strict");
const { requireTestDb, createApiHarness } = require("./helpers/apiHarness");

if (requireTestDb("GET /api/reports/products (integration)")) {
    const { request, createUser, createInvestment } = createApiHarness();

    const getReport = (token, query = "") => request("GET", `/api/reports/products${query}`, { token });
    const getPortfolio = async (token) => (await request("GET", "/api/portfolio", { token })).body.data;
    const pick = (obj, keys) => Object.fromEntries(keys.map((k) => [k, obj[k]]));
    const SUMMARY_KEYS = ["total_invested", "current_value", "total_profit", "absolute_return_pct"];
    const PRODUCT_KEYS = ["product_id", "code", "name", "holdings_count", "invested_amount", "current_value", "profit_loss", "return_pct", "allocation_pct"];

    // Project guide section 4 sample data.
    const GUIDE_FIXTURE = [
        { productCode: "MF", invested: 200000, current: 230000, date: "2026-01-10" },
        { productCode: "STOCK", invested: 125000, current: 145000, date: "2026-03-15" },
        { productCode: "FD", invested: 100000, current: 108000, date: "2026-05-20" },
        { productCode: "GOLD", invested: 50000, current: 55000, date: "2026-07-01" },
        { productCode: "NPS", invested: 25000, current: 27000, date: "2026-09-30" },
    ];

    describe("GET /api/reports/products", () => {
        let user;
        let other;
        before(async () => {
            user = await createUser();
            other = await createUser();
            for (const inv of GUIDE_FIXTURE) await createInvestment(user.token, inv);
            // Noise that must never leak into `user`'s report.
            await createInvestment(other.token, { productCode: "MF", invested: 999999, current: 1, date: "2026-01-10" });
            await createInvestment(other.token, { productCode: "INSURANCE", invested: 5000, current: 5000 });
        });

        it("matches the project guide's expected totals", async () => {
            const res = await getReport(user.token);
            assert.equal(res.status, 200);
            assert.equal(res.body.success, true);
            assert.equal(res.body.message, "Product report generated successfully");
            assert.deepEqual(res.body.data.summary, {
                total_invested: 500000,
                current_value: 565000,
                total_profit: 65000,
                absolute_return_pct: 13,
                total_holdings: 5,
            });
            assert.deepEqual(res.body.data.filters, { from: null, to: null });
        });

        it("aggregates per product with correct P/L and return %", async () => {
            const { products } = (await getReport(user.token)).body.data;
            assert.deepEqual(
                products.map((p) => [p.code, p.holdings_count, p.invested_amount, p.current_value, p.profit_loss, p.return_pct, p.allocation_pct]),
                [
                    ["MF", 1, 200000, 230000, 30000, 15, 40],
                    ["STOCK", 1, 125000, 145000, 20000, 16, 25],
                    ["FD", 1, 100000, 108000, 8000, 8, 20],
                    ["GOLD", 1, 50000, 55000, 5000, 10, 10],
                    ["NPS", 1, 25000, 27000, 2000, 8, 5],
                ]
            );
            assert.ok(products.every((p) => p.name), "product names come from investment_products");
            assert.ok(!products.some((p) => p.code === "INSURANCE"), "products without holdings are not listed");
        });

        it("product rows add up exactly to the grand total", async () => {
            const { summary, products } = (await getReport(user.token)).body.data;
            const sumPaise = (key) => products.reduce((acc, p) => acc + Math.round(p[key] * 100), 0) / 100;
            assert.equal(sumPaise("invested_amount"), summary.total_invested);
            assert.equal(sumPaise("current_value"), summary.current_value);
            assert.equal(sumPaise("profit_loss"), summary.total_profit);
            assert.equal(products.reduce((acc, p) => acc + p.holdings_count, 0), summary.total_holdings);
        });

        it("matches GET /api/portfolio for the same (unfiltered) scope", async () => {
            const report = (await getReport(user.token)).body.data;
            const portfolio = await getPortfolio(user.token);
            assert.deepEqual(pick(report.summary, SUMMARY_KEYS), pick(portfolio.summary, SUMMARY_KEYS));
            const held = portfolio.products.filter((p) => p.holdings_count > 0);
            assert.deepEqual(report.products.map((p) => pick(p, PRODUCT_KEYS)), held.map((p) => pick(p, PRODUCT_KEYS)));
        });

        it("serves the same report at /api/reports/product-summary", async () => {
            const a = await getReport(user.token);
            const b = await request("GET", "/api/reports/product-summary", { token: user.token });
            assert.equal(b.status, 200);
            assert.deepEqual(b.body.data, a.body.data);
        });

        it("isolates users: other users' investments never appear", async () => {
            const res = await getReport(other.token);
            assert.equal(res.body.data.summary.total_holdings, 2);
            assert.deepEqual(res.body.data.products.map((p) => p.code), ["MF", "INSURANCE"]);
        });

        it("filters by investment_date, inclusive on both ends", async () => {
            const res = await getReport(user.token, "?from=2026-03-15&to=2026-07-01");
            assert.equal(res.status, 200);
            assert.deepEqual(res.body.data.products.map((p) => p.code), ["STOCK", "FD", "GOLD"]);
            assert.deepEqual(pick(res.body.data.summary, [...SUMMARY_KEYS, "total_holdings"]), {
                total_invested: 275000,
                current_value: 308000,
                total_profit: 33000,
                absolute_return_pct: 12, // 33,000 / 2,75,000 — not an average of product %s
                total_holdings: 3,
            });
            assert.deepEqual(res.body.data.filters, { from: "2026-03-15", to: "2026-07-01" });
        });

        it("supports from-only and to-only filters", async () => {
            const fromOnly = await getReport(user.token, "?from=2026-07-01");
            assert.deepEqual(fromOnly.body.data.products.map((p) => p.code), ["GOLD", "NPS"]);
            const toOnly = await getReport(user.token, "?to=2026-01-10");
            assert.deepEqual(toOnly.body.data.products.map((p) => p.code), ["MF"]);
        });

        it("returns zero summary and no products for a range with no investments", async () => {
            const res = await getReport(user.token, "?from=2020-01-01&to=2020-12-31");
            assert.equal(res.status, 200);
            assert.deepEqual(res.body.data.products, []);
            assert.equal(res.body.data.summary.total_invested, 0);
            assert.equal(res.body.data.summary.absolute_return_pct, 0);
        });

        it("rejects invalid dates, reversed ranges and unknown params with 400", async () => {
            for (const q of ["?from=2026-02-30", "?to=21-12-2026", "?from=2026-12-21&to=2026-01-01", "?userId=1", "?productId=1"]) {
                const res = await getReport(user.token, q);
                assert.equal(res.status, 400, q);
            }
        });

        it("returns 401 without a token", async () => {
            assert.equal((await getReport(undefined)).status, 401);
        });
    });

    describe("GET /api/reports/products — edge cases", () => {
        it("returns 200 with zero summary for a user with no investments", async () => {
            const fresh = await createUser();
            const res = await getReport(fresh.token);
            assert.equal(res.status, 200);
            assert.deepEqual(res.body.data.summary, {
                total_invested: 0, current_value: 0, total_profit: 0, absolute_return_pct: 0, total_holdings: 0,
            });
            assert.deepEqual(res.body.data.products, []);
        });

        it("excludes soft-deleted investments", async () => {
            const u = await createUser();
            await createInvestment(u.token, { productCode: "MF", invested: 1000, current: 1100 });
            const doomed = await createInvestment(u.token, { productCode: "MF", invested: 5000, current: 4000 });
            await request("DELETE", `/api/investments/${doomed.id}`, { token: u.token });
            const { summary, products } = (await getReport(u.token)).body.data;
            assert.equal(summary.total_holdings, 1);
            assert.equal(summary.total_invested, 1000);
            assert.equal(products[0].holdings_count, 1);
            assert.deepEqual(pick(summary, SUMMARY_KEYS), pick((await getPortfolio(u.token)).summary, SUMMARY_KEYS));
        });

        it("groups several holdings of the same product", async () => {
            const u = await createUser();
            await createInvestment(u.token, { productCode: "MF", invested: 1000.1, current: 1200.2 });
            await createInvestment(u.token, { productCode: "MF", invested: 2000.2, current: 1800.1 });
            await createInvestment(u.token, { productCode: "STOCK", invested: 500, current: 750 });
            const { products, summary } = (await getReport(u.token)).body.data;
            assert.deepEqual(pick(products[0], ["code", "holdings_count", "invested_amount", "current_value", "profit_loss", "return_pct"]), {
                code: "MF", holdings_count: 2, invested_amount: 3000.3, current_value: 3000.3, profit_loss: 0, return_pct: 0,
            });
            assert.equal(summary.total_holdings, 3);
            assert.equal(summary.total_invested, 3500.3);
        });

        it("handles zero invested amounts without dividing by zero", async () => {
            const u = await createUser();
            await createInvestment(u.token, { productCode: "GOLD", invested: 0, current: 500 });
            const res = await getReport(u.token);
            assert.equal(res.status, 200);
            assert.equal(res.body.data.products[0].return_pct, 0);
            assert.equal(res.body.data.products[0].profit_loss, 500);
            assert.equal(res.body.data.summary.absolute_return_pct, 0);
        });

        it("reflects transactions and still matches the portfolio afterwards", async () => {
            const u = await createUser();
            const inv = await createInvestment(u.token, { productCode: "MF", invested: 200000, current: 230000 });
            const tx = await request("POST", "/api/transactions", {
                token: u.token,
                body: { investment_id: inv.id, type: "WITHDRAW", amount: 23000, transaction_date: "2026-02-01" },
            });
            assert.equal(tx.status, 201);
            const report = (await getReport(u.token)).body.data;
            assert.deepEqual(pick(report.summary, SUMMARY_KEYS), {
                total_invested: 180000, current_value: 207000, total_profit: 27000, absolute_return_pct: 15,
            });
            assert.deepEqual(pick(report.summary, SUMMARY_KEYS), pick((await getPortfolio(u.token)).summary, SUMMARY_KEYS));
        });

        it("is read-only: investments are unchanged after generating a report", async () => {
            const u = await createUser();
            await createInvestment(u.token, { productCode: "FD", invested: 1000, current: 1050 });
            const before = (await request("GET", "/api/investments", { token: u.token })).body.data.investments;
            await getReport(u.token);
            await getReport(u.token, "?from=2026-01-01");
            const after = (await request("GET", "/api/investments", { token: u.token })).body.data.investments;
            assert.deepEqual(after, before);
        });
    });
}
