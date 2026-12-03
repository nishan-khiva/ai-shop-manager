
import express from "express";

import {
    createSale,
    getAllSales,
    getSaleById,
    getTodaySales,
    getSalesTrend,
    getSalesReport
} from "../controllers/saleController.js";

const router = express.Router();

router.post("/", createSale);

router.get("/", getAllSales);

router.get("/today", getTodaySales);

router.get("/trend", getSalesTrend);

router.get("/report", getSalesReport);

router.get("/:id", getSaleById);

export default router;
