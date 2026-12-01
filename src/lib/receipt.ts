/**
 * Receipt reading and splitting (F7), pure: no React, no Convex, no clock, no network.
 *
 * The model only reads a photo into `{merchant, total, currency, date}`.
 * `parseReceiptJson` is the gate between that answer and the app: anything
 * that is not a positive amount with a 3-letter currency comes back null, and
 * the sheet falls back to manual entry. The split itself is `splitEvenly`,
 * which is code, never the model.
 */

export type ReceiptRead = {
  merchant: string;
  /** whole cents, > 0 */
  totalCents: number;
  /** upper-case ISO 4217-shaped code, e.g. "USD" */
  currency: string;
  /** "YYYY-MM-DD" when the model gave a real calendar date */
  date?: string;
};

/** Largest total a receipt may claim: 100,000.00. A bigger number is a misread. */
export const MAX_RECEIPT_CENTS = 10_000_000;
export const MERCHANT_MAX = 60;

/** "$1,234.50", "84", 84.5, "84,00 EUR" -> cents, or null. Never throws. */
export function parseAmountToCents(input: unknown): number | null {
  let text: string;
  if (typeof input === "number") {
    if (!Number.isFinite(input)) return null;
    return centsOfNumber(input);
  } else if (typeof input === "string") {
    text = input.trim();
  } else return null;
  if (!text) return null;
  // keep digits and separators only
  let s = text.replace(/[^\d.,-]/g, "");
  if (!s || s.includes("-")) return null;
  const lastDot = s.lastIndexOf(".");
  const lastComma = s.lastIndexOf(",");
  if (lastDot >= 0 && lastComma >= 0) {
    // the later one is the decimal mark, the other groups thousands
    const dec = lastDot > lastComma ? "." : ",";
    const group = dec === "." ? "," : ".";
    s = s.split(group).join("");
    if (dec === ",") s = s.replace(",", ".");
  } else if (lastComma >= 0) {
    // "84,00" decimal comma; "1,234" grouped thousands
    const after = s.length - lastComma - 1;
    s = after === 3 && s.indexOf(",") === lastComma && lastComma > 0 ? s.replace(",", "") : s.replace(/,/g, ".");
  } else if (lastDot >= 0) {
    const after = s.length - lastDot - 1;
    if (after === 3 && s.indexOf(".") !== lastDot) s = s.replace(/\./g, "");
  }
  if ((s.match(/\./g)?.length ?? 0) > 1) return null;
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return centsOfNumber(n);
}

function centsOfNumber(n: number): number | null {
  if (!(n > 0)) return null;
  const cents = Math.round(n * 100);
  return cents >= 1 && cents <= MAX_RECEIPT_CENTS ? cents : null;
}

function validDate(s: unknown): string | undefined {
  if (typeof s !== "string") return undefined;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s.trim());
  if (!m) return undefined;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (y < 1990 || y > 2100 || mo < 1 || mo > 12 || d < 1) return undefined;
  const days = [31, y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (d > days[mo - 1]) return undefined;
  return `${m[1]}-${m[2]}-${m[3]}`;
}

/** One line of plain text: control characters out, spaces collapsed, cut to `max`. */
export function cleanLine(input: unknown, max: number): string {
  if (typeof input !== "string") return "";
  // eslint-disable-next-line no-control-regex
  return input.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max).trim();
}

/** Validates the model's answer (a JSON string or an already parsed object). Null for anything unusable; never throws. */
export function parseReceiptJson(raw: unknown): ReceiptRead | null {
  try {
    let value: unknown = raw;
    if (typeof raw === "string") {
      const text = raw.trim();
      const start = text.indexOf("{");
      const end = text.lastIndexOf("}");
      if (start < 0 || end <= start) return null;
      value = JSON.parse(text.slice(start, end + 1));
    }
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const o = value as Record<string, unknown>;
    const totalCents = parseAmountToCents(o.total);
    if (totalCents === null) return null;
    const currency = typeof o.currency === "string" ? o.currency.trim().toUpperCase() : "";
    if (!/^[A-Z]{3}$/.test(currency)) return null;
    const merchant = cleanLine(o.merchant, MERCHANT_MAX) || "receipt";
    const date = validDate(o.date);
    return date ? { merchant, totalCents, currency, date } : { merchant, totalCents, currency };
  } catch {
    return null;
  }
}

/**
 * `totalCents` shared between `n` people: the shares sum to the total exactly
 * and differ by at most one cent (the first `total % n` people carry the extra
 * cent). Bad input (non-integer or non-positive total, n < 1) gives [].
 */
export function splitEvenly(totalCents: number, n: number): number[] {
  if (!Number.isInteger(totalCents) || !Number.isInteger(n) || totalCents < 0 || n < 1) return [];
  const base = Math.floor(totalCents / n);
  const extra = totalCents - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < extra ? 1 : 0));
}

const SYMBOL: Record<string, string> = { USD: "$", EUR: "€", GBP: "£", CAD: "$", AUD: "$", JPY: "¥", INR: "₹" };

/** 8400 -> "$84.00"; other currencies get their symbol or the code ("CHF 84.00"). */
export function formatCents(cents: number, currency = "USD"): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(Math.round(cents));
  const text = `${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
  const symbol = SYMBOL[currency];
  return symbol ? `${sign}${symbol}${text}` : `${sign}${currency} ${text}`;
}

/** The line a split card shows: "$84.00 at pizza palace · $21.00 each" ("from $21.00" when shares differ). */
export function splitLine(read: Pick<ReceiptRead, "merchant" | "totalCents" | "currency">, shares: number[]): string {
  const total = formatCents(read.totalCents, read.currency);
  const where = read.merchant.toLowerCase();
  if (!shares.length) return `${total} at ${where}`;
  const lo = Math.min(...shares);
  const hi = Math.max(...shares);
  const each = lo === hi ? `${formatCents(lo, read.currency)} each` : `${formatCents(lo, read.currency)}–${formatCents(hi, read.currency)} each`;
  return `${total} at ${where} · ${each}`;
}
