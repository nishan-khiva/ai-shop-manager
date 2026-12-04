import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import Product from "../models/product.js";
import { chatWithAI } from "../controllers/aiController.js";

const originalFindOne = Product.findOne;
const originalFind = Product.find;
const originalCreate = Product.create;
const originalFetch = globalThis.fetch;

afterEach(() => {
    Product.findOne = originalFindOne;
    Product.find = originalFind;
    Product.create = originalCreate;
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
    assert.match(response.body.result.message, /Milk \(Dairy\), ₹30, stock 10 packet/);
    assert.equal(response.body.pendingAction, undefined);
});
