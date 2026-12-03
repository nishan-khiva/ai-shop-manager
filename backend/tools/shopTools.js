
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

// 4. CHECK SALES
export const checkSales = async () => {
    try {
        const start = new Date();
        start.setHours(0, 0, 0, 0);

        const end = new Date();
        end.setHours(23, 59, 59, 999);

        const sales = await Sale.aggregate([
            {
                $match: {
                    soldAt: {
                        $gte: start,
                        $lte: end
                    }
                }
            },
            {
                $group: {
                    _id: null,
                    totalRevenue: { $sum: "$totalAmount" },
                    totalOrders: { $sum: 1 },
                    totalItems: { $sum: "$quantity" }
                }
            }
        ]);

        const result = sales[0] || {
            totalRevenue: 0,
            totalOrders: 0,
            totalItems: 0
        };

        return {
            success: true,
            action: "SALES_CHECKED",
            ...result,
            message: `Aaj ki total sale ₹${result.totalRevenue} hai.`
        };

    } catch (error) {
        throw error;
    }
};
