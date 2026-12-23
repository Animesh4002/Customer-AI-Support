
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");

type Product = {
  id: number;
  name: string;
  sku: string;
  price: string;
  stock_quantity: number;
  is_active: boolean;
};

type Draft = {
  name: string;
  sku: string;
  price: string;
  stock_quantity: string;
  is_active: boolean;
};

type Filter = "all" | "low" | "inactive";

export default function InventoryPage() {
  const [token, setToken] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const savedToken = localStorage.getItem("spotie_access_token");

    if (!savedToken) {
      setError("Please log in to Spotie first.");
      setLoading(false);
      return;
    }

    setToken(savedToken);
  }, []);

  const apiRequest = useCallback(
    async (path: string, options: RequestInit = {}) => {
      if (!token) throw new Error("You are not logged in.");

      const headers = new Headers(options.headers);
      headers.set("Authorization", `Bearer ${token}`);

      if (options.body) {
        headers.set("Content-Type", "application/json");
      }

      const response = await fetch(`${API_URL}${path}`, {
        ...options,
        headers,
      });

      if (!response.ok) {
        let detail = `Request failed (${response.status}).`;

        try {
          const data = await response.json();
          if (typeof data.detail === "string") detail = data.detail;
        } catch {
          // Keep the fallback error.
        }

        if (response.status === 401) {
          localStorage.removeItem("spotie_access_token");
          localStorage.removeItem("spotie_customer");
          window.location.href = "/";
        }

        throw new Error(detail);
      }

      return response;
    },
    [token]
  );

  const loadProducts = useCallback(async () => {
    if (!token) return;

    setLoading(true);
    setError("");

    try {
      const response = await apiRequest("/admin/dashboard");
      const data = await response.json();
      setProducts(data.products || []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load inventory."
      );
    } finally {
      setLoading(false);
    }
  }, [apiRequest, token]);

  useEffect(() => {
    if (token) void loadProducts();
  }, [token, loadProducts]);

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const query = search.toLowerCase();

      const matchesSearch =
        product.name.toLowerCase().includes(query) ||
        product.sku.toLowerCase().includes(query);

      const matchesFilter =
        filter === "all" ||
        (filter === "low" &&
          product.is_active &&
          product.stock_quantity <= 5) ||
        (filter === "inactive" && !product.is_active);

      return matchesSearch && matchesFilter;
    });
  }, [products, search, filter]);

  const activeCount = products.filter((p) => p.is_active).length;
  const lowStockCount = products.filter(
    (p) => p.is_active && p.stock_quantity <= 5
  ).length;
  const inactiveCount = products.filter((p) => !p.is_active).length;

  function startEdit(product: Product) {
    setEditingId(product.id);
    setDraft({
      name: product.name,
      sku: product.sku,
      price: product.price,
      stock_quantity: String(product.stock_quantity),
      is_active: product.is_active,
    });
    setMessage("");
    setError("");
  }

  function cancelEdit() {
    setEditingId(null);
    setDraft(null);
  }

  async function saveProduct(productId: number) {
    if (!draft) return;

    const price = Number(draft.price);
    const quantity = Number(draft.stock_quantity);

    if (!draft.name.trim() || !draft.sku.trim()) {
      setError("Product name and SKU are required.");
      return;
    }

    if (!Number.isFinite(price) || price <= 0) {
      setError("Enter a valid price greater than zero.");
      return;
    }

    if (!Number.isInteger(quantity) || quantity < 0) {
      setError("Stock quantity must be a whole number of zero or more.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      await apiRequest(`/admin/products/${productId}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: draft.name.trim(),
          sku: draft.sku.trim(),
          price: draft.price,
          stock_quantity: quantity,
          is_active: draft.is_active,
        }),
      });

      setMessage("Product and inventory updated successfully.");
      cancelEdit();
      await loadProducts();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update product."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#090e18] px-4 py-6 text-slate-100 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-7xl">

        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <a
              href="/admin"
              className="text-xs text-indigo-300 hover:text-indigo-200"
            >
              ← Back to Admin Dashboard
            </a>
            <h1 className="mt-3 text-2xl font-semibold">
              Inventory Management
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Manage your product catalogue, prices and stock.
            </p>
          </div>

          <button
            onClick={() => void loadProducts()}
            disabled={loading}
            className="rounded-xl border border-white/10 px-4 py-2.5 text-xs text-slate-300 hover:bg-white/5 disabled:opacity-50"
          >
            {loading ? "Loading..." : "↻ Refresh inventory"}
          </button>
        </div>

        {error && (
          <div className="mb-5 rounded-xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-300">
            {error}
          </div>
        )}

        {message && (
          <div className="mb-5 rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-300">
            {message}
          </div>
        )}

        <section className="mb-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/[0.07] bg-[#0d1421] p-5">
            <p className="text-xs text-slate-500">Active products</p>
            <p className="mt-3 text-3xl font-semibold">{activeCount}</p>
          </div>

          <div className="rounded-2xl border border-white/[0.07] bg-[#0d1421] p-5">
            <p className="text-xs text-slate-500">Low stock (5 or less)</p>
            <p className="mt-3 text-3xl font-semibold text-amber-300">
              {lowStockCount}
            </p>
          </div>

          <div className="rounded-2xl border border-white/[0.07] bg-[#0d1421] p-5">
            <p className="text-xs text-slate-500">Inactive products</p>
            <p className="mt-3 text-3xl font-semibold text-slate-400">
              {inactiveCount}
            </p>
          </div>
        </section>

        <section className="rounded-2xl border border-white/[0.07] bg-[#0d1421]">
          <div className="flex flex-col gap-3 border-b border-white/[0.07] p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold">Product catalogue</h2>
              <p className="mt-1 text-xs text-slate-500">
                Select Edit to change an item's details or inventory.
              </p>
            </div>

            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name or SKU..."
              className="w-full rounded-xl border border-white/10 bg-[#090e18] px-4 py-2.5 text-xs outline-none focus:border-indigo-400/50 sm:w-64"
            />
          </div>

          <div className="flex flex-wrap gap-2 border-b border-white/[0.07] px-5 py-4">
            {([
              ["all", "All products"],
              ["low", "Low stock"],
              ["inactive", "Inactive"],
            ] as [Filter, string][]).map(([value, label]) => (
              <button
                key={value}
                onClick={() => setFilter(value)}
                className={`rounded-lg px-3 py-2 text-xs transition ${
                  filter === value
                    ? "bg-indigo-500 text-white"
                    : "border border-white/10 text-slate-400 hover:bg-white/5"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {loading ? (
            <p className="p-10 text-center text-sm text-slate-500">
              Loading products...
            </p>
          ) : filteredProducts.length === 0 ? (
            <p className="p-10 text-center text-sm text-slate-500">
              No matching products found.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px]">
                <thead>
                  <tr className="border-b border-white/[0.06] text-left text-[10px] uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-4">Product</th>
                    <th className="px-5 py-4">SKU</th>
                    <th className="px-5 py-4">Price</th>
                    <th className="px-5 py-4">Stock</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4">Action</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredProducts.map((product) => {
                    const isEditing = editingId === product.id;

                    return (
                      <tr
                        key={product.id}
                        className="border-b border-white/[0.04] align-middle last:border-0"
                      >
                        <td className="px-5 py-4">
                          {isEditing && draft ? (
                            <input
                              value={draft.name}
                              onChange={(event) =>
                                setDraft({
                                  ...draft,
                                  name: event.target.value,
                                })
                              }
                              className="w-48 rounded-lg border border-white/10 bg-[#090e18] px-3 py-2 text-xs outline-none"
                            />
                          ) : (
                            <span className="text-xs font-medium">
                              {product.name}
                            </span>
                          )}
                        </td>

                        <td className="px-5 py-4">
                          {isEditing && draft ? (
                            <input
                              value={draft.sku}
                              onChange={(event) =>
                                setDraft({
                                  ...draft,
                                  sku: event.target.value,
                                })
                              }
                              className="w-28 rounded-lg border border-white/10 bg-[#090e18] px-3 py-2 text-xs outline-none"
                            />
                          ) : (
                            <span className="text-xs text-slate-400">
                              {product.sku}
                            </span>
                          )}
                        </td>

                        <td className="px-5 py-4">
                          {isEditing && draft ? (
                            <input
                              type="number"
                              min="0.01"
                              step="0.01"
                              value={draft.price}
                              onChange={(event) =>
                                setDraft({
                                  ...draft,
                                  price: event.target.value,
                                })
                              }
                              className="w-24 rounded-lg border border-white/10 bg-[#090e18] px-3 py-2 text-xs outline-none"
                            />
                          ) : (
                            <span className="text-xs text-slate-300">
                              ₹{Number(product.price).toLocaleString("en-IN")}
                            </span>
                          )}
                        </td>

                        <td className="px-5 py-4">
                          {isEditing && draft ? (
                            <input
                              type="number"
                              min="0"
                              step="1"
                              value={draft.stock_quantity}
                              onChange={(event) =>
                                setDraft({
                                  ...draft,
                                  stock_quantity: event.target.value,
                                })
                              }
                              className="w-20 rounded-lg border border-white/10 bg-[#090e18] px-3 py-2 text-xs outline-none"
                            />
                          ) : (
                            <span
                              className={`text-xs ${
                                product.is_active &&
                                product.stock_quantity <= 5
                                  ? "text-amber-300"
                                  : "text-slate-300"
                              }`}
                            >
                              {product.stock_quantity}
                            </span>
                          )}
                        </td>

                        <td className="px-5 py-4">
                          {isEditing && draft ? (
                            <label className="flex items-center gap-2 text-xs text-slate-300">
                              <input
                                type="checkbox"
                                checked={draft.is_active}
                                onChange={(event) =>
                                  setDraft({
                                    ...draft,
                                    is_active: event.target.checked,
                                  })
                                }
                                className="accent-indigo-500"
                              />
                              Active
                            </label>
                          ) : (
                            <span
                              className={`rounded-full px-2.5 py-1 text-[10px] ${
                                product.is_active
                                  ? "bg-emerald-400/10 text-emerald-300"
                                  : "bg-slate-400/10 text-slate-400"
                              }`}
                            >
                              {product.is_active ? "Active" : "Inactive"}
                            </span>
                          )}
                        </td>

                        <td className="px-5 py-4">
                          {isEditing ? (
                            <div className="flex gap-2">
                              <button
                                onClick={() => void saveProduct(product.id)}
                                disabled={saving}
                                className="rounded-lg bg-indigo-500 px-3 py-2 text-[10px] font-semibold text-white disabled:opacity-50"
                              >
                                {saving ? "Saving..." : "Save"}
                              </button>
                              <button
                                onClick={cancelEdit}
                                disabled={saving}
                                className="rounded-lg border border-white/10 px-3 py-2 text-[10px] text-slate-400"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => startEdit(product)}
                              className="rounded-lg border border-white/10 px-3 py-2 text-[10px] text-slate-300 hover:border-indigo-400/30 hover:text-indigo-300"
                            >
                              Edit
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="border-t border-white/[0.06] px-5 py-4 text-[10px] text-slate-500">
            Showing {filteredProducts.length} of {products.length} products.
            Low-stock indicator uses a threshold of five units.
          </div>
        </section>
      </div>
    </main>
  );
}
