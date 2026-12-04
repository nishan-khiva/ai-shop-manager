import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import Product from "../models/product.js";
import Sale from "../models/sale.js";
import { chatWithAI } from "../controllers/aiController.js";

const originalFindOne = Product.findOne;
const originalFind = Product.find;
const originalCreate = Product.create;
const originalDistinct = Product.distinct;
const originalSaleAggregate = Sale.aggregate;
const originalFetch = globalThis.fetch;

afterEach(() => {
    Product.findOne = originalFindOne;
    Product.find = originalFind;
    Product.create = originalCreate;
    Product.distinct = originalDistinct;
    Sale.aggregate = originalSaleAggregate;
    globalThis.fetch = originalFetch;
});

const createResponse = () => ({
    statusCode: 200,
    body: null,
    status(code) {
        this.statusCode = code;
        return this;
    },
    json(body) {
        this.body = body;
        return this;
    }
});

const mockAI = (intentData) => {
    let prompt;
    globalThis.fetch = async (_url, options) => {
        prompt = JSON.parse(options.body).prompt;
        return {
            ok: true,
            json: async () => ({ response: JSON.stringify(intentData) })
        };
    };

    return () => prompt;
};

test("asks only for a missing price and defaults the category", async () => {
    let productLookupCount = 0;
    let createdProduct;
    Product.findOne = async () => {
        productLookupCount += 1;
        return null;
    };
    Product.create = async (data) => {
        createdProduct = data;
        return data;
    };

    mockAI({
        intent: "CREATE_PRODUCT",
        product: "Zoya Mix",
        quantity: 10,
        unit: "packet",
        price: null,
        category: null,
        needsClarification: true
    });
    const firstResponse = createResponse();

    await chatWithAI({
        body: { message: "10 packet Zoya Mix product mein add kar do" }
    }, firstResponse);

    assert.equal(firstResponse.statusCode, 200);
    assert.equal(firstResponse.body.executed, false);
    assert.equal(firstResponse.body.intent, "CREATE_PRODUCT");
    assert.match(firstResponse.body.reply, /selling price/i);
    assert.doesNotMatch(firstResponse.body.reply, /category/i);
    assert.equal(productLookupCount, 0);

    const priceResponse = createResponse();
    await chatWithAI({
        body: {
            message: "20 Rupees",
            pendingAction: firstResponse.body.pendingAction
        }
    }, priceResponse);

    assert.equal(priceResponse.statusCode, 200);
    assert.equal(priceResponse.body.executed, true);
    assert.equal(priceResponse.body.intent, "CREATE_PRODUCT");
    assert.deepEqual(createdProduct, {
        name: "Zoya Mix",
        price: 20,
        stock: 10,
        unit: "packet",
        category: "General"
    });
});

test("creates a product from a Hindi-English request without asking for category", async () => {
    let createdProduct;
    Product.findOne = async () => null;
    Product.create = async (data) => {
        createdProduct = data;
        return data;
    };
    mockAI({
        intent: "CREATE_PRODUCT",
        product: "Chips",
        quantity: 2,
        unit: "packet",
        price: 20,
        category: null,
        needsClarification: false
    });

    const response = createResponse();
    await chatWithAI({
        body: { message: "please add 2 packet product name (chips) price 20" }
    }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.executed, true);
    assert.deepEqual(createdProduct, {
        name: "Chips",
        price: 20,
        stock: 2,
        unit: "packet",
        category: "General"
    });
});

test("does not create a duplicate product", async () => {
    let createCalled = false;
    Product.findOne = async () => ({ name: "Maggi" });
    Product.create = async () => {
        createCalled = true;
    };
    mockAI({
        intent: "CREATE_PRODUCT",
        product: "Maggi",
        quantity: 0,
        unit: "packet",
        price: 20,
        category: "Food",
        needsClarification: false
    });

    const response = createResponse();
    await chatWithAI({
        body: { message: "Maggi product add karo, price 20 hai, category Food" }
    }, response);

    assert.equal(response.statusCode, 409);
    assert.equal(response.body.message, "Product already exists");
    assert.equal(createCalled, false);
});

