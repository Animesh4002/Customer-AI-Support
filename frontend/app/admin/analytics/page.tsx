
"use client";

import { useCallback, useEffect, useState } from "react";

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");

type DailyMetric = {
  date: string;
  orders: number;
  revenue: number;
  customers: number;
  tickets: number;
};

type BreakdownItem = {
  status: string;
  count: number;
};

type CategoryItem = {
  category: string;
  count: number;
};

type TopProduct = {
  name: string;
  units_sold: number;
};

type Analytics = {
  period_days: number;
  daily: DailyMetric[];
  order_statuses: BreakdownItem[];
  ticket_statuses: BreakdownItem[];
  ticket_categories: CategoryItem[];
  top_products: TopProduct[];
  summary: {
    total_revenue: number;
    average_order_value: number;
    low_stock_products: number;
    inventory_units: number;
  };
};

function money(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value || 0);
}

function dateLabel(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
  });
}

function TrendChart({
  title,
  description,
  daily,
  metric,
  format,
}: {
  title: string;
  description: string;
  daily: DailyMetric[];
  metric: "revenue" | "orders" | "customers" | "tickets";
  format?: (value: number) => string;
}) {
  const values = daily.map((item) => Number(item[metric]) || 0);
  const max = Math.max(...values, 1);

  return (
    <section className="rounded-2xl border border-white/[0.07] bg-[#0d1421] p-5">
      <div>
        <h2 className="text-sm font-semibold">{title}</h2>
        <p className="mt-1 text-[11px] text-slate-500">{description}</p>
      </div>

      <div className="mt-7 flex h-48 items-end gap-2 sm:gap-4">
        {daily.map((item) => {
          const value = Number(item[metric]) || 0;
          const height = value > 0
            ? Math.max(5, (value / max) * 145)
            : 3;

          return (
            <div
              key={item.date}
              className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
            >
              <span className="text-[9px] text-slate-400">
                {format ? format(value) : value}
              </span>

              <div className="flex h-[145px] w-full items-end justify-center">
                <div
                  title={`${dateLabel(item.date)}: ${
                    format ? format(value) : value
                  }`}
                  className="w-full max-w-10 rounded-t-md bg-indigo-400/80 transition-all hover:bg-indigo-300"
                  style={{ height: `${height}px` }}
                />
              </div>

              <span className="text-[9px] text-slate-500">
                {dateLabel(item.date)}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Breakdown({
  title,
  items,
  nameKey = "status",
}: {
  title: string;
  items: Array<{ status?: string; category?: string; count: number }>;
  nameKey?: "status" | "category";
}) {
  const max = Math.max(...items.map((item) => item.count), 1);

  return (
    <section className="rounded-2xl border border-white/[0.07] bg-[#0d1421] p-5">
      <h2 className="text-sm font-semibold">{title}</h2>

      {items.length === 0 ? (
        <p className="mt-6 text-xs text-slate-500">No records available yet.</p>
      ) : (
        <div className="mt-5 space-y-5">
          {items.map((item) => {
            const label = item[nameKey] || "Other";

            return (
              <div key={label}>
                <div className="mb-2 flex justify-between gap-3 text-xs">
                  <span className="capitalize text-slate-300">
                    {label.replaceAll("_", " ")}
                  </span>
                  <span className="tabular-nums text-slate-400">
                    {item.count}
                  </span>
                </div>

                <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className="h-full rounded-full bg-indigo-400"
                    style={{
                      width: `${(item.count / max) * 100}%`,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default function AnalyticsPage() {
  const [token, setToken] = useState("");
  const [data, setData] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const savedToken = localStorage.getItem("spotie_access_token");

    if (!savedToken) {
      setError("Please log in to Spotie first.");
      setLoading(false);
      return;
    }

    setToken(savedToken);
  }, []);

  const loadAnalytics = useCallback(
    async (manualRefresh = false) => {
      if (!token) return;

      setError("");

      if (manualRefresh) {
        setRefreshing(true);
      }

      try {
        const response = await fetch(`${API_URL}/admin/analytics`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          cache: "no-store",
        });

        if (!response.ok) {
          let message = `Request failed (${response.status}).`;

          try {
            const result = await response.json();
            if (typeof result.detail === "string") {
              message = result.detail;
            }
          } catch {
            // Use fallback message.
          }

          if (response.status === 401) {
            localStorage.removeItem("spotie_access_token");
            localStorage.removeItem("spotie_customer");
            window.location.href = "/";
          }

          throw new Error(message);
        }

        const result: Analytics = await response.json();
        setData(result);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load analytics."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token]
  );

  useEffect(() => {
    if (token) {
      void loadAnalytics();
    }
  }, [token, loadAnalytics]);

  return (
    <main className="min-h-screen bg-[#090e18] px-4 py-6 text-slate-100 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-7xl">

        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <a
              href="/admin"
              className="text-xs text-indigo-300 hover:text-indigo-200"
            >
              ← Back to Admin Dashboard
            </a>

            <h1 className="mt-3 text-2xl font-semibold">
              Business Analytics
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              Understand sales, customers, orders and support activity.
            </p>
          </div>

          <button
            onClick={() => void loadAnalytics(true)}
            disabled={loading || refreshing}
            className="rounded-xl border border-white/10 px-4 py-2.5 text-xs text-slate-300 hover:bg-white/5 disabled:opacity-50"
          >
            {refreshing ? "Refreshing..." : "↻ Refresh analytics"}
          </button>
        </header>

        {error && (
          <div className="mb-6 rounded-xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-300">
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-white/[0.07] bg-[#0d1421] p-12 text-center text-sm text-slate-400">
            Loading business analytics...
          </div>
        ) : data ? (
          <>
            <div className="mb-7 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-300">
                Performance overview
              </span>
              <span className="rounded-full border border-indigo-400/20 bg-indigo-400/10 px-3 py-1.5 text-[10px] text-indigo-300">
                Last 7 days · {data.daily[0]?.date || "—"} to{" "}
                {data.daily[data.daily.length - 1]?.date || "—"}
              </span>
            </div>

            {/* KPI CARDS */}
            <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-2xl border border-white/[0.07] bg-[#0d1421] p-5">
                <p className="text-xs text-slate-500">Total revenue</p>
                <p className="mt-3 text-2xl font-semibold">
                  {money(data.summary.total_revenue)}
                </p>
                <p className="mt-2 text-[10px] text-slate-500">
                  All non-cancelled orders
                </p>
              </div>

              <div className="rounded-2xl border border-white/[0.07] bg-[#0d1421] p-5">
                <p className="text-xs text-slate-500">
                  Average order value
                </p>
                <p className="mt-3 text-2xl font-semibold">
                  {money(data.summary.average_order_value)}
                </p>
                <p className="mt-2 text-[10px] text-slate-500">
                  Revenue divided by non-cancelled orders
                </p>
              </div>

              <div className="rounded-2xl border border-white/[0.07] bg-[#0d1421] p-5">
                <p className="text-xs text-slate-500">
                  Low-stock products
                </p>
                <p className="mt-3 text-2xl font-semibold text-amber-300">
                  {data.summary.low_stock_products}
                </p>
                <p className="mt-2 text-[10px] text-slate-500">
                  Active products with 5 or fewer units
                </p>
              </div>

              <div className="rounded-2xl border border-white/[0.07] bg-[#0d1421] p-5">
                <p className="text-xs text-slate-500">
                  Inventory units
                </p>
                <p className="mt-3 text-2xl font-semibold">
                  {data.summary.inventory_units}
                </p>
                <p className="mt-2 text-[10px] text-slate-500">
                  Units across active products
                </p>
              </div>
            </section>

            {/* DAILY TRENDS */}
            <section className="mb-6 grid gap-5 xl:grid-cols-2">
              <TrendChart
                title="Revenue trend"
                description="Daily revenue from non-cancelled orders"
                daily={data.daily}
                metric="revenue"
                format={money}
              />

              <TrendChart
                title="Order trend"
                description="Non-cancelled orders by day"
                daily={data.daily}
                metric="orders"
              />

              <TrendChart
                title="New customers"
                description="Newly registered customers by day"
                daily={data.daily}
                metric="customers"
              />

              <TrendChart
                title="Support activity"
                description="New support tickets by day"
                daily={data.daily}
                metric="tickets"
              />
            </section>

            {/* STATUS BREAKDOWNS */}
            <section className="mb-6 grid gap-5 lg:grid-cols-3">
              <Breakdown
                title="Order status"
                items={data.order_statuses}
              />

              <Breakdown
                title="Ticket status"
                items={data.ticket_statuses}
              />

              <Breakdown
                title="Ticket categories"
                items={data.ticket_categories}
                nameKey="category"
              />
            </section>

            {/* TOP PRODUCTS */}
            <section className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#0d1421]">
              <div className="border-b border-white/[0.07] px-5 py-5">
                <h2 className="text-sm font-semibold">
                  Top-selling products
                </h2>
                <p className="mt-1 text-[11px] text-slate-500">
                  Ranked by units sold in non-cancelled orders.
                </p>
              </div>

              {data.top_products.length === 0 ? (
                <p className="p-8 text-center text-xs text-slate-500">
                  No completed order-item data available yet.
                </p>
              ) : (
                <div className="divide-y divide-white/[0.05]">
                  {data.top_products.map((product, index) => (
                    <div
                      key={`${product.name}-${index}`}
                      className="flex items-center justify-between gap-3 px-5 py-4"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-400/10 text-xs font-semibold text-indigo-300">
                          {index + 1}
                        </span>
                        <span className="truncate text-xs font-medium">
                          {product.name}
                        </span>
                      </div>

                      <span className="shrink-0 text-xs text-slate-400">
                        {product.units_sold} units sold
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <p className="mt-6 border-t border-white/[0.06] pt-5 text-[10px] text-slate-600">
              Spotie Analytics · Figures are calculated from the current
              database records. Refresh to load the latest figures.
            </p>
          </>
        ) : (
          <div className="rounded-2xl border border-white/[0.07] bg-[#0d1421] p-8 text-center text-sm text-slate-400">
            Analytics data is unavailable.
          </div>
        )}
      </div>
    </main>
  );
}
