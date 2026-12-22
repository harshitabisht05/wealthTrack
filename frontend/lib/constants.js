import {
  ArrowLeftRight,
  BarChart3,
  BriefcaseBusiness,
  Compass,
  Fingerprint,
  Gauge,
  PieChart,
} from "lucide-react";

/**
 * Primary navigation items rendered in the workspace Sidebar.
 * `label` also serves as the active tab identifier in AppView.
 */
export const NAV_ITEMS = [
  { label: "Overview", icon: Gauge },
  { label: "Investments", icon: BriefcaseBusiness },
  { label: "Transactions", icon: ArrowLeftRight },
  { label: "Portfolio", icon: PieChart },
  { label: "Reports", icon: BarChart3 },
  { label: "Products", icon: Compass },
  { label: "Profile", icon: Fingerprint },
];

/**
 * Shared INR currency formatter for portfolio amounts.
 */
export const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/**
 * INR formatter that always shows paise (e.g. ₹10,000.00), used for
 * transaction amounts where the exact recorded value matters.
 */
export const moneyExact = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Formats a DATEONLY value ("YYYY-MM-DD") as DD/MM/YYYY (en-IN) without
 * timezone conversion, so a date never shifts by a day.
 */
export function formatDateIN(value) {
  if (!value) return "—";
  const [y, m, d] = String(value).slice(0, 10).split("-");
  if (!y || !m || !d) return "—";
  return `${d}/${m}/${y}`;
}

/**
 * Today's date as YYYY-MM-DD in the browser's local timezone.
 */
export function todayDateOnly() {
  return new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}

/**
 * Transaction rules mirrored from the backend validator
 * (backend/src/validators/transaction.validator.js).
 */
export const TRANSACTION_RULES = {
  minAmount: 1,
  remarksMaxLength: 500,
};

/**
 * Profile rules mirrored from the backend updateProfileSchema
 * (backend/src/validators/auth.validator.js).
 */
export const PROFILE_RULES = {
  nameMin: 2,
  nameMax: 100,
  namePattern: /^[a-zA-Z0-9 ]+$/,
  mobilePattern: /^[0-9]{10}$/,
  // Indian PAN, same rule as the backend: 5 letters, 4 digits, 1 letter.
  panPattern: /^[A-Z]{5}[0-9]{4}[A-Z]$/,
  panLength: 10,
};

// "ok" | "missing" (none saved, or not a valid PAN) | "unknown" (profile not loaded yet).
export function getPanStatus(profile) {
  if (!profile || !("pan_no" in profile)) return "unknown";
  return PROFILE_RULES.panPattern.test(profile.pan_no || "") ? "ok" : "missing";
}

export const ALLOCATION_COLORS = [
  "#168578",
  "#2F4454",
  "#D987A1",
  "#0284C7",
  "#D97706",
  "#7C3AED",
];
