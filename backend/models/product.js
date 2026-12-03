
import mongoose from "mongoose";

const productSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, "Product name is required"],
            trim: true,
            minlength: 2,
            maxlength: 100
        },

        category: {
            type: String,
            trim: true,
            default: "General"
        },

        price: {
            type: Number,
            required: [true, "Product price is required"],
            min: 0
        },

        stock: {
            type: Number,
            required: true,
            default: 0,
            min: 0
        },

        unit: {
            type: String,
            enum: ["piece", "kg", "gram", "litre", "ml", "packet", "box"],
            default: "piece"
        },

        lowStockThreshold: {
            type: Number,
            default: 5,
            min: 0
        },

        description: {
            type: String,
            trim: true,
            default: ""
        },

        isActive: {
            type: Boolean,
            default: true
        }
    },
    {
        timestamps: true
    }
);

// Search product by name
productSchema.index({ name: 1 });

const Product = mongoose.model("Product", productSchema);

export default Product;
