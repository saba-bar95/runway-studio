import { describe, expect, it } from "vitest";
import {
  parseFinancialNumber,
  sanitizeNumericDraft,
} from "@/lib/numberInput";

describe("parseFinancialNumber", () => {
  it("parses formatted currency, percents, commas, and decimals", () => {
    expect(parseFinancialNumber("780,000")).toBe(780_000);
    expect(parseFinancialNumber("$42,500")).toBe(42_500);
    expect(parseFinancialNumber("₾12,300")).toBe(12_300);
    expect(parseFinancialNumber("9.5%")).toBe(9.5);
    expect(parseFinancialNumber("0")).toBe(0);
  });

  it("rejects empty, malformed, or disallowed negative values", () => {
    expect(parseFinancialNumber("")).toBeNull();
    expect(parseFinancialNumber("   ")).toBeNull();
    expect(parseFinancialNumber("-")).toBeNull();
    expect(parseFinancialNumber("12.3.4")).toBeNull();
    expect(parseFinancialNumber("-500", { allowNegative: false })).toBeNull();
    expect(parseFinancialNumber("-12.5", { allowNegative: true })).toBe(-12.5);
  });

  it("clamps to min and max bounds when provided", () => {
    expect(parseFinancialNumber("150", { min: 0, max: 100 })).toBe(100);
    expect(parseFinancialNumber("-80", { allowNegative: true, min: -50 })).toBe(
      -50
    );
  });
});

describe("sanitizeNumericDraft", () => {
  it("allows clearing to empty and prevents duplicate dots or stray minus signs", () => {
    expect(sanitizeNumericDraft("")).toBe("");
    expect(sanitizeNumericDraft("12.3.4")).toBe("12.34");
    expect(sanitizeNumericDraft("-15.5", { allowNegative: true })).toBe(
      "-15.5"
    );
    expect(sanitizeNumericDraft("-15.5", { allowNegative: false })).toBe(
      "15.5"
    );
    expect(sanitizeNumericDraft("12-3", { allowNegative: true })).toBe("123");
    expect(sanitizeNumericDraft("78.5", { allowDecimal: false })).toBe("785");
  });
});