test("asks for a product name instead of inventing one", async () => {
    let createCalled = false;
    Product.findOne = async () => null;
    Product.create = async () => {
        createCalled = true;
    };
    mockAI({
        intent: "CREATE_PRODUCT",
        product: null,
        quantity: 10,
        unit: "packet",
        price: 20,
        needsClarification: true
    });

    const response = createResponse();
    await chatWithAI({
        body: { message: "10 packet add kar do" }
    }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.executed, false);
    assert.equal(response.body.intent, "CREATE_PRODUCT");
    assert.match(response.body.reply, /Product ka naam/);
    assert.equal(createCalled, false);
});

test("turns an unknown stock addition into a price clarification and creation", async () => {
    let createdProduct;
    Product.findOne = async () => null;
    Product.create = async (data) => {
        createdProduct = data;
        return data;
    };
    mockAI({
        intent: "ADD_STOCK",
        product: "Meggiw",
        quantity: 10,
        unit: "packet",
        needsClarification: false
    });

    const firstResponse = createResponse();
    const request = "please add 10 packets Meggiw";
    await chatWithAI({ body: { message: request } }, firstResponse);

    assert.equal(firstResponse.statusCode, 200);
    assert.equal(firstResponse.body.executed, false);
    assert.equal(firstResponse.body.intent, "CREATE_PRODUCT");
    assert.match(firstResponse.body.reply, /selling price/i);
    assert.doesNotMatch(firstResponse.body.reply, /category/i);
    assert.match(firstResponse.body.reply, /10 packet/);

    const secondResponse = createResponse();
    await chatWithAI({
        body: {
            message: "25 rupees, category Grocery",
            pendingAction: firstResponse.body.pendingAction
        }
    }, secondResponse);

    assert.equal(secondResponse.body.executed, true);
    assert.equal(secondResponse.body.intent, "CREATE_PRODUCT");
    assert.deepEqual(createdProduct, {
        name: "Meggiw",
        price: 25,
        stock: 10,
        unit: "packet",
        category: "Grocery"
    });
});

test("lists products with category, price, and current stock", async () => {
    Product.find = async () => [
        {
            name: "Milk",
            category: "Dairy",
            price: 30,
            stock: 10,
            unit: "packet"
        }
    ];
    mockAI({
        intent: "LIST_PRODUCTS",
        needsClarification: false
    });

    const response = createResponse();
    await chatWithAI({
        body: {
            message: "mujhe product list dikhao",
            pendingAction: {
                type: "CREATE_PRODUCT",
                product: "Milk",
                quantity: 10,
                unit: "packet",
                price: 30,
                category: "Dairy"
            }
        }
    }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.intent, "LIST_PRODUCTS");
    assert.equal(response.body.language, "hi");
    assert.equal(response.body.result.message, "Aapki product list yeh hai. Total 1 products.");
    assert.deepEqual(response.body.result.products, [{
        name: "Milk",
        category: "Dairy",
        price: 30,
        stock: 10,
        unit: "packet"
    }]);
    assert.equal(response.body.pendingAction, undefined);
});

test("replies in English and returns structured products for an English list request", async () => {
    Product.find = async () => [
        {
            name: "Butter Bite",
            category: "Biscuits",
            price: 10,
            stock: 65,
            unit: "piece"
        }
    ];
    const getPrompt = mockAI({
        intent: "LIST_PRODUCTS",
        needsClarification: false
    });

    const response = createResponse();
    await chatWithAI({
        body: { message: "please show me my product list" }
    }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.language, "en");
    assert.equal(response.body.result.message, "Here are your 1 products.");
    assert.match(getPrompt(), /Current message language: English/);
    assert.deepEqual(response.body.result.products, [{
        name: "Butter Bite",
        category: "Biscuits",
        price: 10,
        stock: 65,
        unit: "piece"
    }]);
});

