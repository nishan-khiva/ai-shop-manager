import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import Product from "../models/product.js";
import Sale from "../models/sale.js";
import { checkSales, listCategories, resolveSalesDateRange } from "../tools/shopTools.js";

const originalDistinct = Product.distinct;
const originalAggregate = Sale.aggregate;

afterEach(() => {
    Product.distinct = originalDistinct;
    Sale.aggregate = originalAggregate;
});

test("resolves this week to Monday through the end of today", () => {
    const now = new Date(2026, 11, 4, 12, 30);
    const range = resolveSalesDateRange("week", null, null, now);

    assert.equal(range.start.getFullYear(), 2026);
    assert.equal(range.start.getMonth(), 10);
    assert.equal(range.start.getDate(), 30);
    assert.equal(range.start.getHours(), 0);
    assert.equal(range.end.getDate(), 4);
    assert.equal(range.end.getHours(), 23);
});

test("resolves current month and year from their calendar boundaries", () => {
    const now = new Date(2026, 11, 4, 12, 30);
    const month = resolveSalesDateRange("month", null, null, now);
    const year = resolveSalesDateRange("year", null, null, now);

    assert.equal(month.start.getMonth(), 11);
    assert.equal(month.start.getDate(), 1);
    assert.equal(year.start.getMonth(), 0);
    assert.equal(year.start.getDate(), 1);
});

test("validates and includes both days in a custom range", () => {
    const range = resolveSalesDateRange("custom", "2026-12-01", "2026-12-03");

    assert.equal(range.start.getDate(), 1);
    assert.equal(range.start.getHours(), 0);
    assert.equal(range.end.getDate(), 3);
    assert.equal(range.end.getHours(), 23);
    assert.throws(
        () => resolveSalesDateRange("custom", "2026-12-04", "2026-12-03"),
        /Invalid date range/
    );
});

test("returns distinct active product categories", async () => {
    Product.distinct = async () => ["Snacks", "snacks", "Drinks", null, " "];

    const result = await listCategories();

    assert.equal(result.totalCategories, 3);
    assert.deepEqual(result.categories, ["Drinks", "General", "Snacks"]);
});

test("filters sales by date and exact product name", async () => {
    let pipeline;
    Sale.aggregate = async (value) => {
        pipeline = value;
        return [];
    };

    const result = await checkSales("Butter Bite", "today", undefined, undefined);
    const match = pipeline.find((stage) => stage.$match).$match;

    assert.equal(match.productName.$regex, "^Butter Bite$");
    assert.equal(match.productName.$options, "i");
    assert.ok(match.soldAt.$gte instanceof Date);
    assert.ok(match.soldAt.$lte instanceof Date);
    assert.equal(result.totalRevenue, 0);
    assert.deepEqual(result.sales, []);
});
