// All calls to the Express backend live here.
// The backend address comes from the VITE_API_URL environment variable (see .env.example).
const BASE_URL = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");
const API = `${BASE_URL}/api`;

// The staff login token is kept in sessionStorage: it is sent only in the Authorization
// header of staff requests and disappears when the browser tab is closed.
const TOKEN_KEY = "javashipped_staff_token";
export const tokenStore = {
  get: () => {
    try { return sessionStorage.getItem(TOKEN_KEY); } catch { return null; }
  },
  set: (token) => {
    try { sessionStorage.setItem(TOKEN_KEY, token); } catch { /* storage unavailable */ }
  },
  clear: () => {
    try { sessionStorage.removeItem(TOKEN_KEY); } catch { /* storage unavailable */ }
  },
};

export const LOGOUT_EVENT = "javashipped:logout";

async function request(path, { auth = false, ...options } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (auth) {
    const token = tokenStore.get();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let res;
  try {
    res = await fetch(API + path, { ...options, headers });
  } catch {
    throw new Error("Could not reach the server. Is the backend running?");
  }

  let data = null;
  try { data = await res.json(); } catch { /* empty or non-JSON reply */ }

  if (!res.ok) {
    // The login expired or is no longer valid: sign out everywhere.
    if (auth && res.status === 401) {
      tokenStore.clear();
      window.dispatchEvent(new Event(LOGOUT_EVENT));
    }
    const error = new Error(data?.message || "Request failed");
    error.status = res.status;
    throw error;
  }
  return data;
}

const json = (method, body) => ({ method, body: JSON.stringify(body) });

// ---- Public (customers) ----
export const getDrinks = () => request("/drinks");
export const getAnalytics = () => request("/analytics");
export const placeOrder = (order) => request("/orders", json("POST", order));
export const getCustomerOrders = (mobile) => request(`/orders/customer/${encodeURIComponent(mobile)}`);
export const cancelOrder = (orderId) => request(`/orders/${encodeURIComponent(orderId)}`, { method: "DELETE" });

// ---- Staff login ----
export const registerStaff = (details) => request("/auth/register", json("POST", details));
export const loginStaff = (email, password) => request("/auth/login", json("POST", { email, password }));
export const getMe = () => request("/auth/me", { auth: true });

// ---- Staff only (send the login token) ----
export const getOrders = () => request("/orders", { auth: true });
export const updateStatus = (orderId, status) =>
  request(`/orders/${encodeURIComponent(orderId)}/status`, { auth: true, ...json("PATCH", { status }) });
export const createDrink = (drink) => request("/drinks", { auth: true, ...json("POST", drink) });
export const updateDrink = (id, changes) => request(`/drinks/${id}`, { auth: true, ...json("PUT", changes) });
export const deleteDrink = (id) => request(`/drinks/${id}`, { auth: true, method: "DELETE" });
