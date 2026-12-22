const LOCALE = "en-IN";
const symbolOf = { INR: "₹", USD: "$" };

const number = (digits) => new Intl.NumberFormat(LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits });
const whole = number(0);
const two = number(2);

export const price = (value, currency) => (value == null ? "–" : `${value < 0 ? "−" : ""}${symbolOf[currency] ?? ""}${two.format(Math.abs(value))}`);
export const money = (value, currency = "INR") => `${value < 0 ? "−" : ""}${symbolOf[currency]}${whole.format(Math.abs(value))}`;
export const signedMoney = (value, currency) => `${value > 0 ? "+" : ""}${money(value, currency)}`;
export const count = (value) => whole.format(value);
export const decimal = (value, digits = 2) => (value == null ? "–" : number(digits).format(value).replace("-", "−"));

/** Percent with an explicit sign, so direction never depends on colour. */
export const percent = (value, digits = 2) => {
  if (value == null) return "–";
  const text = number(digits).format(Math.abs(value));
  if (Number(value.toFixed(digits)) === 0) return `${text}%`;
  return `${value > 0 ? "+" : "−"}${text}%`;
};

/** Large amounts the way they are said: lakh crore for rupees, trillions for dollars. */
export const large = (value, currency) => {
  if (value == null) return "–";
  if (currency === "USD") return value >= 1e12 ? `$${two.format(value / 1e12)} trillion` : `$${whole.format(value / 1e9)} billion`;
  return value >= 1e12 ? `₹${two.format(value / 1e12)} lakh crore` : `₹${whole.format(value / 1e7)} crore`;
};

const utc = (options) => new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", ...options });
const dayFormat = utc({ day: "numeric", month: "short", year: "numeric" });
const weekdayFormat = utc({ weekday: "long" });
const monthFormat = utc({ month: "long", year: "numeric" });

export const day = (value) => dayFormat.format(new Date(value));
export const weekday = (value) => weekdayFormat.format(new Date(value));
export const month = (value) => monthFormat.format(new Date(value));

export const ago = (iso, now = Date.now()) => {
  const minutes = Math.round((now - Date.parse(iso)) / 60_000);
  if (minutes < 60) return `${Math.max(minutes, 1)} min ago`;
  if (minutes < 1440) return `${Math.round(minutes / 60)} h ago`;
  return day(iso);
};
