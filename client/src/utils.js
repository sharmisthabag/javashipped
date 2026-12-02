// Small shared helpers used by several pages.

// A drink is "low stock" when 5 or fewer cups are left (but not zero).
export const LOW_STOCK_LIMIT = 5;

export function isLowStock(drink) {
  return drink.stock > 0 && drink.stock <= LOW_STOCK_LIMIT;
}

// Category comes from the database. Older data without a category
// falls back to "Cold" if the name contains "Cold", otherwise "Hot".
export function getCategory(drink) {
  if (drink.category) return drink.category;
  return /cold|iced/i.test(drink.name) ? "Cold" : "Hot";
}

export const STATUS_STEPS = ["Received", "Being Prepared", "Delivered"];

// Remember the customer's mobile number on this device so the Track page
// can show their orders without typing it again.
const MOBILE_KEY = "javashipped_mobile";
export function getSavedMobile() {
  try { return localStorage.getItem(MOBILE_KEY) || ""; } catch { return ""; }
}
export function saveMobile(mobile) {
  try { localStorage.setItem(MOBILE_KEY, mobile); } catch { /* storage unavailable */ }
}
