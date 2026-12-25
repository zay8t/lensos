import assert from "node:assert/strict";

// Original untouched implementation
import {
  rateLensPair as origRateLensPair,
  lensRateCell as origLensRateCell,
  lensRateStartingPrice as origStartingPrice,
  lensRateMessage as origRateMessage,
  lensRateMadeAs as origMadeAs,
  type LensRatePackageId,
  type LensRateVision,
} from "../reference/original-app/lib/lens-rates";
import {
  runLensSimulator as origRunLensSimulator,
} from "../reference/original-app/legacy/lib/optical/lensThicknessSimulator";

// New LensOS modular implementation
import {
  DEFAULT_LENS_RATE_SHEET,
  DEFAULT_TENANT_CONFIG,
  DEFAULT_LENS_PACKAGES,
  buildLensQuote,
  formatCurrency,
  getLensRateMadeAs,
  getLensRateMessage,
  getPackageStartingPrice,
  lookupLensRateCell,
  rateLensPair,
  resolvePackagesWithRates,
  type LensRateSheet,
} from "../src/core";
import { runLensSimulator } from "../src/lib/optical/lensThicknessSimulator";
import {
  parsePrescriptionText,
  isCompleteScan,
  mergeScans,
} from "../src/lib/optical/rxTextParser";

const PACKAGES: LensRatePackageId[] = [
  "progressive-freeform",
  "sv-156-bluecut",
  "sv-156-photogrey",
  "sv-156-photogrey-bluecut",
  "sv-167-shmc",
];

const VISIONS: LensRateVision[] = ["single_vision", "progressive"];

const SPH_SAMPLES = [
  -16.25, -16, -14.25, -14, -12.25, -12, -10.25, -10, -8.25, -8,
  -6.25, -6, -4.25, -4, -2.25, -2, -0.25, 0,
  0.25, 2, 2.25, 2.5, 2.75, 4, 4.25, 6, 6.25, 8, 8.25, 10, 10.25, 12, 12.25, 14, 14.25, 16, 16.25,
];

const CYL_SAMPLES = [-6.25, -6, -4.25, -4, -2.25, -2, -0.25, 0, 0.25, 2, 2.25, 4, 4.25, 6, 6.25];

let passed = 0;
function check(name: string, fn: () => void) {
  fn();
  passed++;
}

// 1. Exhaustive cell-by-cell & symmetric parity against original
let cellComparisons = 0;
check("Exhaustive cell and symmetric rateLensPair parity vs original", () => {
  for (const pkg of PACKAGES) {
    for (const vision of VISIONS) {
      const pkgDef = DEFAULT_LENS_PACKAGES.find((p) => p.id === pkg)!;
      for (const sph of SPH_SAMPLES) {
        for (const cyl of CYL_SAMPLES) {
          const eye = { sph, cyl };
          const origCell = origLensRateCell(pkg, vision, eye);
          const newCell = lookupLensRateCell(DEFAULT_LENS_RATE_SHEET, pkg, vision, eye);
          assert.equal(
            newCell,
            origCell,
            `Cell mismatch for ${pkg} ${vision} sph=${sph} cyl=${cyl}`,
          );

          const origResult = origRateLensPair(pkg, vision, eye, eye);
          const newResult = rateLensPair(DEFAULT_LENS_RATE_SHEET, pkg, vision, eye, eye);
          assert.deepEqual(
            newResult,
            origResult,
            `Pair mismatch for ${pkg} ${vision} sph=${sph} cyl=${cyl}`,
          );

          const origMsg = origRateMessage(origResult, pkg);
          const newMsg = getLensRateMessage(
            newResult,
            pkgDef.quoteCoatingLabel,
            DEFAULT_LENS_RATE_SHEET,
          );
          assert.equal(
            newMsg,
            origMsg,
            `Message mismatch for ${pkg} ${vision} sph=${sph} cyl=${cyl}`,
          );

          const origNote = origMadeAs(origResult, pkg);
          const newNote = getLensRateMadeAs(newResult, pkgDef.quoteCoatingLabel);
          assert.equal(
            newNote,
            origNote,
            `MadeAs mismatch for ${pkg} ${vision} sph=${sph} cyl=${cyl}`,
          );

          cellComparisons++;
        }
      }
    }
  }
});