test("lists categories directly from active products", async () => {
    Product.distinct = async () => ["Snacks", "Dairy"];

    const response = createResponse();
    await chatWithAI({
        body: { message: "How many categories do we have?" }
    }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.intent, "LIST_CATEGORIES");
    assert.equal(response.body.result.totalCategories, 2);
    assert.deepEqual(response.body.result.categories, ["Dairy", "Snacks"]);
    assert.match(response.body.result.message, /You have 2 categories/);
});

test("lists stock for all products without calling the language model", async () => {
    let modelCalled = false;
    Product.find = async () => [
        { name: "Chips", stock: 8, unit: "packet" },
        { name: "Butter Bite", stock: 12, unit: "piece" }
    ];
    globalThis.fetch = async () => {
        modelCalled = true;
        throw new Error("Unexpected model request");
    };

    const response = createResponse();
    await chatWithAI({
        body: { message: "Show stock for all products" }
    }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.intent, "CHECK_STOCK");
    assert.equal(response.body.result.action, "STOCK_LISTED");
    assert.equal(response.body.result.totalProducts, 2);
    assert.deepEqual(response.body.result.products, [
        { name: "Chips", stock: 8, unit: "packet" },
        { name: "Butter Bite", stock: 12, unit: "piece" }
    ]);
    assert.equal(modelCalled, false);
});

test("answers basic arithmetic without calling the language model", async () => {
    let modelCalled = false;
    globalThis.fetch = async () => {
        modelCalled = true;
        throw new Error("Unexpected model request");
    };

    const response = createResponse();
    await chatWithAI({ body: { message: "what is 12 * 8?" } }, response);

    assert.equal(response.body.intent, "GENERAL");
    assert.equal(response.body.result.message, "The answer is 96.");
    assert.equal(modelCalled, false);
});

test("answers Hinglish arithmetic without treating it as a product command", async () => {
    let modelCalled = false;
    globalThis.fetch = async () => {
        modelCalled = true;
        throw new Error("Unexpected model request");
    };

    const response = createResponse();
    await chatWithAI({ body: { message: "10 + 10 kitna hota hai" } }, response);

    assert.equal(response.body.intent, "GENERAL");
    assert.equal(response.body.language, "hi");
    assert.equal(response.body.result.message, "Jawab hai 20.");
    assert.equal(modelCalled, false);
});

test("returns this week's sales for a specific product", async () => {
    let pipeline;
    Product.find = async () => [{ name: "Butter Bite" }];
    Sale.aggregate = async (value) => {
        pipeline = value;
        return [{
            totalRevenue: 50,
            totalOrders: 1,
            totalItems: 5,
            sales: [{
                productName: "Butter Bite",
                quantity: 5,
                totalAmount: 50,
                soldAt: new Date()
            }]
        }];
    };

    const response = createResponse();
    await chatWithAI({
        body: { message: "How much Butter Bite did I sell this week?" }
    }, response);

    const match = pipeline.find((stage) => stage.$match).$match;
    const monday = new Date();
    monday.setHours(0, 0, 0, 0);
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.result.period, "week");
    assert.equal(response.body.result.product, "Butter Bite");
    assert.equal(match.productName.$regex, "^Butter Bite$");
    assert.equal(match.soldAt.$gte.getTime(), monday.getTime());
    assert.match(response.body.result.message, /This week's sales for Butter Bite: ₹50/);
});

test("handles a monthly sales question without depending on model classification", async () => {
    let modelCalled = false;
    let pipeline;
    Product.find = async () => [{ name: "Butter Bite" }];
    Sale.aggregate = async (value) => {
        pipeline = value;
        return [{
            totalRevenue: 500,
            totalOrders: 2,
            totalItems: 10,
            sales: []
        }];
    };
    globalThis.fetch = async () => {
        modelCalled = true;
        throw new Error("Unexpected model request");
    };

    const response = createResponse();
    await chatWithAI({ body: { message: "this month product sale" } }, response);
    const match = pipeline.find((stage) => stage.$match).$match;

    assert.equal(response.body.intent, "CHECK_SALES");
    assert.equal(response.body.result.period, "month");
    assert.equal(match.productName, undefined);
    assert.match(response.body.result.message, /This month's sales: ₹500/);
    assert.equal(modelCalled, false);
});
