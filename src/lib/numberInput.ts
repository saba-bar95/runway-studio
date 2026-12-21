export interface ParseNumberOptions {
  allowNegative?: boolean;
  allowDecimal?: boolean;
  min?: number;
  max?: number;
}

/**
 * Parses a user-typed financial string (allowing commas, spaces, currency symbols, % signs).
 * Returns null if the input is empty or not a valid finite number.
 */
export function parseFinancialNumber(
  raw: string,
  options: ParseNumberOptions = {}
): number | null {
  const {
    allowNegative = false,
    allowDecimal = true,
    min,
    max,
  } = options;

  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Strip currency symbols, percent signs, commas, and whitespace
  const stripped = trimmed.replace(/[$€₾%,\s]/g, "");
  if (!stripped) return null;

  // Validate strict numeric shape (no multiple dots, no stray minus signs)
  const pattern = allowNegative
    ? allowDecimal
      ? /^-?\d*(\.\d+)?$/
      : /^-?\d+$/
    : allowDecimal
      ? /^\d*(\.\d+)?$/
      : /^\d+$/;

  if (!pattern.test(stripped) || stripped === "-" || stripped === "." || stripped === "-.") {
    return null;
  }

  const parsed = Number(stripped);
  if (!Number.isFinite(parsed)) return null;
  if (!allowNegative && parsed < 0) return null;

  let clamped = parsed;
  if (min !== undefined && clamped < min) clamped = min;
  if (max !== undefined && clamped > max) clamped = max;

  return clamped;
}

/**
 * Filters raw keystroke input for a numeric text field so users can smoothly
 * backspace to empty, type negative signs, or type partial decimals like "9."
 * without getting trapped by leading zeros.
 */
export function sanitizeNumericDraft(
  raw: string,
  options: { allowNegative?: boolean; allowDecimal?: boolean } = {}
): string {
  const { allowNegative = false, allowDecimal = true } = options;
  let out = "";
  let hasDot = false;

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch >= "0" && ch <= "9") {
      out += ch;
    } else if (ch === "-" && allowNegative && out.length === 0) {
      out += ch;
    } else if (ch === "." && allowDecimal && !hasDot) {
      hasDot = true;
      out += ch;
    } else if (ch === "," || ch === " ") {
      // Allow user to paste formatted numbers like "780,000"
      out += ch;
    }
  }
  return out;
}
