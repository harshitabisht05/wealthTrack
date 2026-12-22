// Unit tests for PAN validation (no database needed).
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { updateProfileSchema } = require("../src/validators/auth.validator");
const { investmentsSchema } = require("../src/validators/investments.validator");
const { PAN_PATTERN, isValidPan } = require("../src/validators/common.validator");

const validate = (body) => updateProfileSchema.validate(body, { abortEarly: false });

describe("PAN_PATTERN / isValidPan", () => {
    it("accepts the standard format", () => {
        for (const pan of ["ABCDE1234F", "AAAPZ0000Z", "ZZZZZ9999A"]) assert.equal(isValidPan(pan), true, pan);
    });

    it("rejects anything else, including lower case, spaces and non-strings", () => {
        for (const pan of ["abcde1234f", " ABCDE1234F", "ABCDE1234F ", "ABCDE1234", "ABCD1234EF", "ABCDE12345", "", null, undefined, 1234567890]) {
            assert.equal(isValidPan(pan), false, JSON.stringify(pan));
        }
        assert.equal(PAN_PATTERN.test("XABCDE1234F"), false, "anchored at both ends");
    });
});

describe("updateProfileSchema — pan_no", () => {
    it("trims and upper-cases a valid PAN", () => {
        const { error, value } = validate({ pan_no: "  abcde1234f " });
        assert.equal(error, undefined);
        assert.equal(value.pan_no, "ABCDE1234F");
    });

    it("accepts pan_no alone or with name/mobile", () => {
        assert.equal(validate({ pan_no: "ABCDE1234F" }).error, undefined);
        assert.equal(validate({ name: "Sampann Arora", mobile: "9876543210", pan_no: "ABCDE1234F" }).error, undefined);
    });

    it("pan_no is optional", () => {
        const { error, value } = validate({ name: "Sampann Arora" });
        assert.equal(error, undefined);
        assert.equal("pan_no" in value, false);
    });

    it("rejects wrong formats with a clear message", () => {
        const { error } = validate({ pan_no: "ABCDE12345" });
        assert.match(error.details[0].message, /Invalid PAN number format/);
    });

    it("rejects empty, blank and null", () => {
        assert.equal(validate({ pan_no: "" }).error.details[0].message, "PAN number cannot be empty.");
        assert.equal(validate({ pan_no: "   " }).error.details[0].message, "PAN number cannot be empty.");
        assert.equal(validate({ pan_no: null }).error.details[0].message, "PAN number must be text.");
    });

    it("an empty body names pan_no among the editable fields", () => {
        assert.equal(validate({}).error.details[0].message, "Provide at least one of: name, mobile, pan_no");
    });
});

describe("investmentsSchema — PAN never comes from the request", () => {
    it("rejects a pan_no key in the investment payload", () => {
        const { error } = investmentsSchema.validate({
            product_id: 1, investment_name: "Fund", invested_amount: 1, current_value: 1,
            investment_date: "2026-01-01", maturity_date: "2030-01-01", pan_no: "ABCDE1234F",
        });
        assert.match(error.message, /"pan_no" is not allowed/);
    });
});
