
import Product from "../models/product.js";
import Sale from "../models/sale.js";

// Helper: Find product by name
const findProduct = async (productName) => {
    const escapedName = productName.replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
    );

    return await Product.findOne({
        name: {
            $regex: `^${escapedName}$`,
            $options: "i"
        },
        isActive: true
    });
};

export const createShopProduct = async (
    productName,
    price,
    stock = 0,
    unit = "piece",
    category
) => {
    if (!productName || typeof productName !== "string" || !productName.trim()) {
        throw new Error("Invalid product name");
    }

    if (typeof price !== "number" || !Number.isFinite(price) || price < 0) {
        throw new Error("Invalid product price");
    }

    if (!Number.isSafeInteger(stock) || stock < 0) {
        throw new Error("Invalid product stock");
    }

    const allowedUnits = ["piece", "kg", "gram", "litre", "ml", "packet", "box"];

    if (!allowedUnits.includes(unit)) {
        throw new Error("Invalid product unit");
    }

    if (typeof category !== "string" || !category.trim()) {
        throw new Error("Invalid product category");
    }

    const existingProduct = await findProduct(productName.trim());

    if (existingProduct) {
        throw new Error("Product already exists");
    }

    const product = await Product.create({
        name: productName.trim(),
        price,
        stock,
        unit,
        category: category.trim()
    });

    return {
        success: true,
        action: "PRODUCT_CREATED",
        product: product.name,
        price: product.price,
        stock: product.stock,
        unit: product.unit,
        category: product.category,
        message: `${product.name} product successfully create ho gaya. Category ${product.category}, starting stock ${product.stock} ${product.unit}, price ₹${product.price}.`
    };
};

// 1. ADD STOCK
export const addStock = async (productName, quantity) => {
    try {
        if (!productName || !Number.isInteger(quantity) || quantity <= 0) {
            throw new Error("Invalid product name or quantity");
        }

        const product = await findProduct(productName);

        if (!product) {
            throw new Error("Product not found");
        }

        const updatedProduct = await Product.findByIdAndUpdate(
            product._id,
            {
                $inc: { stock: quantity }
            },
            { new: true, runValidators: true }
        );

        return {
            success: true,
            action: "STOCK_ADDED",
            product: updatedProduct.name,
            addedQuantity: quantity,
            availableStock: updatedProduct.stock,
            message: `${quantity} ${product.unit} ${product.name} stock mein add ho gaya.`
        };

    } catch (error) {
        throw error;
    }
};


// 2. RECORD SALE
export const recordSale = async (
    productName,
    quantity,
    paymentMethod = "cash"
) => {
    let updatedProduct;

    try {
        if (!productName || !Number.isInteger(quantity) || quantity <= 0) {
            throw new Error("Invalid product name or quantity");
        }

        const product = await findProduct(productName);

        if (!product) {
            throw new Error("Product not found");
        }

        // Validate stock and decrease atomically
        updatedProduct = await Product.findOneAndUpdate(
            {
                _id: product._id,
                stock: { $gte: quantity },
                isActive: true
            },
            {
                $inc: { stock: -quantity }
            },
            { new: true }
        );

        if (!updatedProduct) {
            throw new Error("Insufficient stock");
        }

        const unitPrice = product.price;
        const totalAmount = unitPrice * quantity;

        // Save sale in database
        const sale = await Sale.create({
            product: product._id,
            productName: product.name,
            quantity,
            unitPrice,
            totalAmount,
            paymentMethod
        });

        return {
            success: true,
            action: "SALE_RECORDED",
            product: product.name,
            quantity,
            unitPrice,
            totalAmount,
            remainingStock: updatedProduct.stock,
            message: `${quantity} ${product.name} sold successfully. Total amount ₹${totalAmount}.`
        };

    } catch (error) {

        // Restore stock if sale creation fails
        if (updatedProduct) {
            await Product.findByIdAndUpdate(
                updatedProduct._id,
                { $inc: { stock: quantity } }
            );
        }

        throw error;
    }
};


// 3. CHECK STOCK
export const checkStock = async (productName) => {
    try {
        if (!productName) {
            throw new Error("Product name is required");
        }

        const product = await findProduct(productName);

        if (!product) {
            throw new Error("Product not found");
        }

        return {
            success: true,
            action: "STOCK_CHECKED",
            product: product.name,
            stock: product.stock,
            unit: product.unit,
            lowStock: product.stock <= product.lowStockThreshold,
            message: `${product.name} ka available stock ${product.stock} ${product.unit} hai.`
        };

    } catch (error) {
        throw error;
    }
};

