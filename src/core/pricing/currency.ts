export interface CurrencyDefinition {
  code: string;
  symbol: string;
  label: string;
  /** Default Intl locale used when tenant does not override it. */
  defaultLocale: string;
  /** Number of decimal digits displayed for whole/standard amounts. */
  maximumFractionDigits: number;
  minimumFractionDigits: number;
}

export const SUPPORTED_CURRENCIES: Readonly<Record<string, CurrencyDefinition>> = {
  PKR: {
    code: "PKR",
    symbol: "Rs.",
    label: "Pakistani Rupee",
    defaultLocale: "en-PK",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  },
  USD: {
    code: "USD",
    symbol: "$",
    label: "US Dollar",
    defaultLocale: "en-US",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  },
  EUR: {
    code: "EUR",
    symbol: "€",
    label: "Euro",
    defaultLocale: "en-IE",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  },
  GBP: {
    code: "GBP",
    symbol: "£",
    label: "British Pound",
    defaultLocale: "en-GB",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  },
  AED: {
    code: "AED",
    symbol: "AED",
    label: "UAE Dirham",
    defaultLocale: "en-AE",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  },
  CAD: {
    code: "CAD",
    symbol: "CA$",
    label: "Canadian Dollar",
    defaultLocale: "en-CA",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  },
  AUD: {
    code: "AUD",
    symbol: "A$",
    label: "Australian Dollar",
    defaultLocale: "en-AU",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  },
};

export interface FormatCurrencyOptions {
  currency: string;
  locale?: string;
  /** Use integer display for zero-decimal style prices (e.g. PKR). Defaults based on currency definition. */
  roundWhole?: boolean;
}

/**
 * Formats a numeric price for any ISO 4217 currency code.
 * Never invents or converts prices — formats the exact amount provided by the tenant rate sheet.
 */
export function formatCurrency(amount: number, options: FormatCurrencyOptions): string {
  if (!Number.isFinite(amount)) {
    return formatCurrency(0, options);
  }
  const code = options.currency.toUpperCase();
  const known = SUPPORTED_CURRENCIES[code];
  const locale = options.locale ?? known?.defaultLocale ?? "en-US";
  const isWhole = options.roundWhole ?? (known ? known.maximumFractionDigits === 0 : false);
  const value = isWhole ? Math.round(amount) : amount;

  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: code,
      minimumFractionDigits: isWhole ? 0 : (known?.minimumFractionDigits ?? 2),
      maximumFractionDigits: isWhole ? 0 : (known?.maximumFractionDigits ?? 2),
    }).format(value);
  } catch {
    return `${code} ${value.toLocaleString(locale)}`;
  }
}

/** Formats an amount strictly in minor units (2 decimal places), throwing on invalid inputs. */
export function formatMinorUnits(amount: number): string {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error("Invalid lens charge.");
  }
  const minor = Math.round(amount * 100);
  if (Math.abs(minor / 100 - amount) > 1e-7) {
    throw new Error("Lens charge is not representable in currency minor units.");
  }
  return (minor / 100).toFixed(2);
}
