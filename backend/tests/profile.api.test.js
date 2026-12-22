// API integration tests for PUT /api/profile. See tests/helpers/apiHarness.js.
const { describe, it, before } = require("node:test");
const assert = require("node:assert/strict");
const { requireTestDb, createApiHarness } = require("./helpers/apiHarness");

if (requireTestDb("PUT /api/profile (integration)")) {
    const { request, createUser } = createApiHarness();
    const jwt = require("jsonwebtoken");

    const SAFE_USER_KEYS = ["createdAt", "email", "id", "mobile", "name", "pan_no", "updatedAt"];
    const putProfile = (token, body) => request("PUT", "/api/profile", { token, body });
    const getProfile = async (token) => (await request("GET", "/api/profile", { token })).body.user;

    describe("PUT /api/profile", () => {
        let user;
        let other;
        before(async () => {
            user = await createUser({ name: "Original Name", mobile: "9000000001" });
            other = await createUser({ name: "Other Person", mobile: "9000000002" });
        });

        it("updates the name", async () => {
            const res = await putProfile(user.token, { name: "Sampann Arora" });
            assert.equal(res.status, 200);
            assert.equal(res.body.success, true);
            assert.equal(res.body.message, "Profile updated successfully");
            assert.equal(res.body.data.user.name, "Sampann Arora");
            assert.equal(res.body.data.user.mobile, "9000000001", "mobile untouched");
            assert.equal((await getProfile(user.token)).name, "Sampann Arora");
        });

        it("updates the mobile number", async () => {
            const res = await putProfile(user.token, { mobile: "9876543210" });
            assert.equal(res.status, 200);
            assert.equal(res.body.data.user.mobile, "9876543210");
            assert.equal(res.body.data.user.name, "Sampann Arora", "name untouched");
        });

        it("updates name and mobile together, trimming whitespace", async () => {
            const res = await putProfile(user.token, { name: "  Sam Arora  ", mobile: " 9123456780 " });
            assert.equal(res.status, 200);
            assert.equal(res.body.data.user.name, "Sam Arora");
            assert.equal(res.body.data.user.mobile, "9123456780");
        });

        it("never returns the password hash or other sensitive fields", async () => {
            const res = await putProfile(user.token, { name: "Sam Arora" });
            assert.deepEqual(Object.keys(res.body.data.user).sort(), SAFE_USER_KEYS);
            assert.equal(res.body.data.user.email, user.email);
        });

        it("rejects invalid names with 400", async () => {
            for (const name of ["A", "x".repeat(101), "Bad@Name", "", "   ", 12345, null]) {
                const res = await putProfile(user.token, { name });
                assert.equal(res.status, 400, `name ${JSON.stringify(name)}`);
            }
            assert.equal((await getProfile(user.token)).name, "Sam Arora", "nothing was saved");
        });

        it("rejects invalid mobile numbers with 400", async () => {
            for (const mobile of ["12345", "98765abcde", "98765432101", "", 9876543210]) {
                const res = await putProfile(user.token, { mobile });
                assert.equal(res.status, 400, `mobile ${JSON.stringify(mobile)}`);
            }
            assert.equal((await getProfile(user.token)).mobile, "9123456780");
        });

        it("rejects unknown and protected fields with 400", async () => {
            const attempts = [
                { email: "hacker@example.com" },
                { password: "newpassword123" },
                { id: other.id },
                { userId: other.id },
                { user_id: other.id },
                { createdAt: "2020-01-01" },
                { name: "Valid Name", password_hash: "x" },
            ];
            for (const body of attempts) {
                const res = await putProfile(user.token, body);
                assert.equal(res.status, 400, JSON.stringify(body));
            }
            const profile = await getProfile(user.token);
            assert.equal(profile.email, user.email);
            assert.equal(profile.name, "Sam Arora");
        });

        it("rejects an empty body with 400", async () => {
            const res = await putProfile(user.token, {});
            assert.equal(res.status, 400);
            assert.match(res.body.errors.join(), /at least one/);
        });

        it("only ever updates the token owner's profile", async () => {
            await putProfile(user.token, { name: "Only Mine" });
            const otherProfile = await getProfile(other.token);
            assert.equal(otherProfile.name, "Other Person");
            assert.equal(otherProfile.mobile, "9000000002");
            // There is no id-in-URL variant to target someone else.
            const byUrl = await request("PUT", `/api/profile/${other.id}`, { token: user.token, body: { name: "Hijack" } });
            assert.equal(byUrl.status, 404);
            assert.equal((await getProfile(other.token)).name, "Other Person");
        });

        it("keeps the session: same token still works and login is unaffected", async () => {
            await putProfile(user.token, { name: "Still Signed In" });
            assert.equal((await getProfile(user.token)).name, "Still Signed In");
            const login = await request("POST", "/api/login", { body: { email: user.email, password: "password123" } });
            assert.equal(login.status, 200);
            assert.equal(login.body.user.name, "Still Signed In");
        });

        it("returns 404 when the token's user no longer exists", async () => {
            const ghostToken = jwt.sign({ id: 2147483000, email: "ghost@example.com" }, process.env.JWT_SECRET, { expiresIn: "5m" });
            const res = await putProfile(ghostToken, { name: "Ghost User" });
            assert.equal(res.status, 404);
        });

        it("returns 401 without a valid token", async () => {
            assert.equal((await putProfile(undefined, { name: "No Token" })).status, 401);
            assert.equal((await putProfile("not-a-jwt", { name: "Bad Token" })).status, 401);
        });
    });
}