export const checkAllStock = async () => {
    const products = await Product.find({ isActive: true });

    if (!products.length) {
        return {
            success: true,
            action: "STOCK_LISTED",
            totalProducts: 0,
            products: [],
            message: "Aapki shop mein abhi koi product nahi hai."
        };
    }

    const stockSummary = products
        .map((product) => `${product.name}: ${product.stock} ${product.unit}`)
        .join(", ");

    return {
        success: true,
        action: "STOCK_LISTED",
        totalProducts: products.length,
        products: products.map((product) => ({
            name: product.name,
            stock: product.stock,
            unit: product.unit
        })),
        message: `Aapki shop mein ${products.length} products hain. Stock: ${stockSummary}.`
    };
};

export const listProducts = async () => {
    const products = await Product.find({ isActive: true });

    if (!products.length) {
        return {
            success: true,
            action: "PRODUCTS_LISTED",
            totalProducts: 0,
            products: [],
            message: "Abhi koi product add nahi hai."
        };
    }

    const productSummary = products
        .map((product) =>
            `${product.name} (${product.category}), ₹${product.price}, stock ${product.stock} ${product.unit}`
        )
        .join("; ");

    return {
        success: true,
        action: "PRODUCTS_LISTED",
        totalProducts: products.length,
        products: products.map((product) => ({
            name: product.name,
            category: product.category,
            price: product.price,
            stock: product.stock,
            unit: product.unit
        })),
        message: `Aapke ${products.length} products: ${productSummary}.`
    };
};

export const listCategories = async () => {
    const categories = await Product.distinct("category", { isActive: true });
    const categoriesByKey = new Map();
    categories.forEach((category) => {
        const name = typeof category === "string" && category.trim()
            ? category.trim()
            : "General";
        const key = name.toLocaleLowerCase();
        if (!categoriesByKey.has(key)) {
            categoriesByKey.set(key, name);
        }
    });
    const uniqueCategories = Array.from(categoriesByKey.values())
        .sort((left, right) => left.localeCompare(right));

    return {
        success: true,
        action: "CATEGORIES_LISTED",
        totalCategories: uniqueCategories.length,
        categories: uniqueCategories,
        message: uniqueCategories.length
            ? `Aapki shop mein ${uniqueCategories.length} categories hain: ${uniqueCategories.join(", ")}.`
            : "Abhi koi product category nahi hai."
    };
};

const startOfDay = (date) => {
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);
    return start;
};

const endOfDay = (date) => {
    const end = new Date(date);
    end.setHours(23, 59, 59, 999);
    return end;
};

const parseLocalDate = (value) => {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return null;
    }

    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(year, month - 1, day);

    return date.getFullYear() === year &&
        date.getMonth() === month - 1 &&
        date.getDate() === day
        ? date
        : null;
};

export const resolveSalesDateRange = (
    period = "today",
    startDate,
    endDate,
    now = new Date()
) => {
    if (period === "custom") {
        const start = parseLocalDate(startDate);
        const end = parseLocalDate(endDate);

        if (!start || !end || start > end) {
            throw new Error("Invalid date range");
        }

        return { start: startOfDay(start), end: endOfDay(end) };
    }

    const end = endOfDay(now);
    const start = startOfDay(now);

    if (period === "today") {
        return { start, end };
    }

    if (period === "week") {
        start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    } else if (period === "month") {
        start.setDate(1);
    } else if (period === "year") {
        start.setMonth(0, 1);
    } else {
        throw new Error("Invalid sales period");
    }

    return { start, end };
};

// 4. CHECK SALES
export const checkSales = async (
    productName = null,
    period = "today",
    startDate,
    endDate
) => {
    try {
        const { start, end } = resolveSalesDateRange(period, startDate, endDate);
        const match = {
            soldAt: {
                $gte: start,
                $lte: end
            }
        };

        if (productName) {
            const escapedName = productName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            match.productName = { $regex: `^${escapedName}$`, $options: "i" };
        }

        const sales = await Sale.aggregate([
            { $match: match },
            { $sort: { soldAt: -1 } },
            {
                $group: {
                    _id: null,
                    totalRevenue: { $sum: "$totalAmount" },
                    totalOrders: { $sum: 1 },
                    totalItems: { $sum: "$quantity" },
                    sales: {
                        $push: {
                            productName: "$productName",
                            quantity: "$quantity",
                            unitPrice: "$unitPrice",
                            totalAmount: "$totalAmount",
                            paymentMethod: "$paymentMethod",
                            soldAt: "$soldAt"
                        }
                    }
                }
            },
            {
                $project: {
                    totalRevenue: 1,
                    totalOrders: 1,
                    totalItems: 1,
                    sales: { $slice: ["$sales", 50] }
                }
            }
        ]);

        const result = sales[0] || {
            totalRevenue: 0,
            totalOrders: 0,
            totalItems: 0,
            sales: []
        };

        return {
            success: true,
            action: "SALES_CHECKED",
            period,
            product: productName,
            ...result,
            truncated: result.totalOrders > result.sales.length,
            message: `Sales total ₹${result.totalRevenue} hai.`
        };

    } catch (error) {
        throw error;
    }
};