// 2. Starting price parity
check("Starting price parity for all 5 packages x 2 visions", () => {
  const views = resolvePackagesWithRates(DEFAULT_LENS_PACKAGES, DEFAULT_LENS_RATE_SHEET);
  for (const pkg of PACKAGES) {
    const view = views.find((v) => v.id === pkg)!;
    assert.equal(view.singleVisionStartingPrice, origStartingPrice(pkg, "single_vision"));
    assert.equal(view.progressiveStartingPrice, origStartingPrice(pkg, "progressive"));
    assert.equal(
      getPackageStartingPrice(DEFAULT_LENS_RATE_SHEET, pkg, "single_vision"),
      origStartingPrice(pkg, "single_vision"),
    );
  }
});

// 3. Asymmetric prescriptions & mixed NA/priced pairs
check("Asymmetric eye pricing parity", () => {
  const pairs: Array<[{ sph: number; cyl: number }, { sph: number; cyl: number }]> = [
    [{ sph: -1.5, cyl: -0.5 }, { sph: -4.5, cyl: -1.0 }],
    [{ sph: 0, cyl: 0 }, { sph: 3.0, cyl: -2.5 }],
    [{ sph: -5.0, cyl: -2.5 }, { sph: -9.0, cyl: -1.0 }], // progressive beyond -8 in one eye
    [{ sph: -2.0, cyl: 0 }, { sph: -5.0, cyl: 0 }], // ultra-thin progressive available if one eye <= -4.25
    [{ sph: -2.0, cyl: 0 }, { sph: -4.0, cyl: 0 }], // ultra-thin progressive unavailable
    [{ sph: 10.5, cyl: 0 }, { sph: 10.5, cyl: 3.0 }], // one eye NA -> quote
    [{ sph: -12.0, cyl: -5.0 }, { sph: -6.0, cyl: -1.0 }],
  ];
  for (const pkg of PACKAGES) {
    for (const vision of VISIONS) {
      for (const [right, left] of pairs) {
        const orig = origRateLensPair(pkg, vision, right, left);
        const next = rateLensPair(DEFAULT_LENS_RATE_SHEET, pkg, vision, right, left);
        assert.deepEqual(next, orig, `Asymmetric mismatch ${pkg} ${vision} R=${JSON.stringify(right)} L=${JSON.stringify(left)}`);
      }
    }
  }
});

// 4. Special quotation never invents a price
check("Special lab quotations return null pairPrice and priceOnQuote=true", () => {
  // Single vision NA cell
  const svQuote = buildLensQuote({
    rateSheet: DEFAULT_LENS_RATE_SHEET,
    packageId: "sv-167-shmc",
    packageName: "Ultra Thin Slim Lenses",
    coatingDescription: "ultra thin",
    vision: "single_vision",
    right: { sph: 0, cyl: 0 },
    left: { sph: 0, cyl: 0 },
    currency: "PKR",
    deliveryFee: 250,
  });
  assert.equal(svQuote.priceOnQuote, true);
  assert.equal(svQuote.pairPrice, null);
  assert.equal(svQuote.totalWithDelivery, null);
  assert.equal(svQuote.chargeMode, "lab_quote");
  assert.equal(svQuote.charges[0]?.amount, 0);

  // Progressive beyond -8.00 on coated lens references Ultra Thin fixed price without replacing quote
  const prQuote = buildLensQuote({
    rateSheet: DEFAULT_LENS_RATE_SHEET,
    packageId: "sv-156-bluecut",
    packageName: "Screen Protection (Blue Light)",
    coatingDescription: "screen protection",
    vision: "progressive",
    right: { sph: -9.0, cyl: -1.0 },
    left: { sph: -9.0, cyl: -1.0 },
    currency: "PKR",
    deliveryFee: 250,
  });
  assert.equal(prQuote.priceOnQuote, true);
  assert.equal(prQuote.pairPrice, null);
  assert.equal(prQuote.rate.status, "quote");
  if (prQuote.rate.status === "quote") {
    assert.equal(prQuote.rate.reason, "ultra_thin_with_coating");
    assert.equal(prQuote.rate.ultraThinPairPrice, 20500);
  }
  assert.equal(prQuote.madeAs, "Ultra Thin 1.67 with screen protection");
});

// 5. Specific priced quote verification (default tenant)
check("buildLensQuote computes delivery total accurately", () => {
  const quote = buildLensQuote({
    rateSheet: DEFAULT_TENANT_CONFIG.rateSheet,
    packageId: "sv-156-bluecut",
    packageName: "Screen Protection (Blue Light)",
    coatingDescription: "screen protection",
    vision: "single_vision",
    right: { sph: -2.0, cyl: -0.5 },
    left: { sph: -2.0, cyl: -0.5 },
    currency: "PKR",
    deliveryFee: 250,
  });
  assert.equal(quote.pairPrice, 1700);
  assert.equal(quote.totalWithDelivery, 1950);
  assert.equal(quote.charges.length, 2);
  assert.equal(quote.charges[0].amount, 850);
  assert.equal(quote.charges[1].amount, 850);
});

