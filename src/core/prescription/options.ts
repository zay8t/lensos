export const SPH_MINUS: readonly string[] = Array.from({ length: 64 }, (_, i) =>
  (-16.0 + i * 0.25).toFixed(2),
).reverse();

export const SPH_PLUS: readonly string[] = Array.from(
  { length: 64 },
  (_, i) => `+${(0.25 + i * 0.25).toFixed(2)}`,
);

export const SPH_ALL: readonly string[] = [...SPH_MINUS, "+0.00", ...SPH_PLUS];

export const CYL_MINUS: readonly string[] = Array.from({ length: 24 }, (_, i) =>
  (-6.0 + i * 0.25).toFixed(2),
).reverse();

export const CYL_PLUS: readonly string[] = Array.from(
  { length: 24 },
  (_, i) => `+${(0.25 + i * 0.25).toFixed(2)}`,
);

export const CYL_ALL: readonly string[] = [...CYL_MINUS, "+0.00", ...CYL_PLUS];

export const ADD_OPTIONS: readonly string[] = Array.from(
  { length: 12 },
  (_, i) => `+${(0.75 + i * 0.25).toFixed(2)}`,
);

export const AXIS_OPTIONS: readonly string[] = Array.from({ length: 180 }, (_, i) =>
  String(i + 1),
);

export function formatDiopter(value: string | number | null | undefined): string {
  const num = parseFloat(String(value ?? ""));
  if (Number.isNaN(num) || num === 0) return "+0.00";
  return num > 0 ? `+${num.toFixed(2)}` : num.toFixed(2);
}

export function toggleDiopterSign(value: string, sign: "+" | "-"): string {
  return `${sign}${Math.abs(parseFloat(value) || 0).toFixed(2)}`;
}

export function getDiopterSign(value: string): "+" | "-" {
  return String(value || "").trim().startsWith("-") ? "-" : "+";
}

export function parseDiopter(value: string | number | null | undefined): number {
  const parsed = parseFloat(String(value ?? ""));
  return Number.isNaN(parsed) ? 0 : parsed;
}
