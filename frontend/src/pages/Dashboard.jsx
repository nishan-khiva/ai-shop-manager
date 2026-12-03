import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  IndianRupee,
  LoaderCircle,
  Package,
  RefreshCw,
  ShoppingCart,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import api from "../services/api";

const currentMonth = new Intl.DateTimeFormat("en-IN", {
  month: "long",
  year: "numeric",
}).format(new Date());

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

const Dashboard = () => {
  const [productCount, setProductCount] = useState(0);
  const [today, setToday] = useState({
    totalSales: 0,
    totalOrders: 0,
    totalItems: 0,
  });
  const [recentSales, setRecentSales] = useState([]);
  const [lowStock, setLowStock] = useState([]);
  const [salesTrend, setSalesTrend] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    try {
      const [
        productsResponse,
        lowStockResponse,
        todayResponse,
        salesResponse,
        trendResponse,
      ] = await Promise.all([
        api.get("/api/products"),
        api.get("/api/products/low-stock"),
        api.get("/api/sales/today"),
        api.get("/api/sales", { params: { page: 1, limit: 5 } }),
        api.get("/api/sales/trend", { params: { days: 7 } }),
      ]);

      setProductCount(productsResponse.data.count ?? productsResponse.data.data?.length ?? 0);
      setError("");
      setLowStock(lowStockResponse.data.data || []);
      setToday(
        todayResponse.data.data || {
          totalSales: 0,
          totalOrders: 0,
          totalItems: 0,
        },
      );
      setRecentSales(salesResponse.data.data || []);
      setSalesTrend(trendResponse.data.data || []);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Dashboard data load nahi ho paya.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(loadDashboard);
  }, [loadDashboard]);

  const handleRefresh = () => {
    setLoading(true);
    setError("");
    loadDashboard();
  };

  const stats = [
    {
      title: "Total Products",
      value: productCount,
      icon: Package,
      color: "bg-blue-100 text-blue-600",
      detail: "Active catalog products",
    },
    {
      title: "Orders Today",
      value: today.totalOrders || 0,
      icon: ShoppingCart,
      color: "bg-green-100 text-green-600",
      detail: `${today.totalItems || 0} items sold`,
    },
    {
      title: "Revenue Today",
      value: formatCurrency(today.totalSales),
      icon: IndianRupee,
      color: "bg-purple-100 text-purple-600",
      detail: "Today's recorded sales",
    },
    {
      title: "Low Stock",
      value: lowStock.length,
      icon: AlertTriangle,
      color: "bg-orange-100 text-orange-600",
      detail: "Products at/below threshold",
    },
  ];

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Dashboard</h1>
          <p className="mt-1 text-sm text-gray-500">
            Aapki shop ka live overview.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm text-gray-600">
            {currentMonth}
          </span>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={loading}
            title="Refresh dashboard"
            className="rounded-xl border border-gray-200 bg-white p-2.5 text-gray-500 transition hover:text-blue-600 disabled:opacity-50"
          >
            <RefreshCw size={18} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span className="flex items-center gap-2">
            <AlertCircle size={18} className="shrink-0" />
            {error}
          </span>
          <button
            type="button"
            onClick={handleRefresh}
            className="shrink-0 font-semibold underline"
          >
            Retry
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="flex items-center justify-between">
                <div className={`rounded-xl p-3 ${item.color}`}>
                  <Icon size={22} />
                </div>
                <ArrowUpRight size={17} className="text-gray-300" />
              </div>
              <p className="mt-5 text-sm text-gray-500">{item.title}</p>
              <h2 className="mt-1 text-2xl font-bold text-gray-800">
                {loading ? (
                  <span className="inline-block h-7 w-20 animate-pulse rounded bg-gray-100" />
                ) : (
                  item.value
                )}
              </h2>
              <p className="mt-1 text-xs text-gray-400">{item.detail}</p>
            </div>
          );
        })}
      </div>

      <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-5">
          <h2 className="text-lg font-bold text-gray-800">Sales Overview</h2>
          <p className="text-sm text-gray-500">Daily revenue for the last 7 days</p>
        </div>
        <div className="h-72 w-full">
          {loading ? (
            <div className="flex h-full items-center justify-center text-sm text-gray-400">
              <LoaderCircle size={20} className="mr-2 animate-spin" />
              Loading sales trend...
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={salesTrend}>
                <defs>
                  <linearGradient id="salesGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2563eb" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eee" />
                <XAxis
                  dataKey="date"
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(value) => value.slice(5)}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(value) => `₹${value}`}
                />
                <Tooltip
                  labelFormatter={(value) => value}
                  formatter={(value) => [formatCurrency(value), "Revenue"]}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#2563eb"
                  strokeWidth={3}
                  fill="url(#salesGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm xl:col-span-2">
          <div className="flex items-center justify-between border-b border-gray-100 p-5">
            <div>
              <h2 className="font-bold text-gray-800">Recent Sales</h2>
              <p className="text-xs text-gray-500">Latest transactions</p>
            </div>
            <Link
              to="/sales"
              className="text-sm font-semibold text-blue-600 hover:text-blue-700"
            >
              View all
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="bg-gray-50 text-gray-500">
                <tr>
                  <th className="px-5 py-3.5 font-medium">Sale</th>
                  <th className="px-5 py-3.5 font-medium">Product</th>
                  <th className="px-5 py-3.5 font-medium">Quantity</th>
                  <th className="px-5 py-3.5 font-medium">Amount</th>
                  <th className="px-5 py-3.5 font-medium">Payment</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="5" className="px-5 py-10 text-center text-gray-500">
                      Loading recent sales...
                    </td>
                  </tr>
                ) : recentSales.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="px-5 py-10 text-center text-gray-500">
                      Abhi koi sale record nahi hui.
                    </td>
                  </tr>
                ) : (
                  recentSales.map((sale) => (
                    <tr key={sale._id} className="border-t border-gray-100">
                      <td className="whitespace-nowrap px-5 py-4 text-gray-500">
                        {formatDate(sale.soldAt)}
                      </td>
                      <td className="px-5 py-4 font-medium text-gray-800">
                        {sale.productName || sale.product?.name || "Product"}
                      </td>
                      <td className="px-5 py-4 text-gray-600">{sale.quantity}</td>
                      <td className="px-5 py-4 font-semibold text-gray-800">
                        {formatCurrency(sale.totalAmount)}
                      </td>
                      <td className="px-5 py-4 capitalize text-gray-600">
                        {sale.paymentMethod || "cash"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="mb-5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="text-orange-500" size={20} />
              <div>
                <h2 className="font-bold text-gray-800">Low Stock</h2>
                <p className="text-xs text-gray-500">Products needing attention</p>
              </div>
            </div>
            <Link to="/products" className="text-xs font-semibold text-blue-600">
              Manage
            </Link>
          </div>

          {loading ? (
            <div className="py-8 text-center text-sm text-gray-400">Loading inventory...</div>
          ) : lowStock.length === 0 ? (
            <div className="rounded-xl bg-green-50 p-4 text-sm text-green-700">
              Sab products ka stock theek hai.
            </div>
          ) : (
            <div className="space-y-4">
              {lowStock.slice(0, 6).map((product) => {
                const threshold = product.lowStockThreshold || 1;
                const width = Math.min(100, (product.stock / threshold) * 100);
                return (
                  <div key={product._id}>
                    <div className="mb-1.5 flex justify-between gap-2">
                      <p className="truncate text-sm font-medium text-gray-700">
                        {product.name}
                      </p>
                      <span className="shrink-0 text-xs font-semibold text-orange-600">
                        {product.stock} {product.unit}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                      <div
                        className="h-full rounded-full bg-orange-500"
                        style={{ width: `${width}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default Dashboard;
