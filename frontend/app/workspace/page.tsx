
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import ReactMarkdown from "react-markdown";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");

type Product = {
  id: number;
  name: string;
  sku: string;
  description: string | null;
  price: string | number;
  stock_quantity: number;
  is_active: boolean;
};

type ChatMessage = {
  id: string;
  role: "assistant" | "user";
  content: string;
};

type ChatResponse = {
  reply: string;
  conversation_id: number;
};

type Conversation = {
  id: number;
  title: string;
  created_at: string;
  updated_at: string;
  preview: string | null;
};

type ConversationDetail = {
  id: number;
  title: string;
  created_at: string;
  updated_at: string;
  messages: {
    id: number;
    role: "assistant" | "user";
    content: string;
    created_at: string;
  }[];
};

type CustomerProfile = {
  customer_id: number;
  full_name: string;
  email: string;
};

type AuthResponse = {
  access_token: string;
  token_type: string;
  customer_id: number;
  full_name: string;
  email: string;
};

const welcomeMessage: ChatMessage = {
  id: "welcome",
  role: "assistant",
  content:
    "Hi! I'm Spotie, your AI support assistant. I can help you find products, check prices and stock, and track your orders. What can I help you with today?",
};

const quickPrompts = [
  "Find the Wireless Mouse and check its stock.",
  "What products are available?",
  "How can I track my order?",
];

async function getApiError(response: Response): Promise<string> {
  try {
    const data = await response.json();

    if (typeof data.detail === "string") {
      return data.detail;
    }

    if (Array.isArray(data.detail)) {
      return data.detail
        .map((item: { msg?: string }) => item.msg || "Invalid input")
        .join(", ");
    }
  } catch {
    // Use the fallback below.
  }

  return `Request failed (${response.status}). Please try again.`;
}

