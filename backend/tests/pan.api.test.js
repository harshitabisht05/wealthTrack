// API integration tests for the PAN rule: PAN is saved through PUT /api/profile,
// returned by GET /api/profile, and POST /api/investments refuses to create
// anything (investment or initial INVEST transaction) until a valid PAN is saved.
// See tests/helpers/apiHarness.js for the TEST_DB_NAME requirement.
const { describe, it, before } = require("node:test");
const assert = require("node:assert/strict");
const { requireTestDb, createApiHarness, randomPan } = require("./helpers/apiHarness");

if (requireTestDb("PAN API")) {
    const { ctx, sequelize, request, createUser } = createApiHarness();

    const putProfile = (token, body) => request("PUT", "/api/profile", { token, body });
    const getProfile = async (token) => (await request("GET", "/api/profile", { token })).body.user;
    const investmentBody = (extra = {}) => ({
        product_id: ctx.productsByCode.MF.id,
        investment_name: "Index Fund",
        invested_amount: 10000,
        current_value: 10500,
        investment_date: "2026-01-01",
        maturity_date: "2030-01-01",
        ...extra,
    });
    const postInvestment = (token, extra) => request("POST", "/api/investments", { token, body: investmentBody(extra) });

    // Raw counts, soft-deleted rows included, straight from the tables.
    const countRows = async (userId) => {
        const [[row]] = await sequelize.query(
            `SELECT (SELECT COUNT(*) FROM investments WHERE "userId" = :userId)::int AS investments,
                    (SELECT COUNT(*) FROM transactions WHERE "userId" = :userId)::int AS transactions`,
            { replacements: { userId } }
        );
        return row;
    };

    describe("PUT/GET /api/profile — pan_no", () => {
        it("a new user has no PAN: GET /profile returns pan_no null", async () => {
            const u = await createUser({ pan: null });
            const profile = await getProfile(u.token);
            assert.ok("pan_no" in profile, "pan_no is part of the profile");
            assert.equal(profile.pan_no, null);
        });

        it("saves a valid PAN, normalised to upper case without surrounding spaces", async () => {
            const u = await createUser({ pan: null });
            const pan = randomPan();
            const res = await putProfile(u.token, { pan_no: `  ${pan.toLowerCase()} ` });
            assert.equal(res.status, 200, JSON.stringify(res.body));
            assert.equal(res.body.success, true);
            assert.equal(res.body.message, "Profile updated successfully");
            assert.equal(res.body.data.user.pan_no, pan);
            assert.equal(res.body.data.user.password, undefined, "never the password hash");
            assert.equal((await getProfile(u.token)).pan_no, pan, "GET /profile returns the saved PAN");
        });

        it("PAN persists after logging out and back in", async () => {
            const u = await createUser({ pan: null });
            const pan = randomPan();
            await putProfile(u.token, { pan_no: pan });
            const login = await request("POST", "/api/login", { body: { email: u.email, password: u.password } });
            assert.equal(login.status, 200);
            assert.equal((await getProfile(login.body.token)).pan_no, pan);
        });

        it("an existing PAN can be changed to another valid PAN", async () => {
            const u = await createUser();
            const next = randomPan();
            const res = await putProfile(u.token, { pan_no: next });
            assert.equal(res.status, 200, JSON.stringify(res.body));
            assert.equal(res.body.data.user.pan_no, next);
        });

        it("re-saving your own PAN succeeds (it is not 'registered to another account')", async () => {
            const u = await createUser();
            const res = await putProfile(u.token, { pan_no: u.pan });
            assert.equal(res.status, 200, JSON.stringify(res.body));
            assert.equal(res.body.data.user.pan_no, u.pan);
        });

        it("rejects invalid PAN formats with 400 and leaves the stored PAN unchanged", async () => {
            const u = await createUser();
            for (const bad of ["ABCDE1234", "ABCDE12345", "ABCD12345F", "12345ABCDE", "ABCDE-1234F", "ABC DE1234F", "ABCDE1234FG", 1234567890, true, {}]) {
                const res = await putProfile(u.token, { pan_no: bad });
                assert.equal(res.status, 400, `expected 400 for ${JSON.stringify(bad)}`);
                assert.equal(res.body.message, "Validation failed");
            }
            assert.equal((await getProfile(u.token)).pan_no, u.pan);
        });

        it("rejects an empty or null PAN (it cannot be blanked once saved)", async () => {
            const u = await createUser();
            for (const blank of ["", "   ", null]) {
                const res = await putProfile(u.token, { pan_no: blank });
                assert.equal(res.status, 400, `expected 400 for ${JSON.stringify(blank)}`);
            }
            assert.equal((await getProfile(u.token)).pan_no, u.pan);
        });

        it("leaving pan_no out keeps the current PAN (name/mobile-only updates still work)", async () => {
            const withPan = await createUser();
            const res = await putProfile(withPan.token, { name: "Pan Keeper", mobile: "9123456780" });
            assert.equal(res.status, 200);
            assert.equal(res.body.data.user.pan_no, withPan.pan);

            const withoutPan = await createUser({ pan: null });
            const res2 = await putProfile(withoutPan.token, { name: "No Pan Yet" });
            assert.equal(res2.status, 200);
            assert.equal(res2.body.data.user.pan_no, null, "PAN may stay empty");
        });

        it("a PAN already registered to another account is rejected with 409, without echoing it", async () => {
            const owner = await createUser();
            const other = await createUser({ pan: null });
            const res = await putProfile(other.token, { pan_no: owner.pan.toLowerCase() });
            assert.equal(res.status, 409);
            assert.equal(res.body.message, "This PAN number is already registered with another account.");
            assert.ok(!JSON.stringify(res.body).includes(owner.pan), "the PAN is not echoed");
            assert.equal((await getProfile(other.token)).pan_no, null);
            assert.equal((await getProfile(owner.token)).pan_no, owner.pan);
        });

        it("two accounts saving the same PAN at once: one 200, one 409, never a 500", async () => {
            const a = await createUser({ pan: null });
            const b = await createUser({ pan: null });
            const pan = randomPan();
            const results = await Promise.all([putProfile(a.token, { pan_no: pan }), putProfile(b.token, { pan_no: pan })]);
            assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
        });

        it("only the token's user is updated; another user's PAN cannot be targeted", async () => {
            const a = await createUser();
            const b = await createUser();
            const newPan = randomPan();
            for (const key of ["id", "userId", "user_id"]) {
                const res = await putProfile(a.token, { [key]: b.id, pan_no: newPan });
                assert.equal(res.status, 400, `${key} must be rejected`);
            }
            assert.equal((await request("PUT", `/api/profile/${b.id}`, { token: a.token, body: { pan_no: newPan } })).status, 404);
            assert.equal((await getProfile(b.token)).pan_no, b.pan, "B's PAN untouched");

            const res = await putProfile(a.token, { pan_no: newPan });
            assert.equal(res.status, 200);
            assert.equal(res.body.data.user.id, a.id);
            assert.equal((await getProfile(b.token)).pan_no, b.pan, "still untouched after A's own update");
        });

        it("requires authentication", async () => {
            assert.equal((await putProfile(undefined, { pan_no: randomPan() })).status, 401);
        });
    });

    describe("POST /api/investments — PAN required", () => {
        it("a user with a valid PAN can create an investment (and its INVEST transaction)", async () => {
            const u = await createUser();
            const res = await postInvestment(u.token);
            assert.equal(res.status, 201, JSON.stringify(res.body));
            assert.equal(res.body.success, true);
            assert.equal(res.body.data.transaction.transaction_type, "INVEST");
            assert.deepEqual(await countRows(u.id), { investments: 1, transactions: 1 });
        });

        it("the PAN snapshot is stored on the row but not returned by the investment APIs", async () => {
            const u = await createUser();
            const res = await postInvestment(u.token);
            const id = res.body.data.investment.id;
            assert.equal("pan_no" in res.body.data.investment, false, "not in POST response");

            const [[row]] = await sequelize.query("SELECT pan_no FROM investments WHERE id = :id", { replacements: { id } });
            assert.equal(row.pan_no, u.pan, "stored from the saved profile");

            const one = await request("GET", `/api/investments/${id}`, { token: u.token });
            assert.equal("pan_no" in one.body.data.investment, false, "not in GET /investments/:id");
            const list = await request("GET", "/api/investments", { token: u.token });
            assert.equal(list.body.data.investments.some((i) => "pan_no" in i), false, "not in GET /investments");
        });

        it("a user without PAN gets 422 and nothing is written", async () => {
            const u = await createUser({ pan: null });
            const res = await postInvestment(u.token);
            assert.equal(res.status, 422);
            assert.deepEqual(res.body, {
                success: false,
                code: "PAN_REQUIRED",
                message: "Please add a valid PAN number to your profile before creating an investment.",
            });
            assert.deepEqual(await countRows(u.id), { investments: 0, transactions: 0 }, "no investment, no INVEST transaction");
        });

        it("a zero-amount investment (no INVEST transaction) is also blocked without PAN", async () => {
            const u = await createUser({ pan: null });
            const res = await postInvestment(u.token, { invested_amount: 0, current_value: 0 });
            assert.equal(res.status, 422);
            assert.deepEqual(await countRows(u.id), { investments: 0, transactions: 0 });
        });

        it("an invalid PAN stored in the database (bypassing the API) is rejected with 422", async () => {
            const u = await createUser({ pan: null });
            // Unique per run: users.pan_no has a UNIQUE index.
            const base = randomPan();
            for (const stored of [`BAD${u.id}`, base.toLowerCase(), `${base.slice(0, 9)} `]) {
                // Raw SQL skips the model validator, simulating legacy/bad data.
                await sequelize.query("UPDATE users SET pan_no = :stored WHERE id = :id", { replacements: { stored, id: u.id } });
                const res = await postInvestment(u.token);
                assert.equal(res.status, 422, `stored ${JSON.stringify(stored)} must be refused`);
                assert.equal(res.body.code, "PAN_REQUIRED");
            }
            assert.deepEqual(await countRows(u.id), { investments: 0, transactions: 0 });
        });

        it("a PAN sent in the investment request is rejected and cannot bypass the rule", async () => {
            const u = await createUser({ pan: null });
            const res = await postInvestment(u.token, { pan_no: randomPan() });
            assert.equal(res.status, 400);
            assert.ok(res.body.errors.some((e) => e.includes("pan_no")), JSON.stringify(res.body));
            assert.deepEqual(await countRows(u.id), { investments: 0, transactions: 0 });
            assert.equal((await getProfile(u.token)).pan_no, null, "profile untouched");
        });

        it("after adding a PAN through the profile, the same user can create the investment", async () => {
            const u = await createUser({ pan: null });
            assert.equal((await postInvestment(u.token)).status, 422);

            const pan = randomPan();
            assert.equal((await putProfile(u.token, { pan_no: pan })).status, 200);

            const res = await postInvestment(u.token);
            assert.equal(res.status, 201, JSON.stringify(res.body));
            assert.deepEqual(await countRows(u.id), { investments: 1, transactions: 1 });
            const [[row]] = await sequelize.query("SELECT pan_no FROM investments WHERE id = :id", { replacements: { id: res.body.data.investment.id } });
            assert.equal(row.pan_no, pan);
        });

        it("other validation still runs first: a bad body is 400, not 422", async () => {
            const u = await createUser({ pan: null });
            const res = await request("POST", "/api/investments", { token: u.token, body: { investment_name: "x" } });
            assert.equal(res.status, 400);
        });

        it("requires authentication", async () => {
            assert.equal((await request("POST", "/api/investments", { body: investmentBody() })).status, 401);
        });
    });
}
