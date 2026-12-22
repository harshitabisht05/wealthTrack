// Shared setup for API integration tests.
//
// Integration tests create real rows, so they only run against a separate,
// migrated + seeded database named by TEST_DB_NAME, never the .env DB_NAME:
//   TEST_DB_NAME=wealthtrack_test npm test
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { describe, it, before, after } = require("node:test");

const TEST_DB = process.env.TEST_DB_NAME;
const envFile = path.join(__dirname, "..", "..", ".env");
const mainDb = fs.existsSync(envFile)
    ? require("dotenv").parse(fs.readFileSync(envFile)).DB_NAME
    : undefined;

const integrationEnabled = Boolean(TEST_DB) && TEST_DB !== mainDb;

// A random, well-formed test PAN (users.pan_no is UNIQUE, and test files run
// in parallel processes, so a counter alone could collide).
const randomPan = () => {
    const letter = () => String.fromCharCode(65 + Math.floor(Math.random() * 26));
    const digits = String(Math.floor(Math.random() * 10000)).padStart(4, "0");
    return `${letter()}${letter()}${letter()}${letter()}${letter()}${digits}${letter()}`;
};

/**
 * Registers a skipped placeholder suite when no test DB is configured.
 * Returns true when integration tests may run.
 */
function requireTestDb(suiteName) {
    if (!integrationEnabled) {
        describe(suiteName, () => {
            it("skipped: set TEST_DB_NAME to a separate, migrated test database", { skip: true }, () => {});
        });
        return false;
    }
    return true;
}

/**
 * Boots the Express app in-process against the test DB and returns helpers.
 * Call inside a file only after requireTestDb() returned true.
 */
function createApiHarness() {
    // Must be set before db.js loads; dotenv does not override existing env vars.
    process.env.DB_NAME = TEST_DB;

    const sequelize = require("../../src/config/db");
    const associations = require("../../src/models/index");
    const app = require("../../src/app");
    associations();

    const ctx = { baseUrl: "", productsByCode: {} };
    let server;
    let userCounter = 0;

    const request = async (method, url, { token, body } = {}) => {
        const res = await fetch(`${ctx.baseUrl}${url}`, {
            method,
            headers: {
                "Content-Type": "application/json",
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: body ? JSON.stringify(body) : undefined,
        });
        return { status: res.status, body: await res.json() };
    };

    // Investments need a saved PAN, so by default the user saves one through
    // PUT /api/profile, as a real user would. Pass { pan: null } for a user without PAN.
    const createUser = async ({ name, mobile = "9876543210", pan = randomPan() } = {}) => {
        userCounter += 1;
        const email = `api_test_${Date.now()}_${process.pid}_${userCounter}@example.com`;
        const password = "password123";
        const reg = await request("POST", "/api/register", {
            body: { name: name || `Api Tester ${userCounter}`, email, mobile, password },
        });
        assert.equal(reg.status, 201, JSON.stringify(reg.body));
        const login = await request("POST", "/api/login", { body: { email, password } });
        assert.equal(login.status, 200, "login should succeed");
        const token = login.body.token;
        if (pan) {
            const saved = await request("PUT", "/api/profile", { token, body: { pan_no: pan } });
            assert.equal(saved.status, 200, JSON.stringify(saved.body));
        }
        return { token, id: login.body.user.id, email, password, pan: pan || null };
    };

    const createInvestment = async (token, { productCode = "MF", invested, current, date = "2026-01-01", name = "Test Fund" }) => {
        const product = ctx.productsByCode[productCode];
        assert.ok(product, `product ${productCode} must be seeded`);
        const res = await request("POST", "/api/investments", {
            token,
            body: {
                product_id: product.id,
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

    before(async () => {
        await sequelize.authenticate();
        server = app.listen(0);
        await new Promise((resolve) => server.once("listening", resolve));
        ctx.baseUrl = `http://127.0.0.1:${server.address().port}`;
        const products = await request("GET", "/api/products");
        for (const p of products.body.products) ctx.productsByCode[p.code] = p;
    });

    after(async () => {
        await new Promise((resolve) => server.close(resolve));
        await sequelize.close();
    });

    return { ctx, sequelize, request, createUser, createInvestment };
}

module.exports = { requireTestDb, createApiHarness, randomPan };
