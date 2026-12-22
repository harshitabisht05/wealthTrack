const API_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api"
).replace(/\/$/, "");

let unauthorizedHandler = null;
let handlingUnauthorized = false;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = typeof handler === "function" ? handler : null;
}

export function resetUnauthorizedState() {
  handlingUnauthorized = false;
}

export class ApiError extends Error {
  constructor(message, status, payload) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.payload = payload;
  }
}

export function requestPasswordReset(email) {
  return api("/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export function resetPassword(payload) {
  return api("/reset-password", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function api(path, { token, skipAuthRedirect = false, ...options } = {}) {
  if (!API_URL) throw new Error("Backend URL is not configured. Copy .env.example to .env.local and set NEXT_PUBLIC_API_URL.");
  let response;
  try {
    response = await fetch(`${API_URL}${path}`,
      {
        ...options,
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options.headers }
      });
  } catch {
    throw new Error("Could not reach the WealthTrack API. Check that the backend is running and the URL is correct.");
  }

  const type = response.headers.get("content-type") || "";
  const payload = type.includes("application/json") ? await response.json() : null;

  if (!response.ok) {
    if (response.status === 401 && !skipAuthRedirect && token && unauthorizedHandler) {
      if (!handlingUnauthorized) {
        handlingUnauthorized = true;
        unauthorizedHandler();
      }
    }
    const details = payload?.errors?.join(" ");
    throw new ApiError(details || payload?.message || "The request could not be completed.", response.status, payload);
  }
  return payload;
}

export function fetchDashboard(token) {
  return api("/dashboard", { token });
}

export function fetchPortfolio(token) {
  return api("/portfolio", { token });
}

/**
 * PUT /profile — update the signed-in user's own name and/or mobile.
 * payload: { name?, mobile? }
 */
export function updateProfile(token, payload) {
  return api("/profile", {
    token,
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

/**
 * GET /reports/products — product-wise report; optional { from, to } on investment_date.
 */
export function fetchProductReport(token, { from, to } = {}) {
  const query = new URLSearchParams();
  if (from) query.set("from", from);
  if (to) query.set("to", to);
  const qs = query.toString();
  return api(`/reports/products${qs ? `?${qs}` : ""}`, { token });
}

/**
 * POST /transactions — record an INVEST or WITHDRAW against an investment.
 * payload: { investment_id, type, amount, transaction_date, remarks? }
 */
export function createTransaction(token, payload) {
  return api("/transactions", {
    token,
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/**
 * GET /transactions — the user's transaction history.
 * params: { type?, from?, to?, investmentId?, page?, limit? } — empty values are omitted.
 */
export function fetchTransactions(token, params = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      query.set(key, String(value));
    }
  }
  const qs = query.toString();
  return api(`/transactions${qs ? `?${qs}` : ""}`, { token });
}
