
"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");

type Tab = "overview" | "tickets" | "orders" | "products" | "customers";

type Stats = {
  total_customers: number;
  total_products: number;
  total_orders: number;
  total_tickets: number;
  open_tickets: number;
  total_revenue: string;
};

type Customer = {
  id: number;
  full_name: string;
  email: string;
  phone: string | null;
  role: string;
  created_at: string;
};

type Product = {
  id: number;
  name: string;
  sku: string;
  price: string;
  stock_quantity: number;
  is_active: boolean;
};

type Order = {
  id: number;
  order_number: string;
  customer_id: number;
  customer_name: string;
  status: string;
  total_amount: string;
  created_at: string;
};

type Ticket = {
  id: number;
  ticket_number: string;
  customer_id: number;
  customer_name: string;
  subject: string;
  category: string;
  priority: string;
  status: string;
  created_at: string;
};

type DashboardData = {
  stats: Stats;
  customers: Customer[];
  products: Product[];
  orders: Order[];
  tickets: Ticket[];
};

const navigation: { id: Tab; label: string; icon: string }[] = [
  { id: "overview", label: "Overview", icon: "▦" },
  { id: "tickets", label: "Support tickets", icon: "◎" },
  { id: "orders", label: "Orders", icon: "▤" },
  { id: "products", label: "Products", icon: "◇" },
  { id: "customers", label: "Customers", icon: "♙" },
];

const orderStatuses = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
];

const ticketStatuses = [
  "open",
  "in_progress",
  "resolved",
  "closed",
];

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function money(value: string | number) {
  const amount = Number(value);

  if (!Number.isFinite(amount)) return String(value);

  return `₹${amount.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function StatusBadge({ value }: { value: string }) {
  const styles: Record<string, string> = {
    open: "bg-amber-400/10 text-amber-300",
    pending: "bg-amber-400/10 text-amber-300",
    in_progress: "bg-sky-400/10 text-sky-300",
    confirmed: "bg-sky-400/10 text-sky-300",
    processing: "bg-indigo-400/10 text-indigo-300",
    shipped: "bg-violet-400/10 text-violet-300",
    delivered: "bg-emerald-400/10 text-emerald-300",
    resolved: "bg-emerald-400/10 text-emerald-300",
    closed: "bg-slate-400/10 text-slate-300",
    cancelled: "bg-rose-400/10 text-rose-300",
    high: "bg-rose-400/10 text-rose-300",
    medium: "bg-amber-400/10 text-amber-300",
    low: "bg-slate-400/10 text-slate-300",
  };

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-medium capitalize ${
        styles[value] || "bg-white/10 text-slate-300"
      }`}
    >
      {value.replaceAll("_", " ")}
    </span>
  );
}

