
import dotenv from "dotenv";
dotenv.config();
import express from "express";
import cors from "cors";
import ProductRoutes from "./routes/productRoutes.js";
import SaleRoutes from "./routes/saleRoutes.js";
import aiRoutes from "./routes/aiRoutes.js";
import connectDB from "./config/db.js";

const app = express();

app.use(cors());
app.use(express.json());

connectDB();

app.use("/api/products", ProductRoutes);
app.use("/api/sales", SaleRoutes);
app.use("/api/ai", aiRoutes);

// Test route
app.get("/", (req, res) => {
    res.send("AI Shop Manager Backend Running");
});

// AI Chat API
app.post("/api/ai/chat", async (req, res) => {
    try {
        const { message } = req.body;

        if (!message) {
            return res.status(400).json({
                success: false,
                message: "Message is required"
            });
        }

        // Connect with Ollama
        const response = await fetch(
            "http://localhost:11434/api/chat",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    model: "qwen2.5:1.5b",
                    messages: [
                        {
                            role: "user",
                            content: message
                        }
                    ],
                    stream: false
                })
            }
        );

        if (!response.ok) {
            throw new Error("Ollama API failed");
        }

        const data = await response.json();

        res.json({
            success: true,
            reply: data.message.content
        });

    } catch (error) {
        console.error("AI Error:", error.message);

        res.status(500).json({
            success: false,
            message: "AI service unavailable"
        });
    }
});

const PORT = 5000;

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
