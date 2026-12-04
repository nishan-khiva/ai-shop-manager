
import {
    createShopProduct,
    addStock,
    recordSale,
    checkStock,
    checkAllStock,
    listProducts,
    checkSales,
    listCategories
} from "../tools/shopTools.js";

export const executeIntent = async (data) => {

    const {
        intent,
        product,
        quantity,
        paymentMethod
    } = data;

    switch (intent) {

        case "CREATE_PRODUCT":
            return await createShopProduct(
                product,
                data.price,
                quantity ?? 0,
                data.unit || "piece",
                data.category
            );

        case "LIST_PRODUCTS":
            return await listProducts();

        case "ADD_STOCK":
            return await addStock(product, quantity);

        case "SALE":
            return await recordSale(
                product,
                quantity,
                paymentMethod
            );

        case "CHECK_STOCK": {
            return product ? await checkStock(product) : await checkAllStock();
        }

        case "CHECK_SALES":
            return await checkSales(
                product,
                data.period || "today",
                data.startDate,
                data.endDate
            );

        case "LIST_CATEGORIES":
            return await listCategories();

        case "GENERAL":
            return {
                success: true,
                action: "GENERAL",
                message: data.reply
            };

        default:
            throw new Error("Unsupported intent");
    }
};