export default function AdminPage() {
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("overview");

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);

  const [ticketDrafts, setTicketDrafts] = useState<Record<number, string>>({});
  const [orderDrafts, setOrderDrafts] = useState<Record<number, string>>({});

  const [productForm, setProductForm] = useState({
    name: "",
    sku: "",
    description: "",
    price: "",
    stock_quantity: "0",
  });

  const [productSaving, setProductSaving] = useState(false);
  const [actionMessage, setActionMessage] = useState("");

  // Load the existing Spotie login token
  useEffect(() => {
    const savedToken = localStorage.getItem("spotie_access_token");

    if (!savedToken) {
      setError("Please log in to Spotie before opening the admin dashboard.");
      setLoading(false);
      return;
    }

    setToken(savedToken);
  }, []);

  // Authenticated API helper
  const apiRequest = useCallback(
    async (path: string, options: RequestInit = {}) => {
      if (!token) {
        throw new Error("Please log in first.");
      }

      const headers = new Headers(options.headers);
      headers.set("Authorization", `Bearer ${token}`);

      if (options.body && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }

      const response = await fetch(`${API_URL}${path}`, {
        ...options,
        headers,
      });

      if (!response.ok) {
        let message = `Request failed (${response.status}).`;

        try {
          const data = await response.json();

          if (typeof data.detail === "string") {
            message = data.detail;
          }
        } catch {
          // Keep the fallback message.
        }

        if (response.status === 401) {
          localStorage.removeItem("spotie_access_token");
          localStorage.removeItem("spotie_customer");
          window.location.href = "/";
        }

        throw new Error(message);
      }

      return response;
    },
    [token]
  );

  // Load all dashboard data from FastAPI
  const loadDashboard = useCallback(
    async (showLoading = false) => {
      if (showLoading) {
        setRefreshing(true);
      }

      setError("");

      try {
        const response = await apiRequest("/admin/dashboard");
        const data: DashboardData = await response.json();

        setDashboard(data);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Could not load the admin dashboard."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [apiRequest]
  );

  useEffect(() => {
    if (token) {
      void loadDashboard();
    }
  }, [token, loadDashboard]);

  // Update ticket status
  async function updateTicket(ticketId: number) {
    const newStatus = ticketDrafts[ticketId];

    if (!newStatus) return;

    setActionMessage("");

    try {
      await apiRequest(`/admin/tickets/${ticketId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: newStatus }),
      });

      setActionMessage("Ticket status updated successfully.");
      await loadDashboard();
    } catch (err) {
      setActionMessage(
        err instanceof Error ? err.message : "Ticket update failed."
      );
    }
  }

  // Update order status
  async function updateOrder(orderId: number) {
    const newStatus = orderDrafts[orderId];

    if (!newStatus) return;

    setActionMessage("");

    try {
      await apiRequest(`/admin/orders/${orderId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: newStatus }),
      });

      setActionMessage("Order status updated successfully.");
      await loadDashboard();
    } catch (err) {
      setActionMessage(
        err instanceof Error ? err.message : "Order update failed."
      );
    }
  }

  // Add a new product
  async function createProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProductSaving(true);
    setActionMessage("");

    try {
      await apiRequest("/admin/products", {
        method: "POST",
        body: JSON.stringify({
          name: productForm.name.trim(),
          sku: productForm.sku.trim(),
          description: productForm.description.trim() || null,
          price: Number(productForm.price),
          stock_quantity: Number(productForm.stock_quantity),
          is_active: true,
        }),
      });

      setProductForm({
        name: "",
        sku: "",
        description: "",
        price: "",
        stock_quantity: "0",
      });

      setActionMessage("Product added successfully.");
      await loadDashboard();
    } catch (err) {
      setActionMessage(
        err instanceof Error ? err.message : "Could not add product."
      );
    } finally {
      setProductSaving(false);
    }
  }

  function logout() {
    localStorage.removeItem("spotie_access_token");
    localStorage.removeItem("spotie_customer");
    window.location.href = "/";
  }

  const stats = dashboard?.stats;

  const statCards = [
    {
      label: "Total customers",
      value: stats?.total_customers ?? 0,
      icon: "♙",
      color: "text-sky-300",
    },
    {
      label: "Active products",
      value: stats?.total_products ?? 0,
      icon: "◇",
      color: "text-violet-300",
    },
    {
      label: "Total orders",
      value: stats?.total_orders ?? 0,
      icon: "▤",
      color: "text-indigo-300",
    },
    {
      label: "Open tickets",
      value: stats?.open_tickets ?? 0,
      icon: "◎",
      color: "text-amber-300",
    },
  ];

  // Reusable table header style
  const thClass =
    "px-4 py-3 text-left text-[10px] font-semibold uppercase tracking-wider text-slate-500";

  const tdClass =
    "px-4 py-4 text-xs text-slate-300";

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#090e18] text-slate-300">
        Loading Spotie Admin...
      </div>
    );
  }

  if (error && !dashboard) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#090e18] px-4 text-slate-100">
        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0d1421] p-7 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-rose-400/10 text-xl text-rose-300">
            !
          </div>
          <h1 className="mt-4 text-xl font-semibold">
            Admin dashboard unavailable
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-400">
            {error}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <a
              href="/workspace"
              className="rounded-xl bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-400"
            >
              Go to Spotie
            </a>
            <button
              onClick={logout}
              className="rounded-xl border border-white/10 px-4 py-2.5 text-sm text-slate-300 hover:bg-white/5"
            >
              Log out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="spotie-admin-shell min-h-screen bg-[#090e18] text-slate-100">
      <div className="flex min-h-screen">

        {/* ADMIN SIDEBAR */}
        <aside className="spotie-admin-sidebar flex w-[225px] shrink-0 flex-col border-r border-white/[0.07] bg-[#0d1421]">
          <div className="flex h-[76px] items-center gap-3 border-b border-white/[0.07] px-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500 text-xl font-bold">
              S
            </div>
            <div>
              <h1 className="text-sm font-semibold">Spotie</h1>
              <p className="text-[10px] text-slate-500">ADMIN WORKSPACE</p>
            </div>
          </div>

          <div className="px-4 py-6">
            <p className="mb-3 px-2 text-[10px] font-semibold tracking-[0.18em] text-slate-500">
              MANAGEMENT
            </p>

            <nav className="space-y-1">
              {navigation.map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    setTab(item.id);
                    setActionMessage("");
                  }}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm transition ${
                    tab === item.id
                      ? "border border-indigo-400/15 bg-indigo-500/10 text-indigo-300"
                      : "text-slate-400 hover:bg-white/[0.04] hover:text-white"
                  }`}
                >
                  <span className="w-5 text-center text-base">
                    {item.icon}
                  </span>
                  {item.label}
                </button>
              ))}
            </nav>
	   
<a
  href="/admin/analytics"
  className="mt-2 flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm text-slate-400 transition hover:bg-indigo-500/10 hover:text-indigo-300"
>
  <span className="w-5 text-center">↗</span>
  Analytics & Reports
</a>

            <a
              href="/admin/inventory"
              className="mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm text-slate-400 transition hover:bg-indigo-500/10 hover:text-indigo-300"
            >
              <span className="w-5 text-center">▧</span>
              Inventory Management
            </a>
          </div>

          <div className="mt-auto border-t border-white/[0.07] p-4">
            <a
              href="/workspace"
              className="mb-2 flex items-center gap-3 rounded-lg px-3 py-3 text-xs text-slate-400 hover:bg-white/5 hover:text-white"
            >
              <span>←</span>
              Customer workspace
            </a>

            <button
              onClick={logout}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-xs text-slate-400 hover:bg-rose-400/10 hover:text-rose-300"
            >
              <span>↪</span>
              Sign out
            </button>
          </div>
        </aside>

        {/* MAIN CONTENT */}
        <main className="min-w-0 flex-1">

          {/* HEADER */}
          <header className="spotie-admin-header flex min-h-[76px] items-center justify-between border-b border-white/[0.07] px-5 sm:px-8">
            <div>
              <p className="text-[10px] uppercase tracking-wider text-slate-500">
                Spotie / Admin
              </p>
              <h2 className="mt-1 text-lg font-semibold capitalize">
                {tab === "overview" ? "Dashboard overview" : tab}
              </h2>
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden items-center gap-2 rounded-full border border-emerald-400/15 bg-emerald-400/[0.07] px-3 py-2 text-[10px] text-emerald-300 sm:flex">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                Admin mode
              </div>

              <button
                onClick={() => void loadDashboard(true)}
                disabled={refreshing}
                className="rounded-xl border border-white/10 px-3 py-2 text-xs text-slate-300 hover:bg-white/5 disabled:opacity-50"
              >
                {refreshing ? "Refreshing..." : "↻ Refresh"}
              </button>
            </div>
          </header>

          <div className="spotie-admin-content space-y-6 p-5 sm:p-8">

            {actionMessage && (
              <div className="rounded-xl border border-indigo-400/20 bg-indigo-500/[0.07] px-4 py-3 text-xs text-indigo-200">
                {actionMessage}
              </div>
            )}

            {/* OVERVIEW */}
            {tab === "overview" && (
              <>
                <div>
                  <h3 className="text-base font-semibold">
                    Business overview
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    A live summary of your customer support platform.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {statCards.map((card) => (
                    <div
                      key={card.label}
                      className="spotie-admin-stat rounded-2xl border border-white/[0.07] bg-[#0d1421] p-5"
                    >
                      <div className="flex items-center justify-between">
                        <p className="text-xs text-slate-500">
                          {card.label}
                        </p>
                        <span className={`text-xl ${card.color}`}>
                          {card.icon}
                        </span>
                      </div>
                      <p className="mt-4 text-3xl font-semibold tracking-tight">
                        {card.value}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="grid gap-4 xl:grid-cols-2">
                  <div className="rounded-2xl border border-white/[0.07] bg-[#0d1421] p-5">
                    <p className="text-xs text-slate-500">
                      TOTAL REVENUE
                    </p>
                    <p className="mt-3 text-3xl font-semibold">
                      {money(stats?.total_revenue || "0")}
                    </p>
                    <p className="mt-2 text-[10px] text-slate-500">
                      Based on orders excluding cancelled orders.
                    </p>
                  </div>

                  <div className="rounded-2xl border border-white/[0.07] bg-[#0d1421] p-5">
                    <p className="text-xs text-slate-500">
                      TICKET STATUS
                    </p>

                    <div className="mt-4 flex items-end gap-2">
                      <p className="text-3xl font-semibold">
                        {stats?.open_tickets ?? 0}
                      </p>
                      <p className="pb-1 text-xs text-slate-500">
                        open or in progress
                      </p>
                    </div>

                    <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/5">
                      <div
                        className="h-full rounded-full bg-indigo-400"
                        style={{
                          width: `${
                            stats?.total_tickets
                              ? Math.min(
                                  100,
                                  (stats.open_tickets /
                                    stats.total_tickets) *
                                    100
                                )
                              : 0
                          }%`,
                        }}
                      />
                    </div>

                    <p className="mt-2 text-[10px] text-slate-500">
                      {stats?.total_tickets ?? 0} total support tickets
                    </p>
                  </div>
                </div>

                <div className="grid gap-5 xl:grid-cols-2">
                  <div className="spotie-admin-panel overflow-hidden rounded-2xl border border-white/[0.07] bg-[#0d1421]">
                    <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-4">
                      <h3 className="text-sm font-semibold">
                        Recent orders
                      </h3>
                      <button
                        onClick={() => setTab("orders")}
                        className="text-xs text-indigo-300 hover:text-indigo-200"
                      >
                        View all
                      </button>
                    </div>

                    <div className="divide-y divide-white/[0.05]">
                      {(dashboard?.orders || []).slice(0, 5).map((order) => (
                        <div
                          key={order.id}
                          className="flex items-center justify-between gap-3 px-5 py-4"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium">
                              {order.order_number}
                            </p>
                            <p className="mt-1 truncate text-[10px] text-slate-500">
                              {order.customer_name}
                            </p>
                          </div>

                          <div className="shrink-0 text-right">
                            <p className="text-xs font-semibold">
                              {money(order.total_amount)}
                            </p>
                            <div className="mt-1">
                              <StatusBadge value={order.status} />
                            </div>
                          </div>
                        </div>
                      ))}

                      {dashboard?.orders.length === 0 && (
                        <p className="px-5 py-8 text-center text-xs text-slate-500">
                          No orders yet.
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="spotie-admin-panel overflow-hidden rounded-2xl border border-white/[0.07] bg-[#0d1421]">
                    <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-4">
                      <h3 className="text-sm font-semibold">
                        Recent support tickets
                      </h3>
                      <button
                        onClick={() => setTab("tickets")}
                        className="text-xs text-indigo-300 hover:text-indigo-200"
                      >
                        View all
                      </button>
                    </div>

                    <div className="divide-y divide-white/[0.05]">
                      {(dashboard?.tickets || []).slice(0, 5).map((ticket) => (
                        <div
                          key={ticket.id}
                          className="flex items-center justify-between gap-3 px-5 py-4"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium">
                              {ticket.subject}
                            </p>
                            <p className="mt-1 truncate text-[10px] text-slate-500">
                              {ticket.ticket_number} · {ticket.customer_name}
                            </p>
                          </div>

                          <StatusBadge value={ticket.status} />
                        </div>
                      ))}

                      {dashboard?.tickets.length === 0 && (
                        <p className="px-5 py-8 text-center text-xs text-slate-500">
                          No support tickets yet.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* TICKETS */}
            {tab === "tickets" && (
              <div className="spotie-admin-panel overflow-hidden rounded-2xl border border-white/[0.07] bg-[#0d1421]">
                <div className="border-b border-white/[0.06] px-5 py-5">
                  <h3 className="text-sm font-semibold">
                    Support ticket management
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Review issues and update their progress.
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[850px]">
                    <thead>
                      <tr className="border-b border-white/[0.06]">
                        <th className={thClass}>Ticket</th>
                        <th className={thClass}>Customer</th>
                        <th className={thClass}>Category</th>
                        <th className={thClass}>Priority</th>
                        <th className={thClass}>Status</th>
                        <th className={thClass}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(dashboard?.tickets || []).map((ticket) => (
                        <tr
                          key={ticket.id}
                          className="border-b border-white/[0.04] last:border-0"
                        >
                          <td className={tdClass}>
                            <p className="font-medium text-slate-200">
                              {ticket.ticket_number}
                            </p>
                            <p className="mt-1 max-w-[190px] truncate text-[10px] text-slate-500">
                              {ticket.subject}
                            </p>
                          </td>

                          <td className={tdClass}>
                            {ticket.customer_name}
                          </td>

                          <td className={`${tdClass} capitalize`}>
                            {ticket.category}
                          </td>

                          <td className={tdClass}>
                            <StatusBadge value={ticket.priority} />
                          </td>

                          <td className={tdClass}>
                            <select
                              value={
                                ticketDrafts[ticket.id] ?? ticket.status
                              }
                              onChange={(event) =>
                                setTicketDrafts((old) => ({
                                  ...old,
                                  [ticket.id]: event.target.value,
                                }))
                              }
                              className="rounded-lg border border-white/10 bg-[#090e18] px-2 py-2 text-xs text-slate-200 outline-none"
                            >
                              {ticketStatuses.map((value) => (
                                <option key={value} value={value}>
                                  {value.replaceAll("_", " ")}
                                </option>
                              ))}
                            </select>
                          </td>

                          <td className={tdClass}>
                            <button
                              onClick={() => void updateTicket(ticket.id)}
                              disabled={!ticketDrafts[ticket.id]}
                              className="rounded-lg bg-indigo-500 px-3 py-2 text-[10px] font-semibold text-white hover:bg-indigo-400 disabled:opacity-40"
                            >
                              Update
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {dashboard?.tickets.length === 0 && (
                    <p className="p-8 text-center text-xs text-slate-500">
                      No tickets available.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* ORDERS */}
            {tab === "orders" && (
              <div className="spotie-admin-panel overflow-hidden rounded-2xl border border-white/[0.07] bg-[#0d1421]">
                <div className="border-b border-white/[0.06] px-5 py-5">
                  <h3 className="text-sm font-semibold">
                    Order management
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Review customer orders and update their status.
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[850px]">
                    <thead>
                      <tr className="border-b border-white/[0.06]">
                        <th className={thClass}>Order</th>
                        <th className={thClass}>Customer</th>
                        <th className={thClass}>Amount</th>
                        <th className={thClass}>Date</th>
                        <th className={thClass}>Status</th>
                        <th className={thClass}>Action</th>
                      </tr>
                    </thead>

                    <tbody>
                      {(dashboard?.orders || []).map((order) => (
                        <tr
                          key={order.id}
                          className="border-b border-white/[0.04] last:border-0"
                        >
                          <td className={tdClass}>
                            <span className="font-medium">
                              {order.order_number}
                            </span>
                          </td>

                          <td className={tdClass}>
                            {order.customer_name}
                          </td>

                          <td className={tdClass}>
                            {money(order.total_amount)}
                          </td>

                          <td className={tdClass}>
                            {formatDate(order.created_at)}
                          </td>

                          <td className={tdClass}>
                            <select
                              value={
                                orderDrafts[order.id] ?? order.status
                              }
                              onChange={(event) =>
                                setOrderDrafts((old) => ({
                                  ...old,
                                  [order.id]: event.target.value,
                                }))
                              }
                              className="rounded-lg border border-white/10 bg-[#090e18] px-2 py-2 text-xs text-slate-200 outline-none"
                            >
                              {orderStatuses.map((value) => (
                                <option key={value} value={value}>
                                  {value}
                                </option>
                              ))}
                            </select>
                          </td>

                          <td className={tdClass}>
                            <button
                              onClick={() => void updateOrder(order.id)}
                              disabled={!orderDrafts[order.id]}
                              className="rounded-lg bg-indigo-500 px-3 py-2 text-[10px] font-semibold text-white hover:bg-indigo-400 disabled:opacity-40"
                            >
                              Update
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {dashboard?.orders.length === 0 && (
                    <p className="p-8 text-center text-xs text-slate-500">
                      No orders available.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* PRODUCTS */}
            {tab === "products" && (
              <div className="space-y-5">
                <div className="rounded-2xl border border-white/[0.07] bg-[#0d1421] p-5">
                  <h3 className="text-sm font-semibold">
                    Add a new product
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Add product details to the Spotie catalogue.
                  </p>

                  <form
                    onSubmit={createProduct}
                    className="mt-5 grid gap-4 sm:grid-cols-2"
                  >
                    <input
                      required
                      minLength={2}
                      maxLength={200}
                      placeholder="Product name"
                      value={productForm.name}
                      onChange={(event) =>
                        setProductForm((old) => ({
                          ...old,
                          name: event.target.value,
                        }))
                      }
                      className="rounded-xl border border-white/10 bg-[#090e18] px-4 py-3 text-sm outline-none focus:border-indigo-400/50"
                    />

                    <input
                      required
                      maxLength={50}
                      placeholder="Product SKU"
                      value={productForm.sku}
                      onChange={(event) =>
                        setProductForm((old) => ({
                          ...old,
                          sku: event.target.value,
                        }))
                      }
                      className="rounded-xl border border-white/10 bg-[#090e18] px-4 py-3 text-sm outline-none focus:border-indigo-400/50"
                    />

                    <input
                      required
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Price"
                      value={productForm.price}
                      onChange={(event) =>
                        setProductForm((old) => ({
                          ...old,
                          price: event.target.value,
                        }))
                      }
                      className="rounded-xl border border-white/10 bg-[#090e18] px-4 py-3 text-sm outline-none focus:border-indigo-400/50"
                    />

                    <input
                      required
                      type="number"
                      min="0"
                      step="1"
                      placeholder="Stock quantity"
                      value={productForm.stock_quantity}
                      onChange={(event) =>
                        setProductForm((old) => ({
                          ...old,
                          stock_quantity: event.target.value,
                        }))
                      }
                      className="rounded-xl border border-white/10 bg-[#090e18] px-4 py-3 text-sm outline-none focus:border-indigo-400/50"
                    />

                    <textarea
                      rows={3}
                      maxLength={5000}
                      placeholder="Product description (optional)"
                      value={productForm.description}
                      onChange={(event) =>
                        setProductForm((old) => ({
                          ...old,
                          description: event.target.value,
                        }))
                      }
                      className="rounded-xl border border-white/10 bg-[#090e18] px-4 py-3 text-sm outline-none focus:border-indigo-400/50 sm:col-span-2"
                    />

                    <div className="sm:col-span-2">
                      <button
                        type="submit"
                        disabled={productSaving}
                        className="rounded-xl bg-indigo-500 px-5 py-3 text-xs font-semibold text-white hover:bg-indigo-400 disabled:opacity-50"
                      >
                        {productSaving ? "Adding..." : "+ Add product"}
                      </button>
                    </div>
                  </form>
                </div>

                <div className="spotie-admin-panel overflow-hidden rounded-2xl border border-white/[0.07] bg-[#0d1421]">
                  <div className="border-b border-white/[0.06] px-5 py-4">
                    <h3 className="text-sm font-semibold">
                      Product inventory
                    </h3>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[650px]">
                      <thead>
                        <tr className="border-b border-white/[0.06]">
                          <th className={thClass}>Product</th>
                          <th className={thClass}>SKU</th>
                          <th className={thClass}>Price</th>
                          <th className={thClass}>Stock</th>
                          <th className={thClass}>Status</th>
                        </tr>
                      </thead>

                      <tbody>
                        {(dashboard?.products || []).map((product) => (
                          <tr
                            key={product.id}
                            className="border-b border-white/[0.04] last:border-0"
                          >
                            <td className={`${tdClass} font-medium`}>
                              {product.name}
                            </td>

                            <td className={tdClass}>
                              {product.sku}
                            </td>

                            <td className={tdClass}>
                              {money(product.price)}
                            </td>

                            <td className={tdClass}>
                              {product.stock_quantity}
                            </td>

                            <td className={tdClass}>
                              <StatusBadge
                                value={
                                  product.is_active ? "active" : "closed"
                                }
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    {dashboard?.products.length === 0 && (
                      <p className="p-8 text-center text-xs text-slate-500">
                        No products available.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* CUSTOMERS */}
            {tab === "customers" && (
              <div className="spotie-admin-panel overflow-hidden rounded-2xl border border-white/[0.07] bg-[#0d1421]">
                <div className="border-b border-white/[0.06] px-5 py-5">
                  <h3 className="text-sm font-semibold">
                    Customer directory
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Registered accounts in your Spotie database.
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[650px]">
                    <thead>
                      <tr className="border-b border-white/[0.06]">
                        <th className={thClass}>Customer</th>
                        <th className={thClass}>Email</th>
                        <th className={thClass}>Phone</th>
                        <th className={thClass}>Joined</th>
                        <th className={thClass}>Role</th>
                      </tr>
                    </thead>

                    <tbody>
                      {(dashboard?.customers || []).map((customer) => (
                        <tr
                          key={customer.id}
                          className="border-b border-white/[0.04] last:border-0"
                        >
                          <td className={`${tdClass} font-medium`}>
                            {customer.full_name}
                          </td>

                          <td className={tdClass}>
                            {customer.email}
                          </td>

                          <td className={tdClass}>
                            {customer.phone || "—"}
                          </td>

                          <td className={tdClass}>
                            {formatDate(customer.created_at)}
                          </td>

                          <td className={tdClass}>
                            <StatusBadge value={customer.role} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {dashboard?.customers.length === 0 && (
                    <p className="p-8 text-center text-xs text-slate-500">
                      No customers registered.
                    </p>
                  )}
                </div>
              </div>
            )}

            <footer className="border-t border-white/[0.06] pt-5 text-[10px] text-slate-600">
              Spotie Admin Workspace · Customer Support AI
            </footer>
          </div>
        </main>
      </div>
    </div>
  );
}
