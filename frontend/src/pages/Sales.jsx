import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BadgeIndianRupee,
  CheckCircle2,
  LoaderCircle,
  Package,
  ShoppingCart,
} from "lucide-react";
import api from "../services/api";

const pageSize = 10;

const formatCurrency = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—";

const toDateInputValue = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const getDateRange = (period, startDate, endDate) => {
  if (period === "custom") return { startDate, endDate };

  const today = new Date();
  const start = new Date(today);
  if (period === "week") {
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  } else if (period === "month") {
    start.setDate(1);
  } else if (period === "year") {
    start.setMonth(0, 1);
  }

  return {
    startDate: toDateInputValue(start),
    endDate: toDateInputValue(today),
  };
};

const Sales = () => {
  const [products, setProducts] = useState([]);
  const [sales, setSales] = useState([]);
  const [summary, setSummary] = useState({
    totalSales: 0,
    totalOrders: 0,
    totalItems: 0,
  });
  const [selectedProductId, setSelectedProductId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [period, setPeriod] = useState("today");
  const [customStartDate, setCustomStartDate] = useState(() => toDateInputValue(new Date()));
  const [customEndDate, setCustomEndDate] = useState(() => toDateInputValue(new Date()));
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadData = useCallback(async (targetPage = page) => {
    const dateRange = getDateRange(period, customStartDate, customEndDate);

    if (!dateRange.startDate || !dateRange.endDate) {
      setError("Select both dates for a custom sales report.");
      setLoading(false);
      return;
    }

    try {
      const params = { ...dateRange };
      const [productsResponse, reportResponse, salesResponse] = await Promise.all([
        api.get("/api/products"),
        api.get("/api/sales/report", { params }),
        api.get("/api/sales", {
          params: { page: targetPage, limit: pageSize, ...dateRange },
        }),
      ]);

      setProducts(productsResponse.data.data || []);
      setError("");
      setSummary(
        reportResponse.data.data
          ? {
              totalSales: reportResponse.data.data.totalRevenue || 0,
              totalOrders: reportResponse.data.data.totalOrders || 0,
              totalItems: reportResponse.data.data.totalQuantity || 0,
            }
          : {
              totalSales: 0,
              totalOrders: 0,
              totalItems: 0,
            },
      );
      setSales(salesResponse.data.data || []);
      setTotalPages(Math.max(1, salesResponse.data.totalPages || 1));
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Sales data load nahi ho paya.",
      );
    } finally {
      setLoading(false);
    }
  }, [customEndDate, customStartDate, page, period]);

  useEffect(() => {
    Promise.resolve().then(loadData);
  }, [loadData]);

  const selectedProduct = useMemo(
    () => products.find((product) => product._id === selectedProductId),
    [products, selectedProductId],
  );
  const availableProducts = useMemo(
    () => products.filter((product) => product.stock > 0),
    [products],
  );
  const saleQuantity = Number(quantity);
  const estimatedTotal =
    selectedProduct && Number.isSafeInteger(saleQuantity) && saleQuantity > 0
      ? selectedProduct.price * saleQuantity
      : 0;
  const periodLabel = {
    today: "Today",
    week: "This Week",
    month: "This Month",
    year: "This Year",
    custom: "Custom Range",
  }[period];

  const updatePeriod = (value) => {
    setLoading(true);
    setPage(1);
    setPeriod(value);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!selectedProduct || !Number.isSafeInteger(saleQuantity) || saleQuantity <= 0) {
      setError("Product aur valid quantity select karein.");
      return;
    }

    if (saleQuantity > selectedProduct.stock) {
      setError(`Sirf ${selectedProduct.stock} ${selectedProduct.unit} stock available hai.`);
      return;
    }

    setSubmitting(true);

    try {
      const response = await api.post("/api/sales", {
        productId: selectedProductId,
        quantity: saleQuantity,
        paymentMethod,
      });

      setSuccess(response.data.message || "Sale successfully record ho gayi.");
      setSelectedProductId("");
      setQuantity("1");

      if (page === 1) {
        setLoading(true);
        await loadData(1);
      } else {
        setLoading(true);
        setPage(1);
      }
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Sale record nahi ho payi.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const changePage = (nextPage) => {
    if (nextPage >= 1 && nextPage <= totalPages && nextPage !== page) {
      setLoading(true);
      setPage(nextPage);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-800">Sales</h1>
        <p className="mt-1 text-sm text-gray-500">
          Sale record karein aur transactions dekhein.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="flex items-start gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          {
            label: `${periodLabel} Revenue`,
            value: formatCurrency(summary.totalSales),
            icon: BadgeIndianRupee,
            color: "bg-purple-50 text-purple-600",
          },
          {
            label: `${periodLabel} Orders`,
            value: summary.totalOrders || 0,
            icon: ShoppingCart,
            color: "bg-blue-50 text-blue-600",
          },
          {
            label: `${periodLabel} Items Sold`,
            value: summary.totalItems || 0,
            icon: Package,
            color: "bg-green-50 text-green-600",
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="flex items-center gap-4 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm"
            >
              <div className={`rounded-xl p-3 ${item.color}`}>
                <Icon size={22} />
              </div>
              <div>
                <p className="text-sm text-gray-500">{item.label}</p>
                <p className="mt-1 text-xl font-bold text-gray-800">{item.value}</p>
              </div>
            </div>
          );
        })}
      </div>

      <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-5 flex items-center gap-3">
          <div className="rounded-xl bg-blue-50 p-2.5 text-blue-600">
            <ShoppingCart size={21} />
          </div>
          <div>
            <h2 className="font-bold text-gray-800">Record a Sale</h2>
            <p className="text-xs text-gray-500">
              Stock automatically updates when the sale is saved.
            </p>
          </div>
        </div>

        {products.length === 0 && !loading ? (
          <div className="rounded-xl bg-gray-50 p-4 text-sm text-gray-600">
            Sale record karne se pehle product add karein.{" "}
            <Link to="/products" className="font-semibold text-blue-600 hover:underline">
              Products page kholein
            </Link>
            .
          </div>
        ) : availableProducts.length === 0 && !loading ? (
          <div className="rounded-xl bg-orange-50 p-4 text-sm text-orange-800">
            Sale ke liye available stock nahi hai.{" "}
            <Link to="/products" className="font-semibold text-blue-600 hover:underline">
              Product stock check karein
            </Link>
            .
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="grid items-end gap-4 md:grid-cols-2 xl:grid-cols-[minmax(0,2fr)_1fr_1fr_1fr_auto]"
          >
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-gray-700">
                Product
              </span>
              <select
                value={selectedProductId}
                onChange={(event) => setSelectedProductId(event.target.value)}
                required
                disabled={loading}
                className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 disabled:bg-gray-50"
              >
                <option value="">Select a product</option>
                {products.map((product) => (
                  <option
                    key={product._id}
                    value={product._id}
                    disabled={product.stock <= 0}
                  >
                    {product.name} — {product.stock} {product.unit} available
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-gray-700">
                Quantity
              </span>
              <input
                type="number"
                min="1"
                max={selectedProduct?.stock}
                step="1"
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                required
                className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-gray-700">
                Payment
              </span>
              <select
                value={paymentMethod}
                onChange={(event) => setPaymentMethod(event.target.value)}
                className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
              >
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="card">Card</option>
                <option value="other">Other</option>
              </select>
            </label>

            <div className="min-h-[42px] text-sm">
              <p className="text-gray-500">Total</p>
              <p className="font-bold text-gray-800">{formatCurrency(estimatedTotal)}</p>
            </div>

            <button
              type="submit"
              disabled={submitting || loading || !selectedProduct}
              className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting && <LoaderCircle size={17} className="animate-spin" />}
              {submitting ? "Saving..." : "Record Sale"}
            </button>
          </form>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-5">
          <div>
            <h2 className="font-bold text-gray-800">Sales History</h2>
            <p className="text-xs text-gray-500">
              {periodLabel} · Latest transactions first
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={period}
              onChange={(event) => updatePeriod(event.target.value)}
              aria-label="Filter sales by period"
              className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 outline-none focus:border-blue-400"
            >
              <option value="today">Today</option>
              <option value="week">This week</option>
              <option value="month">This month</option>
              <option value="year">This year</option>
              <option value="custom">Custom range</option>
            </select>
            {period === "custom" && (
              <>
                <input
                  type="date"
                  aria-label="Sales start date"
                  value={customStartDate}
                  onChange={(event) => {
                    setLoading(true);
                    setPage(1);
                    setCustomStartDate(event.target.value);
                  }}
                  className="rounded-xl border border-gray-200 px-2 py-2 text-sm text-gray-700"
                />
                <input
                  type="date"
                  aria-label="Sales end date"
                  value={customEndDate}
                  onChange={(event) => {
                    setLoading(true);
                    setPage(1);
                    setCustomEndDate(event.target.value);
                  }}
                  className="rounded-xl border border-gray-200 px-2 py-2 text-sm text-gray-700"
                />
              </>
            )}
            <div className="text-sm text-gray-500">
              Page {page} of {totalPages}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-5 py-3.5 font-semibold">Date</th>
                <th className="px-5 py-3.5 font-semibold">Product</th>
                <th className="px-5 py-3.5 font-semibold">Quantity</th>
                <th className="px-5 py-3.5 font-semibold">Unit price</th>
                <th className="px-5 py-3.5 font-semibold">Total</th>
                <th className="px-5 py-3.5 font-semibold">Payment</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6" className="px-5 py-12 text-center text-gray-500">
                    <LoaderCircle size={20} className="mx-auto mb-2 animate-spin" />
                    Loading sales...
                  </td>
                </tr>
              ) : sales.length === 0 ? (
                <tr>
                  <td colSpan="6" className="px-5 py-12 text-center text-gray-500">
                    Abhi koi sale record nahi hui.
                  </td>
                </tr>
              ) : (
                sales.map((sale) => (
                  <tr key={sale._id} className="border-t border-gray-100">
                    <td className="whitespace-nowrap px-5 py-4 text-gray-600">
                      {formatDate(sale.soldAt)}
                    </td>
                    <td className="px-5 py-4 font-medium text-gray-800">
                      {sale.productName || sale.product?.name || "Product"}
                    </td>
                    <td className="px-5 py-4 text-gray-600">{sale.quantity}</td>
                    <td className="px-5 py-4 text-gray-600">
                      {formatCurrency(sale.unitPrice)}
                    </td>
                    <td className="px-5 py-4 font-semibold text-gray-800">
                      {formatCurrency(sale.totalAmount)}
                    </td>
                    <td className="px-5 py-4">
                      <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium capitalize text-gray-700">
                        {sale.paymentMethod || "cash"}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-gray-100 px-5 py-4">
          <button
            type="button"
            onClick={() => changePage(page - 1)}
            disabled={page <= 1 || loading}
            className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-600 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ArrowLeft size={16} />
            Previous
          </button>
          <button
            type="button"
            onClick={() => changePage(page + 1)}
            disabled={page >= totalPages || loading}
            className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-600 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next
            <ArrowRight size={16} />
          </button>
        </div>
      </section>
    </div>
  );
};

export default Sales;
