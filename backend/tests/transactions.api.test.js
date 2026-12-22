// API integration tests for POST/GET /api/transactions.
//
// These tests create users, investments and transactions, so they only run
// against a separate, migrated + seeded test database named by TEST_DB_NAME:
//   TEST_DB_NAME=wealthtrack_test npm test
// Without TEST_DB_NAME the suite is skipped; it refuses to run on the .env DB_NAME.
const fs = require("node:fs");
const path = require("node:path");
const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { randomPan } = require("./helpers/apiHarness");

const TEST_DB = process.env.TEST_DB_NAME;
const envFile = path.join(__dirname, "..", ".env");
const mainDb = fs.existsSync(envFile) ? require("dotenv").parse(fs.readFileSync(envFile)).DB_NAME : undefined;

if (!TEST_DB || TEST_DB === mainDb) {
    describe("transactions API (integration)", () => {
        it("skipped: set TEST_DB_NAME to a separate, migrated test database", { skip: true }, () => {});
    });
} else {
    // Must be set before db.js loads; dotenv does not override existing env vars.
    process.env.DB_NAME = TEST_DB;

    const sequelize = require("../src/config/db");
    const associations = require("../src/models/index");
    const Transactions = require("../src/models/transactions");
    const app = require("../src/app");
    associations();

    let server;
    let baseUrl;
    let productId;

    const request = async (method, url, { token, body } = {}) => {
        const res = await fetch(`${baseUrl}${url}`, {
            method,
            headers: {
                "Content-Type": "application/json",
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: body ? JSON.stringify(body) : undefined,
        });
        return { status: res.status, body: await res.json() };
    };

    let userCounter = 0;
    const createUser = async () => {
        userCounter += 1;
        const email = `tx_test_${Date.now()}_${userCounter}@example.com`;
        const password = "password123";
        await request("POST", "/api/register", {
            body: { name: `Tx Tester ${userCounter}`, email, mobile: "9876543210", password },
        });
        const login = await request("POST", "/api/login", { body: { email, password } });
        assert.equal(login.status, 200, "login should succeed");
        // Investments require a saved PAN; save one the way a real user would.
        const saved = await request("PUT", "/api/profile", { token: login.body.token, body: { pan_no: randomPan() } });
        assert.equal(saved.status, 200, JSON.stringify(saved.body));
        return { token: login.body.token, id: login.body.user.id };
    };

    const createInvestment = async (token, { invested, current, date = "2026-01-01", name = "Test Fund" }) => {
        const res = await request("POST", "/api/investments", {
            token,
            body: {
                product_id: productId,
                investment_name: name,
                invested_amount: invested,
                current_value: current,
                investment_date: date,
                maturity_date: "2030-01-01",
            },
        });
        assert.equal(res.status, 201, JSON.stringify(res.body));
        return res.body.data.investment;
    };

    const getInvestment = async (token, id) => (await request("GET", `/api/investments/${id}`, { token })).body.data;
    const postTx = (token, body) => request("POST", "/api/transactions", { token, body });
    const listTx = (token, query = "") => request("GET", `/api/transactions${query}`, { token });

    before(async () => {
        await sequelize.authenticate();
        server = app.listen(0);
        await new Promise((resolve) => server.once("listening", resolve));
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        const products = await request("GET", "/api/products");
        productId = products.body.products[0].id;
    });

    after(async () => {
        await new Promise((resolve) => server.close(resolve));
        await sequelize.close();
    });

    describe("POST /api/transactions", () => {
        let user;
        let otherUser;
        before(async () => {
            user = await createUser();
            otherUser = await createUser();
        });

        it("records an INVEST and adds the amount to both balances", async () => {
            const inv = await createInvestment(user.token, { invested: 20000, current: 23000 });
            const res = await postTx(user.token, {
                investment_id: inv.id, type: "INVEST", amount: 10000, transaction_date: "2026-03-01", remarks: "Additional investment",
            });
            assert.equal(res.status, 201);
            assert.equal(res.body.success, true);
            assert.equal(res.body.message, "Transaction recorded successfully");
            assert.equal(res.body.data.transaction.transaction_type, "INVEST");
            assert.equal(res.body.data.transaction.amount, "10000.00");
            assert.equal(res.body.data.transaction.userId, undefined, "userId is not echoed back");
            assert.equal(res.body.data.investment.invested_amount, "30000.00");
            assert.equal(res.body.data.investment.current_value, "33000.00");

            const stored = await getInvestment(user.token, inv.id);
            assert.equal(stored.investment.invested_amount, "30000.00");
            assert.equal(stored.investment.current_value, "33000.00");
        });

        it("records a WITHDRAW and reduces invested_amount proportionally (guide example)", async () => {
            const inv = await createInvestment(user.token, { invested: 200000, current: 230000 });
            const res = await postTx(user.token, {
                investment_id: inv.id, type: "WITHDRAW", amount: 23000, transaction_date: "2026-03-01",
            });
            assert.equal(res.status, 201);
            assert.equal(res.body.data.investment.invested_amount, "180000.00");
            assert.equal(res.body.data.investment.current_value, "207000.00");
            assert.equal(res.body.data.investment.absolute_return_pct, 15);
            assert.equal(res.body.data.transaction.remarks, null);
        });

        it("does not create a duplicate initial transaction", async () => {
            const inv = await createInvestment(user.token, { invested: 5000, current: 5000 });
            let list = await listTx(user.token, `?investmentId=${inv.id}`);
            assert.equal(list.body.data.pagination.totalRecords, 1, "POST /investments creates exactly one INVEST");
            assert.equal(list.body.data.transactions[0].remarks, "Initial investment");

            await postTx(user.token, { investment_id: inv.id, type: "INVEST", amount: 1000, transaction_date: "2026-02-01" });
            list = await listTx(user.token, `?investmentId=${inv.id}`);
            assert.equal(list.body.data.pagination.totalRecords, 2, "POST /transactions adds only its own record");
        });

        it("rejects invalid transaction types with 400", async () => {
            const inv = await createInvestment(user.token, { invested: 1000, current: 1000 });
            const res = await postTx(user.token, { investment_id: inv.id, type: "TRANSFER", amount: 100, transaction_date: "2026-02-01" });
            assert.equal(res.status, 400);
            assert.match(res.body.errors.join(), /INVEST or WITHDRAW/);
        });

        it("rejects zero and negative amounts with 400", async () => {
            const inv = await createInvestment(user.token, { invested: 1000, current: 1000 });
            for (const amount of [0, -100]) {
                const res = await postTx(user.token, { investment_id: inv.id, type: "INVEST", amount, transaction_date: "2026-02-01" });
                assert.equal(res.status, 400, `amount ${amount}`);
            }
        });

        it("rejects user_id in the body with 400", async () => {
            const inv = await createInvestment(user.token, { invested: 1000, current: 1000 });
            const res = await postTx(user.token, {
                investment_id: inv.id, user_id: otherUser.id, type: "INVEST", amount: 100, transaction_date: "2026-02-01",
            });
            assert.equal(res.status, 400);
        });

        it("rejects a withdrawal larger than current_value with 422 and changes nothing", async () => {
            const inv = await createInvestment(user.token, { invested: 10000, current: 12000 });
            const res = await postTx(user.token, { investment_id: inv.id, type: "WITHDRAW", amount: 12000.01, transaction_date: "2026-02-01" });
            assert.equal(res.status, 422);
            const stored = await getInvestment(user.token, inv.id);
            assert.equal(stored.investment.current_value, "12000.00");
            assert.equal(stored.transactions.length, 1);
        });

        it("allows withdrawing exactly the full current_value", async () => {
            const inv = await createInvestment(user.token, { invested: 10000, current: 12000 });
            const res = await postTx(user.token, { investment_id: inv.id, type: "WITHDRAW", amount: 12000, transaction_date: "2026-02-01" });
            assert.equal(res.status, 201);
            assert.equal(res.body.data.investment.invested_amount, "0.00");
            assert.equal(res.body.data.investment.current_value, "0.00");
        });

        it("rejects future dates with 400", async () => {
            const inv = await createInvestment(user.token, { invested: 1000, current: 1000 });
            const future = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
            const res = await postTx(user.token, { investment_id: inv.id, type: "INVEST", amount: 100, transaction_date: future });
            assert.equal(res.status, 400);
        });

        it("rejects dates before investment_date with 422", async () => {
            const inv = await createInvestment(user.token, { invested: 1000, current: 1000, date: "2026-06-01" });
            const res = await postTx(user.token, { investment_id: inv.id, type: "INVEST", amount: 100, transaction_date: "2026-05-31" });
            assert.equal(res.status, 422);
            assert.match(res.body.message, /earlier than the investment date/);
        });

        it("returns 404 for another user's investment and leaves it untouched", async () => {
            const foreign = await createInvestment(otherUser.token, { invested: 5000, current: 5000 });
            const res = await postTx(user.token, { investment_id: foreign.id, type: "WITHDRAW", amount: 100, transaction_date: "2026-02-01" });
            assert.equal(res.status, 404);
            const stored = await getInvestment(otherUser.token, foreign.id);
            assert.equal(stored.investment.current_value, "5000.00");
            assert.equal(stored.transactions.length, 1);
        });

        it("returns 404 for a soft-deleted investment", async () => {
            const inv = await createInvestment(user.token, { invested: 1000, current: 1000 });
            const del = await request("DELETE", `/api/investments/${inv.id}`, { token: user.token });
            assert.equal(del.status, 200);
            const res = await postTx(user.token, { investment_id: inv.id, type: "INVEST", amount: 100, transaction_date: "2026-02-01" });
            assert.equal(res.status, 404);
        });

        it("returns 401 without a token", async () => {
            const res = await postTx(undefined, { investment_id: 1, type: "INVEST", amount: 100, transaction_date: "2026-02-01" });
            assert.equal(res.status, 401);
        });

        it("rolls back the balance update if inserting the transaction fails", async () => {
            const inv = await createInvestment(user.token, { invested: 8000, current: 9000 });
            const originalCreate = Transactions.create;
            Transactions.create = async () => {
                throw new Error("Simulated insert failure");
            };
            try {
                const res = await postTx(user.token, { investment_id: inv.id, type: "INVEST", amount: 1000, transaction_date: "2026-02-01" });
                assert.equal(res.status, 500);
            } finally {
                Transactions.create = originalCreate;
            }
            const stored = await getInvestment(user.token, inv.id);
            assert.equal(stored.investment.invested_amount, "8000.00", "balance update was rolled back");
            assert.equal(stored.investment.current_value, "9000.00");
            assert.equal(stored.transactions.length, 1);
        });

        it("serialises concurrent withdrawals with a row lock (no lost update / overdraw)", async () => {
            const inv = await createInvestment(user.token, { invested: 10000, current: 10000 });
            const body = { investment_id: inv.id, type: "WITHDRAW", amount: 6000, transaction_date: "2026-02-01" };
            const results = await Promise.all([postTx(user.token, body), postTx(user.token, body)]);
            const statuses = results.map((r) => r.status).sort();
            assert.deepEqual(statuses, [201, 422], "exactly one of two 6000 withdrawals from 10000 can succeed");
            const stored = await getInvestment(user.token, inv.id);
            assert.equal(stored.investment.current_value, "4000.00");
            assert.equal(stored.transactions.filter((t) => t.transaction_type === "WITHDRAW").length, 1);
        });

        it("applies concurrent INVESTs without losing any of them", async () => {
            const inv = await createInvestment(user.token, { invested: 1000, current: 1000 });
            const body = { investment_id: inv.id, type: "INVEST", amount: 250.5, transaction_date: "2026-02-01" };
            const results = await Promise.all([1, 2, 3, 4].map(() => postTx(user.token, body)));
            assert.ok(results.every((r) => r.status === 201));
            const stored = await getInvestment(user.token, inv.id);
            assert.equal(stored.investment.invested_amount, "2002.00");
            assert.equal(stored.investment.current_value, "2002.00");
        });
    });

    describe("GET /api/transactions", () => {
        let user;
        let inv1;
        let inv2;
        before(async () => {
            user = await createUser();
            inv1 = await createInvestment(user.token, { invested: 1000, current: 1000, date: "2026-01-01", name: "Alpha Fund" });
            inv2 = await createInvestment(user.token, { invested: 2000, current: 2000, date: "2026-02-01", name: "Beta Fund" });
            // Ledger (6 rows): initial 2026-01-01 (inv1), initial 2026-02-01 (inv2), plus:
            const txs = [
                [inv1.id, "INVEST", 500, "2026-03-10"],
                [inv1.id, "WITHDRAW", 100, "2026-04-05"],
                [inv2.id, "WITHDRAW", 200, "2026-04-05"],
                [inv2.id, "INVEST", 300, "2026-05-20"],
            ];
            for (const [investment_id, type, amount, transaction_date] of txs) {
                const res = await postTx(user.token, { investment_id, type, amount, transaction_date });
                assert.equal(res.status, 201);
            }
        });

        it("returns 200 with an empty array when the user has no transactions", async () => {
            const fresh = await createUser();
            const res = await listTx(fresh.token);
            assert.equal(res.status, 200);
            assert.deepEqual(res.body.data.transactions, []);
            assert.deepEqual(res.body.data.pagination, { totalRecords: 0, currentPage: 1, totalPages: 0, limit: 10 });
        });

        it("returns all of the user's transactions with investment and product info", async () => {
            const res = await listTx(user.token);
            assert.equal(res.status, 200);
            assert.equal(res.body.success, true);
            assert.equal(res.body.message, "Transactions fetched successfully");
            assert.equal(res.body.data.pagination.totalRecords, 6);
            const tx = res.body.data.transactions[0];
            assert.ok(tx.investment.investment_name);
            assert.ok(tx.investment.investment_product.code);
            assert.ok(tx.investment.investment_product.name);
            assert.equal(tx.userId, undefined, "no user data is exposed");
            assert.equal(tx.investment.user, undefined);
        });

        it("isolates users' data", async () => {
            const other = await createUser();
            const otherInv = await createInvestment(other.token, { invested: 999, current: 999 });
            const mine = await listTx(user.token, "?limit=100");
            assert.ok(mine.body.data.transactions.every((t) => t.investment_id !== otherInv.id));
            // Filtering by another user's investment id returns nothing (no leak).
            const probe = await listTx(user.token, `?investmentId=${otherInv.id}`);
            assert.equal(probe.status, 200);
            assert.equal(probe.body.data.pagination.totalRecords, 0);
        });

        it("filters by type", async () => {
            const invest = await listTx(user.token, "?type=INVEST");
            assert.equal(invest.body.data.pagination.totalRecords, 4);
            assert.ok(invest.body.data.transactions.every((t) => t.transaction_type === "INVEST"));
            const withdraw = await listTx(user.token, "?type=WITHDRAW");
            assert.equal(withdraw.body.data.pagination.totalRecords, 2);
            assert.ok(withdraw.body.data.transactions.every((t) => t.transaction_type === "WITHDRAW"));
        });

        it("filters by inclusive date range", async () => {
            const res = await listTx(user.token, "?from=2026-03-10&to=2026-04-05");
            assert.equal(res.body.data.pagination.totalRecords, 3);
        });

        it("filters by investment", async () => {
            const res = await listTx(user.token, `?investmentId=${inv1.id}`);
            assert.equal(res.body.data.pagination.totalRecords, 3);
            assert.ok(res.body.data.transactions.every((t) => t.investment_id === inv1.id));
        });

        it("combines filters", async () => {
            const both = await listTx(user.token, "?type=WITHDRAW&from=2026-04-01&to=2026-04-30");
            assert.equal(both.body.data.pagination.totalRecords, 2);
            const all = await listTx(user.token, `?type=WITHDRAW&from=2026-04-01&to=2026-04-30&investmentId=${inv2.id}`);
            assert.equal(all.body.data.pagination.totalRecords, 1);
            assert.equal(all.body.data.transactions[0].amount, "200.00");
        });

        it("sorts latest first (transaction_date, then created time)", async () => {
            const res = await listTx(user.token);
            const rows = res.body.data.transactions.map((t) => [t.transaction_date, t.investment_id]);
            assert.deepEqual(rows, [
                ["2026-05-20", inv2.id],
                ["2026-04-05", inv2.id], // same date: recorded later, shown first
                ["2026-04-05", inv1.id],
                ["2026-03-10", inv1.id],
                ["2026-02-01", inv2.id],
                ["2026-01-01", inv1.id],
            ]);
        });

        it("paginates", async () => {
            const p1 = await listTx(user.token, "?limit=4&page=1");
            const p2 = await listTx(user.token, "?limit=4&page=2");
            assert.equal(p1.body.data.transactions.length, 4);
            assert.equal(p2.body.data.transactions.length, 2);
            assert.deepEqual(p2.body.data.pagination, { totalRecords: 6, currentPage: 2, totalPages: 2, limit: 4 });
            const ids = new Set([...p1.body.data.transactions, ...p2.body.data.transactions].map((t) => t.id));
            assert.equal(ids.size, 6, "no overlap between pages");
        });

        it("paginates filtered results", async () => {
            const res = await listTx(user.token, "?type=INVEST&limit=3&page=2");
            assert.deepEqual(res.body.data.pagination, { totalRecords: 4, currentPage: 2, totalPages: 2, limit: 3 });
            assert.equal(res.body.data.transactions.length, 1);
        });

        it("still lists transactions of a soft-deleted investment (ledger is permanent)", async () => {
            const temp = await createInvestment(user.token, { invested: 700, current: 700, name: "Temp Fund" });
            await request("DELETE", `/api/investments/${temp.id}`, { token: user.token });
            const res = await listTx(user.token, `?investmentId=${temp.id}`);
            assert.equal(res.body.data.pagination.totalRecords, 1);
            assert.equal(res.body.data.transactions[0].investment.investment_name, "Temp Fund");
            assert.ok(res.body.data.transactions[0].investment.deletedAt);
        });

        it("rejects invalid query parameters with 400", async () => {
            for (const q of ["?type=BUY", "?from=2026-13-01", "?from=2026-05-01&to=2026-04-01", "?investmentId=abc", "?limit=500", "?userId=1"]) {
                const res = await listTx(user.token, q);
                assert.equal(res.status, 400, q);
            }
        });

        it("returns 401 without a token", async () => {
            const res = await listTx(undefined);
            assert.equal(res.status, 401);
        });
    });
}
