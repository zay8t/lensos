import type { DiopterRange, LensRateCell, LensRateSheet, LensRateTable } from "@/core/pricing/types";

export const CSV_HEADERS = [
  "package_slug",
  "vision",
  "polarity",
  "sph_min",
  "sph_max",
  "cyl_min",
  "cyl_max",
  "price",
] as const;

export interface RateSheetCsvRow {
  rowNumber: number;
  packageSlug: string;
  vision: "single_vision" | "progressive";
  polarity: "minus" | "plus";
  sphMin: number;
  sphMax: number;
  cylMin: number;
  cylMax: number;
  price: LensRateCell;
}

export interface CsvValidationError {
  rowNumber: number;
  column?: string;
  message: string;
  raw?: string;
}

export interface CsvParseResult {
  ok: boolean;
  totalRows: number;
  validRows: RateSheetCsvRow[];
  errors: CsvValidationError[];
  summary: {
    packages: string[];
    singleVisionCount: number;
    progressiveCount: number;
    quoteCellCount: number;
    pricedCellCount: number;
  };
  /** Complete reconstructed rate sheet (present only when `ok === true`). */
  rateSheet: LensRateSheet | null;
}

/** RFC 4180-safe CSV line parser supporting quoted values and escaped double-quotes. */
function parseCsvLines(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  const normalized = csvText.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (normalized[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\n") {
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  if (inQuotes) {
    throw new Error("Malformed CSV: unclosed quotation mark.");
  }

  row.push(field.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
}

/** Escapes a CSV cell safely and mitigates spreadsheet formula injection on string fields. */
function escapeCsvCell(value: string | number): string {
  const str = String(value);
  const neutralized =
    typeof value === "string" && /^[=@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

/**
 * Exports any tenant LensRateSheet into a clean, round-trippable CSV table.
 * Preserves exact numeric values and `"NA"` special lab quote cells verbatim.
 */
export function exportRateSheetToCsv(rateSheet: LensRateSheet): string {
  const lines: string[] = [CSV_HEADERS.join(",")];

  const sortedKeys = Object.keys(rateSheet.tables).sort();
  for (const key of sortedKeys) {
    const sepIndex = key.lastIndexOf("__");
    if (sepIndex <= 0) continue;
    const packageSlug = key.slice(0, sepIndex);
    const shortVision = key.slice(sepIndex + 2);
    const vision = shortVision === "pr" ? "progressive" : "single_vision";
    const table = rateSheet.tables[key]!;

    const emitMatrix = (
      polarity: "minus" | "plus",
      sphRanges: readonly DiopterRange[],
      matrix: readonly (readonly LensRateCell[])[],
    ) => {
      sphRanges.forEach(([sphMin, sphMax], rIdx) => {
        const rowCells = matrix[rIdx] ?? [];
        rateSheet.cylRanges.forEach(([cylMin, cylMax], cIdx) => {
          const cell = rowCells[cIdx] ?? "NA";
          lines.push(
            [
              escapeCsvCell(packageSlug),
              vision,
              polarity,
              sphMin,
              sphMax,
              cylMin,
              cylMax,
              escapeCsvCell(cell),
            ].join(","),
          );
        });
      });
    };

    emitMatrix("minus", rateSheet.sphRanges, table.minus);
    emitMatrix(
      "plus",
      vision === "progressive" ? rateSheet.progressivePlusRanges : rateSheet.svPlusRanges,
      table.plus,
    );
  }

  return lines.join("\n") + "\n";
}

function rangeKey(min: number, max: number): string {
  return `${min}:${max}`;
}

function sortRanges(ranges: DiopterRange[]): DiopterRange[] {
  return [...ranges].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

function parseFiniteNumber(raw: string): number | null {
  if (!/^-?\d+(?:\.\d+)?$/.test(raw)) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

/**
 * Safely parses and validates an uploaded CSV rate sheet BEFORE any database write occurs.
 * Returns detailed per-row/per-column errors and NEVER partially constructs a rate sheet.
 */
export function parseAndValidateRateSheetCsv(
  csvText: string,
  options: {
    version: string;
    allowedPackageSlugs?: readonly string[];
    baseProgressiveRules?: LensRateSheet["progressiveRules"];
    maxRows?: number;
  },
): CsvParseResult {
  const maxRows = options.maxRows ?? 5000;
  const errors: CsvValidationError[] = [];
  const validRows: RateSheetCsvRow[] = [];

  let parsedRows: string[][];
  try {
    parsedRows = parseCsvLines(csvText);
  } catch (err) {
    return {
      ok: false,
      totalRows: 0,
      validRows: [],
      errors: [{ rowNumber: 1, message: err instanceof Error ? err.message : "Malformed CSV." }],
      summary: { packages: [], singleVisionCount: 0, progressiveCount: 0, quoteCellCount: 0, pricedCellCount: 0 },
      rateSheet: null,
    };
  }

  if (parsedRows.length < 2) {
    return {
      ok: false,
      totalRows: 0,
      validRows: [],
      errors: [{ rowNumber: 1, message: "CSV must include a header row and at least one pricing row." }],
      summary: { packages: [], singleVisionCount: 0, progressiveCount: 0, quoteCellCount: 0, pricedCellCount: 0 },
      rateSheet: null,
    };
  }

  if (parsedRows.length - 1 > maxRows) {
    return {
      ok: false,
      totalRows: parsedRows.length - 1,
      validRows: [],
      errors: [{ rowNumber: 1, message: `CSV exceeds maximum allowed row limit (${maxRows}).` }],
      summary: { packages: [], singleVisionCount: 0, progressiveCount: 0, quoteCellCount: 0, pricedCellCount: 0 },
      rateSheet: null,
    };
  }

  const header = parsedRows[0]!.map((h) => h.toLowerCase().trim());
  const colIndex = new Map<string, number>();
  header.forEach((h, i) => colIndex.set(h, i));

  for (const required of CSV_HEADERS) {
    if (!colIndex.has(required)) {
      errors.push({
        rowNumber: 1,
        column: required,
        message: `Missing required column "${required}".`,
      });
    }
  }
  if (errors.length > 0) {
    return {
      ok: false,
      totalRows: parsedRows.length - 1,
      validRows: [],
      errors,
      summary: { packages: [], singleVisionCount: 0, progressiveCount: 0, quoteCellCount: 0, pricedCellCount: 0 },
      rateSheet: null,
    };
  }

  const allowedSet = options.allowedPackageSlugs
    ? new Set(options.allowedPackageSlugs)
    : null;
  const seenCellKeys = new Set<string>();
  const packageSet = new Set<string>();
  let singleVisionCount = 0;
  let progressiveCount = 0;
  let quoteCellCount = 0;
  let pricedCellCount = 0;

  for (let i = 1; i < parsedRows.length; i++) {
    const line = parsedRows[i]!;
    const rowNumber = i + 1;
    const get = (name: (typeof CSV_HEADERS)[number]) => line[colIndex.get(name)!] ?? "";

    const packageSlug = get("package_slug").trim();
    const visionRaw = get("vision").toLowerCase().trim();
    const polarityRaw = get("polarity").toLowerCase().trim();
    const sphMinRaw = get("sph_min").trim();
    const sphMaxRaw = get("sph_max").trim();
    const cylMinRaw = get("cyl_min").trim();
    const cylMaxRaw = get("cyl_max").trim();
    const priceRaw = get("price").trim();

    let rowHasError = false;
    const fail = (column: string, message: string, raw?: string) => {
      rowHasError = true;
      errors.push({ rowNumber, column, message, raw });
    };

    if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(packageSlug)) {
      fail("package_slug", "Invalid package slug (use lowercase letters, numbers, hyphens).", packageSlug);
    } else if (allowedSet && !allowedSet.has(packageSlug)) {
      fail("package_slug", `Unknown package "${packageSlug}" for this store. Create the package first.`, packageSlug);
    }

    let vision: "single_vision" | "progressive" = "single_vision";
    if (visionRaw === "single_vision" || visionRaw === "sv") {
      vision = "single_vision";
    } else if (visionRaw === "progressive" || visionRaw === "pr") {
      vision = "progressive";
    } else {
      fail("vision", 'Must be "single_vision" or "progressive".', visionRaw);
    }

    let polarity: "minus" | "plus" = "minus";
    if (polarityRaw === "minus" || polarityRaw === "plus") {
      polarity = polarityRaw;
    } else {
      fail("polarity", 'Must be "minus" or "plus".', polarityRaw);
    }

    const sphMin = parseFiniteNumber(sphMinRaw);
    const sphMax = parseFiniteNumber(sphMaxRaw);
    const cylMin = parseFiniteNumber(cylMinRaw);
    const cylMax = parseFiniteNumber(cylMaxRaw);

    if (sphMin === null || sphMin < 0) fail("sph_min", "Must be a non-negative number (magnitude).", sphMinRaw);
    if (sphMax === null || sphMax < 0) fail("sph_max", "Must be a non-negative number (magnitude).", sphMaxRaw);
    if (sphMin !== null && sphMax !== null && sphMin > sphMax) {
      fail("sph_max", "sph_max must be greater than or equal to sph_min.", `${sphMinRaw}..${sphMaxRaw}`);
    }
    if (cylMin === null || cylMin < 0) fail("cyl_min", "Must be a non-negative number (magnitude).", cylMinRaw);
    if (cylMax === null || cylMax < 0) fail("cyl_max", "Must be a non-negative number (magnitude).", cylMaxRaw);
    if (cylMin !== null && cylMax !== null && cylMin > cylMax) {
      fail("cyl_max", "cyl_max must be greater than or equal to cyl_min.", `${cylMinRaw}..${cylMaxRaw}`);
    }

    let price: LensRateCell = "NA";
    if (priceRaw.toUpperCase() === "NA" || priceRaw.toUpperCase() === "QUOTE") {
      price = "NA";
    } else {
      const parsedPrice = parseFiniteNumber(priceRaw);
      if (parsedPrice === null || parsedPrice < 0) {
        fail("price", 'Must be a non-negative number or "NA" for special lab quote.', priceRaw);
      } else {
        price = parsedPrice;
      }
    }

    if (rowHasError) continue;

    const dupKey = `${packageSlug}|${vision}|${polarity}|${sphMin}|${sphMax}|${cylMin}|${cylMax}`;
    if (seenCellKeys.has(dupKey)) {
      errors.push({
        rowNumber,
        message: `Duplicate pricing cell for ${packageSlug} (${vision}, ${polarity}, SPH ${sphMin}-${sphMax}, CYL ${cylMin}-${cylMax}).`,
      });
      continue;
    }
    seenCellKeys.add(dupKey);

    packageSet.add(packageSlug);
    if (vision === "single_vision") singleVisionCount++;
    else progressiveCount++;
    if (price === "NA") quoteCellCount++;
    else pricedCellCount++;

    validRows.push({
      rowNumber,
      packageSlug,
      vision,
      polarity,
      sphMin: sphMin!,
      sphMax: sphMax!,
      cylMin: cylMin!,
      cylMax: cylMax!,
      price,
    });
  }

  const summary = {
    packages: [...packageSet].sort(),
    singleVisionCount,
    progressiveCount,
    quoteCellCount,
    pricedCellCount,
  };

  if (errors.length > 0 || validRows.length === 0) {
    return {
      ok: false,
      totalRows: parsedRows.length - 1,
      validRows,
      errors: errors.length > 0 ? errors : [{ rowNumber: 1, message: "No valid pricing rows found." }],
      summary,
      rateSheet: null,
    };
  }

  // Reconstruct canonical range axes and matrices.
  const minusSphMap = new Map<string, DiopterRange>();
  const svPlusSphMap = new Map<string, DiopterRange>();
  const prPlusSphMap = new Map<string, DiopterRange>();
  const cylMap = new Map<string, DiopterRange>();

  for (const r of validRows) {
    cylMap.set(rangeKey(r.cylMin, r.cylMax), [r.cylMin, r.cylMax]);
    if (r.polarity === "minus") {
      minusSphMap.set(rangeKey(r.sphMin, r.sphMax), [r.sphMin, r.sphMax]);
    } else if (r.vision === "single_vision") {
      svPlusSphMap.set(rangeKey(r.sphMin, r.sphMax), [r.sphMin, r.sphMax]);
    } else {
      prPlusSphMap.set(rangeKey(r.sphMin, r.sphMax), [r.sphMin, r.sphMax]);
    }
  }

  const sphRanges = sortRanges([...minusSphMap.values()]);
  const svPlusRanges = sortRanges([...svPlusSphMap.values()]);
  const progressivePlusRanges = sortRanges([...prPlusSphMap.values()]);
  const cylRanges = sortRanges([...cylMap.values()]);

  const cylIdx = new Map(cylRanges.map((r, i) => [rangeKey(r[0], r[1]), i]));
  const minusIdx = new Map(sphRanges.map((r, i) => [rangeKey(r[0], r[1]), i]));
  const svPlusIdx = new Map(svPlusRanges.map((r, i) => [rangeKey(r[0], r[1]), i]));
  const prPlusIdx = new Map(progressivePlusRanges.map((r, i) => [rangeKey(r[0], r[1]), i]));

  const tables: Record<string, { minus: LensRateCell[][]; plus: LensRateCell[][] }> = {};

  for (const r of validRows) {
    const key = `${r.packageSlug}__${r.vision === "progressive" ? "pr" : "sv"}`;
    if (!tables[key]) {
      const plusLen = r.vision === "progressive" ? progressivePlusRanges.length : svPlusRanges.length;
      tables[key] = {
        minus: sphRanges.map(() => cylRanges.map(() => "NA" as LensRateCell)),
        plus: Array.from({ length: plusLen }, () => cylRanges.map(() => "NA" as LensRateCell)),
      };
    }

    const col = cylIdx.get(rangeKey(r.cylMin, r.cylMax));
    const row =
      r.polarity === "minus"
        ? minusIdx.get(rangeKey(r.sphMin, r.sphMax))
        : r.vision === "single_vision"
          ? svPlusIdx.get(rangeKey(r.sphMin, r.sphMax))
          : prPlusIdx.get(rangeKey(r.sphMin, r.sphMax));

    if (row !== undefined && col !== undefined) {
      tables[key]![r.polarity][row]![col] = r.price;
    }
  }

  const finalTables: Record<string, LensRateTable> = tables;

  return {
    ok: true,
    totalRows: parsedRows.length - 1,
    validRows,
    errors: [],
    summary,
    rateSheet: {
      version: options.version,
      sphRanges,
      svPlusRanges,
      progressivePlusRanges,
      cylRanges,
      tables: finalTables,
      progressiveRules: options.baseProgressiveRules ?? {
        ultraThinOnlyBeyondSph: -8,
        ultraThinFromSph: -4.25,
        ultraThinPackageId: "sv-167-shmc",
        clearPackageId: "progressive-freeform",
      },
    },
  };
}