export default function Home() {
  // Authentication
  const [authReady, setAuthReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [profile, setProfile] = useState<CustomerProfile | null>(null);

  const [authMode, setAuthMode] = useState<"login" | "register">(
    "login"
  );

  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPhone, setAuthPhone] = useState("");
  const [authPassword, setAuthPassword] = useState("");

  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  // Chat
  const [messages, setMessages] = useState<ChatMessage[]>([
    welcomeMessage,
  ]);

  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [conversationId, setConversationId] = useState<number | null>(
    null
  );

  // Conversation history
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");

  // Products
  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState("");

  const bottomRef = useRef<HTMLDivElement | null>(null);

  // Restore the customer session after a browser refresh
  useEffect(() => {
    try {
      const savedToken = localStorage.getItem("spotie_access_token");
      const savedProfile = localStorage.getItem("spotie_customer");

      if (savedToken && savedProfile) {
        const parsed: CustomerProfile = JSON.parse(savedProfile);

        if (
          parsed.customer_id &&
          parsed.full_name &&
          parsed.email
        ) {
          setToken(savedToken);
          setProfile(parsed);
        } else {
          localStorage.removeItem("spotie_access_token");
          localStorage.removeItem("spotie_customer");
        }
      } else {
        localStorage.removeItem("spotie_access_token");
        localStorage.removeItem("spotie_customer");
      }
    } catch {
      localStorage.removeItem("spotie_access_token");
      localStorage.removeItem("spotie_customer");
    } finally {
      setAuthReady(true);
    }
  }, []);

  // Clear the current customer session
  const clearSession = useCallback(() => {
    localStorage.removeItem("spotie_access_token");
    localStorage.removeItem("spotie_customer");

    setToken(null);
    setProfile(null);
    setConversationId(null);
    setConversations([]);
    setMessages([welcomeMessage]);
    setInput("");
    setHistoryError("");
    setAuthError("");
  }, []);

  // Load product inventory from FastAPI
  useEffect(() => {
    let active = true;

    async function loadProducts() {
      try {
        const response = await fetch(`${API_BASE_URL}/products/`);

        if (!response.ok) {
          throw new Error("Unable to load products.");
        }

        const data: Product[] = await response.json();

        if (active) {
          setProducts(data);
          setProductsError("");
        }
      } catch {
        if (active) {
          setProductsError(
            "Could not load inventory. Check the backend connection."
          );
        }
      } finally {
        if (active) {
          setProductsLoading(false);
        }
      }
    }

    void loadProducts();

    return () => {
      active = false;
    };
  }, []);

  // Load customer-specific conversation history
  const loadConversations = useCallback(async () => {
    if (!token) {
      setConversations([]);
      return;
    }

    try {
      const response = await fetch(
        `${API_BASE_URL}/conversations/`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (response.status === 401) {
        clearSession();
        return;
      }

      if (!response.ok) {
        throw new Error("Could not load conversations.");
      }

      const data: Conversation[] = await response.json();

      setConversations(data);
      setHistoryError("");
    } catch (error) {
      console.error("Conversation history error:", error);
      setHistoryError("Could not load conversation history.");
    }
  }, [token, clearSession]);

  useEffect(() => {
    if (authReady && token) {
      void loadConversations();
    }
  }, [authReady, token, loadConversations]);

  // Scroll to the latest message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [messages, isSending]);

  // Register or log in a customer
  async function handleAuthSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setAuthError("");
    setAuthLoading(true);

    const isRegister = authMode === "register";

    const endpoint = isRegister
      ? "/auth/register"
      : "/auth/login";

    const payload = isRegister
      ? {
          full_name: authName.trim(),
          email: authEmail.trim().toLowerCase(),
          phone: authPhone.trim() || null,
          password: authPassword,
        }
      : {
          email: authEmail.trim().toLowerCase(),
          password: authPassword,
        };

    try {
      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(await getApiError(response));
      }

      const data: AuthResponse = await response.json();

      const customer: CustomerProfile = {
        customer_id: data.customer_id,
        full_name: data.full_name,
        email: data.email,
      };

      // Save the authentication session
      localStorage.setItem("spotie_access_token", data.access_token);
      localStorage.setItem("spotie_customer", JSON.stringify(customer));

      setToken(data.access_token);
      setProfile(customer);

      setConversationId(null);
      setMessages([welcomeMessage]);
      setInput("");
      setAuthPassword("");
      setAuthError("");
    } catch (error) {
      setAuthError(
        error instanceof Error
          ? error.message
          : "Authentication failed. Please try again."
      );
    } finally {
      setAuthLoading(false);
    }
  }

  // Start a fresh conversation
  function startNewChat() {
    if (isSending || historyLoading) return;

    setConversationId(null);
    setMessages([
      {
        ...welcomeMessage,
        id: `welcome-${Date.now()}`,
        content:
          "Hi! I'm Spotie. A new conversation has started. How can I help you today?",
      },
    ]);

    setInput("");
    setHistoryError("");
  }

  // Open an existing customer conversation
  async function openConversation(id: number) {
    if (!token || isSending || historyLoading) return;

    setHistoryLoading(true);
    setHistoryError("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/conversations/${id}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (response.status === 401) {
        clearSession();
        return;
      }

      if (!response.ok) {
        throw new Error(await getApiError(response));
      }

      const data: ConversationDetail = await response.json();

      setConversationId(data.id);

      setMessages(
        data.messages.map((message) => ({
          id: `message-${message.id}`,
          role: message.role,
          content: message.content,
        }))
      );

      setInput("");
    } catch (error) {
      console.error("Open conversation error:", error);
      setHistoryError("Could not open this conversation.");
    } finally {
      setHistoryLoading(false);
    }
  }

  // Send a message to Spotie using the authenticated API
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const message = input.trim();

    if (!message || !token || isSending || historyLoading) {
      return;
    }

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: message,
    };

    setMessages((current) => [...current, userMessage]);
    setInput("");
    setIsSending(true);

    try {
      const response = await fetch(`${API_BASE_URL}/chat/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          message,
          ...(conversationId !== null
            ? { conversation_id: conversationId }
            : {}),
        }),
      });

      if (response.status === 401) {
        clearSession();
        return;
      }

      if (!response.ok) {
        throw new Error(await getApiError(response));
      }

      const data: ChatResponse = await response.json();

      setConversationId(data.conversation_id);

      setMessages((current) => [
        ...current,
        {
          id: `assistant-${Date.now()}`,
          role: "assistant",
          content: data.reply,
        },
      ]);

      void loadConversations();
    } catch (error) {
      console.error("Spotie chat error:", error);

      setMessages((current) => [
        ...current,
        {
          id: `error-${Date.now()}`,
          role: "assistant",
          content:
            error instanceof Error
              ? error.message
              : "Spotie is temporarily unavailable. Please try again.",
        },
      ]);
    } finally {
      setIsSending(false);
    }
  }

  // Log out
  function handleLogout() {
    if (isSending) return;
    clearSession();
    setAuthMode("login");
    setAuthEmail("");
    setAuthPassword("");
  }

  function formatPrice(price: string | number) {
    const amount = Number(price);
    return Number.isFinite(amount) ? amount.toFixed(2) : String(price);
  }

  // Loading screen while restoring the session
  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#090e18] text-slate-300">
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-500 text-xl font-bold">
            S
          </div>
          <p className="text-sm text-slate-400">
            Loading Spotie...
          </p>
        </div>
      </div>
    );
  }

  // LOGIN AND REGISTRATION SCREEN
  if (!token || !profile) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#090e18] px-4 py-10 text-slate-100">
        <div className="w-full max-w-[440px]">

          <div className="mb-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500 text-2xl font-bold shadow-lg shadow-indigo-500/25">
              S
            </div>

            <h1 className="mt-5 text-2xl font-bold tracking-tight">
              Welcome to Spotie
            </h1>

            <p className="mt-2 text-sm text-slate-400">
              Your intelligent customer support assistant
            </p>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#0d1421] p-6 shadow-2xl shadow-black/20 sm:p-8">

            <div className="mb-6 grid grid-cols-2 rounded-xl bg-[#090e18] p-1">
              <button
                type="button"
                onClick={() => {
                  setAuthMode("login");
                  setAuthError("");
                }}
                className={`rounded-lg py-2.5 text-sm font-medium transition ${
                  authMode === "login"
                    ? "bg-indigo-500 text-white"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                Login
              </button>

              <button
                type="button"
                onClick={() => {
                  setAuthMode("register");
                  setAuthError("");
                }}
                className={`rounded-lg py-2.5 text-sm font-medium transition ${
                  authMode === "register"
                    ? "bg-indigo-500 text-white"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                Create account
              </button>
            </div>

            <div className="mb-6">
              <h2 className="text-lg font-semibold">
                {authMode === "login"
                  ? "Sign in to your account"
                  : "Create your Spotie account"}
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                {authMode === "login"
                  ? "Enter your details to continue."
                  : "Register to start using Spotie support."}
              </p>
            </div>

            <form
              onSubmit={handleAuthSubmit}
              className="space-y-4"
            >
              {authMode === "register" && (
                <>
                  <div>
                    <label className="mb-2 block text-xs font-medium text-slate-300">
                      Full name
                    </label>

                    <input
                      type="text"
                      value={authName}
                      onChange={(event) =>
                        setAuthName(event.target.value)
                      }
                      required
                      minLength={2}
                      maxLength={150}
                      autoComplete="name"
                      placeholder="Enter your full name"
                      className="w-full rounded-xl border border-white/10 bg-[#090e18] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-indigo-400/60"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-medium text-slate-300">
                      Phone number (optional)
                    </label>

                    <input
                      type="tel"
                      value={authPhone}
                      onChange={(event) =>
                        setAuthPhone(event.target.value)
                      }
                      maxLength={20}
                      autoComplete="tel"
                      placeholder="Enter your phone number"
                      className="w-full rounded-xl border border-white/10 bg-[#090e18] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-indigo-400/60"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="mb-2 block text-xs font-medium text-slate-300">
                  Email address
                </label>

                <input
                  type="email"
                  value={authEmail}
                  onChange={(event) =>
                    setAuthEmail(event.target.value)
                  }
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-white/10 bg-[#090e18] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-indigo-400/60"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium text-slate-300">
                  Password
                </label>

                <input
                  type="password"
                  value={authPassword}
                  onChange={(event) =>
                    setAuthPassword(event.target.value)
                  }
                  required
                  minLength={authMode === "register" ? 8 : 1}
                  maxLength={128}
                  autoComplete={
                    authMode === "register"
                      ? "new-password"
                      : "current-password"
                  }
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-white/10 bg-[#090e18] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-indigo-400/60"
                />
              </div>

              {authError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-400/20 bg-rose-400/[0.07] px-4 py-3 text-xs leading-5 text-rose-300"
                >
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="flex w-full items-center justify-center rounded-xl bg-indigo-500 px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {authLoading
                  ? "Please wait..."
                  : authMode === "login"
                    ? "Sign in"
                    : "Create account"}
              </button>
            </form>

            <p className="mt-6 text-center text-[11px] leading-5 text-slate-600">
              Your account is protected using secure password hashing
              and authentication tokens.
            </p>
          </div>

          <p className="mt-6 text-center text-xs text-slate-600">
            Powered by Spotie AI
          </p>
        </div>
      </main>
    );
  }

  // AUTHENTICATED SPOTIE DASHBOARD
  return (
    <div className="min-h-screen bg-[#090e18] text-slate-100">
      <div className="flex min-h-screen">

        {/* LEFT SIDEBAR */}
        <aside className="hidden w-[250px] shrink-0 flex-col border-r border-white/[0.07] bg-[#0d1421] lg:flex">

          <div className="flex h-[78px] items-center gap-3 border-b border-white/[0.07] px-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500 text-xl font-bold shadow-lg shadow-indigo-500/20">
              S
            </div>

            <div>
              <h1 className="text-base font-semibold tracking-wide">
                Support Hub
              </h1>

              <p className="text-[11px] text-slate-500">
                CUSTOMER SERVICE
              </p>
            </div>
          </div>

          <div className="px-4 py-6">
            <button
              onClick={startNewChat}
              disabled={isSending || historyLoading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-400 disabled:opacity-50"
            >
              <span className="text-lg">+</span>
              New conversation
            </button>
          </div>

          <div className="px-5">
            <p className="mb-3 text-[10px] font-semibold tracking-[0.18em] text-slate-500">
              WORKSPACE
            </p>

            <div className="flex items-center gap-3 rounded-xl border border-indigo-400/20 bg-indigo-500/10 px-3 py-3 text-sm text-indigo-300">
              <span className="text-lg">✦</span>
              <span className="font-medium">Spotie Assistant</span>
              <span className="ml-auto h-2 w-2 rounded-full bg-emerald-400" />
            </div>
          </div>

          {/* CUSTOMER-SPECIFIC HISTORY */}
          <div className="mt-8 px-4">
            <div className="mb-3 flex items-center justify-between px-1">
              <p className="text-[10px] font-semibold tracking-[0.18em] text-slate-500">
                RECENT CONVERSATIONS
              </p>

              {historyLoading && (
                <span className="text-[10px] text-slate-500">
                  Loading...
                </span>
              )}
            </div>

            <div className="max-h-[260px] space-y-1 overflow-y-auto">
              {historyError && (
                <p className="px-2 py-2 text-xs text-amber-300">
                  {historyError}
                </p>
              )}

              {!historyError && conversations.length === 0 && (
                <p className="px-2 py-3 text-xs text-slate-600">
                  No previous conversations
                </p>
              )}

              {conversations.map((conversation) => (
                <button
                  key={conversation.id}
                  type="button"
                  onClick={() =>
                    void openConversation(conversation.id)
                  }
                  disabled={isSending || historyLoading}
                  className={`w-full rounded-lg border px-3 py-3 text-left transition hover:bg-white/[0.05] disabled:opacity-50 ${
                    conversationId === conversation.id
                      ? "border-indigo-400/20 bg-indigo-500/10"
                      : "border-transparent"
                  }`}
                >
                  <p className="truncate text-xs font-medium text-slate-300">
                    {conversation.title}
                  </p>

                  <p className="mt-1 truncate text-[10px] text-slate-500">
                    {conversation.preview || "No messages yet"}
                  </p>
                </button>
              ))}
            </div>

            {historyError && (
              <button
                type="button"
                onClick={() => void loadConversations()}
                className="mt-2 px-2 text-xs text-indigo-300 hover:text-indigo-200"
              >
                Retry loading history
              </button>
            )}
          </div>

          <div className="mt-8 px-5">
            <p className="mb-3 text-[10px] font-semibold tracking-[0.18em] text-slate-500">
              DATA SOURCES
            </p>

            <div className="space-y-3">
              <div className="flex items-center gap-3 text-sm text-slate-400">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.05] text-emerald-400">
                  ◈
                </span>
                PostgreSQL
              </div>

              <div className="flex items-center gap-3 text-sm text-slate-400">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.05] text-indigo-400">
                  ✦
                </span>
                Spotie AI
              </div>

              <div className="flex items-center gap-3 text-sm text-slate-400">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.05] text-sky-400">
                  ⌘
                </span>
                FastAPI
              </div>
            </div>
          </div>

          {/* LOGGED-IN CUSTOMER */}
          <div className="mt-auto border-t border-white/[0.07] p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-400 to-purple-600 text-sm font-bold">
                {profile.full_name.charAt(0).toUpperCase()}
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {profile.full_name}
                </p>

                <p className="truncate text-xs text-slate-500">
                  {profile.email}
                </p>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                aria-label="Sign out"
                disabled={isSending}
                className="rounded-lg px-2 py-2 text-slate-400 transition hover:bg-white/[0.06] hover:text-white disabled:opacity-40"
              >
                ↪
              </button>
            </div>
          </div>
        </aside>

        {/* MAIN AREA */}
        <main className="flex min-w-0 flex-1 flex-col">

          {/* TOP HEADER */}
          <header className="flex min-h-[78px] items-center justify-between gap-3 border-b border-white/[0.07] px-5 sm:px-8">
            <div>
              <p className="text-xs text-slate-500">
                WORKSPACE / SPOTIE ASSISTANT
              </p>

              <h2 className="mt-1 text-lg font-semibold tracking-tight">
                Customer Support
              </h2>
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden items-center gap-2 rounded-full border border-emerald-400/15 bg-emerald-400/[0.07] px-3 py-2 text-xs text-emerald-300 sm:flex">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                Spotie support
              </div>

              <div className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.05] text-slate-300">
                {profile.full_name.charAt(0).toUpperCase()}
              </div>
            </div>
          </header>

          <div className="flex min-h-0 flex-1">

            {/* CHAT AREA */}
            <section className="flex min-w-0 flex-1 flex-col">

              <div className="border-b border-white/[0.06] px-5 py-4 sm:px-8">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/15 text-xl text-indigo-300">
                    ✦
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold">
                      Spotie Assistant
                    </h3>

                    <p className="mt-1 text-xs text-slate-500">
                      Product assistance and order tracking
                    </p>
                  </div>
                </div>
              </div>

              {/* MESSAGES */}
              <div className="flex-1 overflow-y-auto px-4 py-7 sm:px-8">
                <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">

                  <div className="mb-2 text-center">
                    <span className="rounded-full border border-white/[0.07] bg-white/[0.03] px-4 py-2 text-[11px] text-slate-500">
                      Conversation
                    </span>
                  </div>

                  {messages.map((message) => (
                    <div
                      key={message.id}
                      className={`flex items-start gap-3 ${
                        message.role === "user"
                          ? "justify-end"
                          : "justify-start"
                      }`}
                    >
                      {message.role === "assistant" && (
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-300">
                          ✦
                        </div>
                      )}

                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-3.5 text-sm leading-7 sm:max-w-[75%] ${
                          message.role === "user"
                            ? "rounded-tr-sm bg-indigo-600 text-white"
                            : "rounded-tl-sm border border-white/[0.07] bg-[#131d2d] text-slate-200"
                        }`}
                      >
                        {message.role === "assistant" ? (
                          <div className="chat-markdown">
                            <ReactMarkdown>
                              {message.content}
                            </ReactMarkdown>
                          </div>
                        ) : (
                          <p className="whitespace-pre-wrap">
                            {message.content}
                          </p>
                        )}
                      </div>

                      {message.role === "user" && (
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-700 text-xs font-semibold">
                          You
                        </div>
                      )}
                    </div>
                  ))}

                  {isSending && (
                    <div className="flex items-start gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-300">
                        ✦
                      </div>

                      <div className="rounded-2xl rounded-tl-sm border border-white/[0.07] bg-[#131d2d] px-5 py-4 text-sm text-slate-400">
                        Spotie is thinking
                        <span className="ml-2 inline-block animate-pulse">
                          •••
                        </span>
                      </div>
                    </div>
                  )}

                  <div ref={bottomRef} />
                </div>
              </div>

              {/* INPUT AREA */}
              <div className="border-t border-white/[0.07] bg-[#0b1220] px-4 py-5 sm:px-8">
                <div className="mx-auto max-w-3xl">

                  {messages.length <= 1 && !conversationId && (
                    <div className="mb-4 flex flex-wrap gap-2">
                      {quickPrompts.map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          onClick={() => setInput(prompt)}
                          className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-slate-400 transition hover:border-indigo-400/40 hover:bg-indigo-500/10 hover:text-indigo-300"
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  )}

                  <form onSubmit={handleSubmit}>
                    <div className="flex items-center gap-3 rounded-2xl border border-white/[0.10] bg-[#131d2d] p-2 pl-4 transition focus-within:border-indigo-400/50">
                      <input
                        type="text"
                        value={input}
                        onChange={(event) =>
                          setInput(event.target.value)
                        }
                        placeholder="Ask Spotie about products, prices or orders..."
                        disabled={isSending || historyLoading}
                        className="min-w-0 flex-1 bg-transparent py-3 text-sm text-white outline-none placeholder:text-slate-600 disabled:opacity-50"
                      />

                      <button
                        type="submit"
                        disabled={
                          !input.trim() ||
                          isSending ||
                          historyLoading
                        }
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-500 text-lg text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-40"
                        aria-label="Send message"
                      >
                        ↑
                      </button>
                    </div>
                  </form>

                  <p className="mt-3 text-center text-[10px] text-slate-600">
                    Spotie uses connected database tools to retrieve
                    product and order information.
                  </p>
                </div>
              </div>
            </section>

            {/* RIGHT PRODUCT PANEL */}
            <aside className="hidden w-[310px] shrink-0 flex-col border-l border-white/[0.07] bg-[#0d1421] xl:flex">

              <div className="border-b border-white/[0.07] px-5 py-5">
                <p className="text-[10px] font-semibold tracking-[0.18em] text-slate-500">
                  DATABASE OVERVIEW
                </p>

                <h3 className="mt-2 text-base font-semibold">
                  Product inventory
                </h3>

                <p className="mt-1 text-xs text-slate-500">
                  Live data from PostgreSQL
                </p>
              </div>

              <div className="p-5">

                <div className="rounded-2xl border border-indigo-400/15 bg-indigo-500/[0.08] p-4">
                  <p className="text-xs text-indigo-300">
                    Active products
                  </p>

                  <p className="mt-2 text-3xl font-semibold tracking-tight text-white">
                    {productsLoading ? "—" : products.length}
                  </p>

                  <p className="mt-1 text-[11px] text-slate-500">
                    Products returned by the API
                  </p>
                </div>

                <div className="mb-4 mt-7 flex items-center justify-between">
                  <h4 className="text-sm font-semibold">
                    Available products
                  </h4>

                  <span className="text-[10px] text-slate-500">
                    INVENTORY
                  </span>
                </div>

                {productsLoading && (
                  <p className="text-xs text-slate-500">
                    Loading products...
                  </p>
                )}

                {productsError && (
                  <div className="rounded-xl border border-amber-400/15 bg-amber-400/[0.05] p-3 text-xs leading-5 text-amber-200">
                    {productsError}
                  </div>
                )}

                {!productsLoading &&
                  !productsError &&
                  products.length === 0 && (
                    <p className="text-xs text-slate-500">
                      No active products found.
                    </p>
                  )}

                <div className="space-y-3">
                  {products.slice(0, 6).map((product) => (
                    <div
                      key={product.id}
                      className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-200">
                            {product.name}
                          </p>

                          <p className="mt-1 text-[10px] text-slate-500">
                            SKU: {product.sku}
                          </p>
                        </div>

                        <span
                          className={`shrink-0 rounded-full px-2 py-1 text-[9px] ${
                            product.stock_quantity > 0
                              ? "bg-emerald-400/10 text-emerald-300"
                              : "bg-rose-400/10 text-rose-300"
                          }`}
                        >
                          {product.stock_quantity > 0
                            ? "In stock"
                            : "Out"}
                        </span>
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-white/[0.06] pt-3">
                        <span className="text-xs text-slate-500">
                          Price
                        </span>

                        <span className="text-sm font-semibold text-white">
                          {formatPrice(product.price)}
                        </span>
                      </div>

                      <p className="mt-2 text-[10px] text-slate-500">
                        {product.stock_quantity} units available
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-auto border-t border-white/[0.07] p-5">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  Inventory API integration
                </div>

                <p className="mt-2 text-[10px] leading-5 text-slate-600">
                  Product details are loaded from your FastAPI backend.
                  Spotie uses database tools to answer customer questions.
                </p>
              </div>
            </aside>
          </div>
        </main>
      </div>
    </div>
  );
}
