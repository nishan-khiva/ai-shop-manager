
import mongoose from "mongoose";
import Product from "../models/product.js";
import Sale from "../models/sale.js";
import { resolveSalesDateRange } from "../tools/shopTools.js";

// 1. Create Sale
export const createSale = async (req, res) => {
    const session = await mongoose.startSession();

    try {
        const {
            productId,
            quantity,
            paymentMethod
        } = req.body;

        // Validation
        if (!productId || !mongoose.isValidObjectId(productId)) {
            return res.status(400).json({
                success: false,
                message: "Valid product ID is required"
            });
        }

        if (!Number.isInteger(quantity) || quantity <= 0) {
            return res.status(400).json({
                success: false,
                message: "Valid quantity is required"
            });
        }

        if (
            paymentMethod &&
            !["cash", "upi", "card", "other"].includes(paymentMethod)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment method"
            });
        }

        let sale;

        await session.withTransaction(async () => {

            // Find product and check stock
            const product = await Product.findOne({
                _id: productId,
                isActive: true,
                stock: { $gte: quantity }
            }).session(session);

            if (!product) {
                const existingProduct = await Product.findById(productId)
                    .session(session);

                if (!existingProduct || !existingProduct.isActive) {
                    throw new Error("Product not found");
                }

                throw new Error("Insufficient stock");
            }

            // Calculate total amount
            const unitPrice = product.price;
            const totalAmount = unitPrice * quantity;

            // Reduce product stock
            product.stock -= quantity;

            await product.save({ session });

            // Create sale record
            const [createdSale] = await Sale.create(
                [{
                    product: product._id,
                    productName: product.name,
                    quantity,
                    unitPrice,
                    totalAmount,
                    paymentMethod: paymentMethod || "cash"
                }],
                { session }
            );

            sale = createdSale;
        });

        return res.status(201).json({
            success: true,
            message: "Sale created successfully",
            data: sale
        });

    } catch (error) {

        const statusCode =
            error.message === "Product not found" ? 404 :
            error.message === "Insufficient stock" ? 400 : 500;

        return res.status(statusCode).json({
            success: false,
            message: error.message
        });

    } finally {
        await session.endSession();
    }
};


// 2. Get All Sales
export const getAllSales = async (req, res) => {
    try {
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));
        const { startDate, endDate } = req.query;
        const match = {};

        const skip = (page - 1) * limit;

        if (startDate || endDate) {
            if (!startDate || !endDate) {
                return res.status(400).json({
                    success: false,
                    message: "Both startDate and endDate are required"
                });
            }

            const range = resolveSalesDateRange("custom", startDate, endDate);
            match.soldAt = { $gte: range.start, $lte: range.end };
        }

        const [sales, total] = await Promise.all([
            Sale.find(match)
                .populate("product", "name price unit")
                .sort({ soldAt: -1 })
                .skip(skip)
                .limit(limit),

            Sale.countDocuments(match)
        ]);

        return res.status(200).json({
            success: true,
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
            data: sales
        });

    } catch (error) {
        return res.status(error.message === "Invalid date range" ? 400 : 500).json({
            success: false,
            message: error.message
        });
    }
};


// 3. Get Single Sale
export const getSaleById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid sale ID"
            });
        }

        const sale = await Sale.findById(id)
            .populate("product", "name price unit");

        if (!sale) {
            return res.status(404).json({
                success: false,
                message: "Sale not found"
            });
        }

        return res.status(200).json({
            success: true,
            data: sale
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};


// 4. Get Today's Sales
export const getTodaySales = async (req, res) => {
    try {
        const now = new Date();

        const start = new Date(now);
        start.setHours(0, 0, 0, 0);

        const end = new Date(now);
        end.setHours(23, 59, 59, 999);

        const result = await Sale.aggregate([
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
                    totalSales: { $sum: "$totalAmount" },
                    totalOrders: { $sum: 1 },
                    totalItems: { $sum: "$quantity" }
                }
            }
        ]);

        const summary = result[0] || {
            totalSales: 0,
            totalOrders: 0,
            totalItems: 0
        };

        return res.status(200).json({
            success: true,
            message: "Today's sales fetched successfully",
            data: summary
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// 5. Get Sales Trend
export const getSalesTrend = async (req, res) => {
    try {
        const requestedDays = Number.parseInt(req.query.days, 10);
        const days = Number.isInteger(requestedDays)
            ? Math.min(31, Math.max(1, requestedDays))
            : 7;
        const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
        const start = new Date();
        start.setHours(0, 0, 0, 0);
        start.setDate(start.getDate() - days + 1);

        const totals = await Sale.aggregate([
            {
                $match: {
                    soldAt: {
                        $gte: start
                    }
                }
            },
            {
                $group: {
                    _id: {
                        $dateToString: {
                            format: "%Y-%m-%d",
                            date: "$soldAt",
                            timezone: timeZone
                        }
                    },
                    revenue: { $sum: "$totalAmount" },
                    orders: { $sum: 1 }
                }
            },
            { $sort: { _id: 1 } }
        ]);

        const totalsByDate = new Map(
            totals.map((item) => [item._id, item])
        );
        const data = Array.from({ length: days }, (_, index) => {
            const date = new Date(start);
            date.setDate(start.getDate() + index);
            const key = [
                date.getFullYear(),
                String(date.getMonth() + 1).padStart(2, "0"),
                String(date.getDate()).padStart(2, "0")
            ].join("-");
            const total = totalsByDate.get(key);

            return {
                date: key,
                revenue: total?.revenue || 0,
                orders: total?.orders || 0
            };
        });

        return res.status(200).json({
            success: true,
            days,
            data
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};


// 6. Get Sales Report
export const getSalesReport = async (req, res) => {
    try {
        const { startDate, endDate } = req.query;

        const match = {};

        if (startDate || endDate) {
            match.soldAt = {};

            if (startDate) {
                const start = parseReportDate(startDate);

                if (isNaN(start.getTime())) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid start date"
                    });
                }

                start.setHours(0, 0, 0, 0);
                match.soldAt.$gte = start;
            }

            if (endDate) {
                const end = parseReportDate(endDate);

                if (isNaN(end.getTime())) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid end date"
                    });
                }

                end.setHours(23, 59, 59, 999);
                match.soldAt.$lte = end;
            }
        }

        if (
            startDate &&
            endDate &&
            parseReportDate(startDate) > parseReportDate(endDate)
        ) {
            return res.status(400).json({
                success: false,
                message: "Start date cannot be after end date"
            });
        }

        const report = await Sale.aggregate([
            { $match: match },
            {
                $group: {
                    _id: null,
                    totalRevenue: { $sum: "$totalAmount" },
                    totalOrders: { $sum: 1 },
                    totalQuantity: { $sum: "$quantity" }
                }
            }
        ]);

        return res.status(200).json({
            success: true,
            data: report[0] || {
                totalRevenue: 0,
                totalOrders: 0,
                totalQuantity: 0
            }
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

const parseReportDate = (value) => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        const [year, month, day] = value.split("-").map(Number);
        const date = new Date(year, month - 1, day);
        if (
            date.getFullYear() !== year ||
            date.getMonth() !== month - 1 ||
            date.getDate() !== day
        ) {
            return new Date(Number.NaN);
        }
        return date;
    }

    return new Date(value);
};
