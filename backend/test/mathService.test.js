import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateMessage } from "../services/mathService.js";

test("calculates arithmetic expressions with operator precedence", () => {
    assert.deepEqual(calculateMessage("what is 2 + 3 * 4?"), { value: 14 });
    assert.deepEqual(calculateMessage("calculate (10 - 4) / 2"), { value: 3 });
});

test("calculates percentage questions", () => {
    assert.deepEqual(calculateMessage("what is 10% of 500?"), { value: 50 });
    assert.deepEqual(calculateMessage("10 + 10 kitna hota hai"), { value: 20 });
    assert.deepEqual(calculateMessage("add 2 and 3"), { value: 5 });
    assert.deepEqual(calculateMessage("subtract 2 from 10"), { value: 8 });
});

test("reports division by zero without evaluating arbitrary text", () => {
    assert.deepEqual(calculateMessage("10 divided by 0"), {
        error: "division-by-zero"
    });
    assert.equal(calculateMessage("add 2 packets of chips"), null);
});