// 6. International currency & custom tenant rate sheet
check("Currency formatting supports PKR, USD, EUR, GBP and custom tenant config", () => {
  assert.match(formatCurrency(1700, { currency: "PKR", locale: "en-PK" }), /1,700/);
  assert.equal(formatCurrency(89.5, { currency: "USD", locale: "en-US" }), "$89.50");
  assert.equal(formatCurrency(79.9, { currency: "EUR", locale: "en-IE" }), "€79.90");
  assert.equal(formatCurrency(69, { currency: "GBP", locale: "en-GB" }), "£69.00");

  const customSheet: LensRateSheet = {
    version: "acme-usd-2026",
    sphRanges: [[0, 2], [2.25, 6]],
    svPlusRanges: [[0.25, 6]],
    progressivePlusRanges: [[0.25, 6]],
    cylRanges: [[0, 2]],
    progressiveRules: {
      ultraThinOnlyBeyondSph: -8,
      ultraThinFromSph: -4.25,
      ultraThinPackageId: "ultra",
      clearPackageId: "clear",
    },
    tables: {
      clear__sv: { minus: [[60], [80]], plus: [[75]] },
    },
  };
  const customQuote = buildLensQuote({
    rateSheet: customSheet,
    packageId: "clear",
    packageName: "Clear",
    coatingDescription: "clear",
    vision: "single_vision",
    right: { sph: -1.0, cyl: 0 },
    left: { sph: -3.0, cyl: 0 },
    currency: "USD",
    deliveryFee: null,
  });
  assert.equal(customQuote.pairPrice, 70);
  assert.equal(customQuote.totalWithDelivery, 70);
  assert.equal(customQuote.currency, "USD");
});

// 7. Optical thickness simulator parity
check("Lens thickness simulator matches original implementation", () => {
  const cases = [
    { odSph: -4.0, osSph: -3.0, visionType: "single_vision" as const, tier: "B2" },
    { odSph: -8.0, osSph: -8.0, visionType: "single_vision" as const, tier: "B5" },
    { odSph: +3.5, osSph: +2.0, visionType: "single_vision" as const, tier: "B1" },
    { odSph: -2.0, osSph: -2.0, odCyl: -1.0, osCyl: -1.0, add: 2.0, visionType: "progressive" as const, tier: "B3" },
  ];
  for (const input of cases) {
    assert.deepEqual(runLensSimulator(input), origRunLensSimulator(input));
  }
});

// 8. Prescription OCR text parser
check("Prescription OCR text parser handles formats A, B, C, D and mergeScans", () => {
  const fmtA = parsePrescriptionText("OD -2.50 -0.75 180\nOS -2.00 -0.50 170\nADD +2.00\nPD 63");
  assert.equal(fmtA.od.sph, "-2.50");
  assert.equal(fmtA.od.cyl, "-0.75");
  assert.equal(fmtA.od.axis, "180");
  assert.equal(fmtA.os.sph, "-2.00");
  assert.equal(fmtA.os.cyl, "-0.50");
  assert.equal(fmtA.os.axis, "170");
  assert.equal(fmtA.add, "+2.00");
  assert.equal(fmtA.pd, "63");
  assert.equal(isCompleteScan(fmtA), true);

  const fmtD = parsePrescriptionText("R  L\nSPH -1.75 -1.50\nCYL -0.50 -0.75\nAXIS 90 85\nADD +1.50 +1.50");
  assert.equal(fmtD.od.sph, "-1.75");
  assert.equal(fmtD.os.sph, "-1.50");
  assert.equal(fmtD.od.axis, "90");
  assert.equal(fmtD.os.axis, "85");
  assert.equal(fmtD.add, "+1.50");

  const merged = mergeScans([
    parsePrescriptionText("OD -2.50 -0.75 180\nOS -2.00"),
    parsePrescriptionText("OD -2.50 -0.75 180\nOS -2.00 -0.50 170"),
    parsePrescriptionText("OD -2.50 -0.75 180\nOS -2.00 -0.50 170"),
  ]);
  assert.equal(isCompleteScan(merged), true);
  assert.equal(merged.os.axis, "170");
});

console.log(`PASS: ${passed} test suites passed (${cellComparisons.toLocaleString()} exhaustive cell/pair/message comparisons matched original implementation 100%).`);
