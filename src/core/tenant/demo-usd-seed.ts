import type { LensRateSheet } from "@/core/pricing/types";

/**
 * Synthetic USD sample rate sheet used solely for the seeded secondary demo store
 * (`demo_usd_key`) to demonstrate multi-tenant / multi-currency isolation.
 * Does NOT replace or modify the preserved PKR lab rate sheet.
 */
export const DEMO_USD_SEED_TENANT: LensRateSheet = {
  version: "demo-usd-sample-v1",
  sphRanges: [
    [0, 0],
    [0.25, 2],
    [2.25, 4],
    [4.25, 6],
    [6.25, 8],
  ],
  svPlusRanges: [
    [0.25, 2],
    [2.25, 4],
    [4.25, 6],
    [6.25, 8],
  ],
  progressivePlusRanges: [
    [0.25, 2.5],
    [2.75, 6],
  ],
  cylRanges: [
    [0, 0],
    [0.25, 2],
    [2.25, 4],
  ],
  progressiveRules: {
    ultraThinOnlyBeyondSph: -8,
    ultraThinFromSph: -4.25,
    ultraThinPackageId: "sv-167-shmc",
    clearPackageId: "progressive-freeform",
  },
  tables: {
    "progressive-freeform__sv": {
      minus: [
        [49, 49, 69],
        [49, 49, 69],
        [59, 59, 79],
        [79, 79, 99],
        [99, 99, 129],
      ],
      plus: [
        [49, 49, 69],
        [59, 59, 79],
        [79, 79, 99],
        [99, 99, 129],
      ],
    },
    "progressive-freeform__pr": {
      minus: [
        [139, 159, 189],
        [139, 159, 189],
        [159, 179, 209],
        [179, 199, 229],
        [199, 219, "NA"],
      ],
      plus: [
        [139, 159, 189],
        [169, 189, 219],
      ],
    },
    "sv-156-bluecut__sv": {
      minus: [
        [69, 69, 89],
        [69, 69, 89],
        [79, 79, 99],
        [99, 99, 119],
        [119, 119, 149],
      ],
      plus: [
        [69, 69, 89],
        [79, 79, 99],
        [99, 99, 119],
        [119, 119, 149],
      ],
    },
    "sv-156-bluecut__pr": {
      minus: [
        [159, 179, 209],
        [159, 179, 209],
        [179, 199, 229],
        [199, 219, 249],
        [219, 239, "NA"],
      ],
      plus: [
        [159, 179, 209],
        [189, 209, 239],
      ],
    },
    "sv-156-photogrey__sv": {
      minus: [
        [79, 79, 99],
        [79, 79, 99],
        [89, 89, 109],
        [109, 109, 129],
        [129, 129, 159],
      ],
      plus: [
        [79, 79, 99],
        [89, 89, 109],
        [109, 109, 129],
        [129, 129, 159],
      ],
    },
    "sv-156-photogrey__pr": {
      minus: [
        [169, 189, 219],
        [169, 189, 219],
        [189, 209, 239],
        [209, 229, 259],
        [229, 249, "NA"],
      ],
      plus: [
        [169, 189, 219],
        [199, 219, 249],
      ],
    },
    "sv-156-photogrey-bluecut__sv": {
      minus: [
        [99, 99, 119],
        [99, 99, 119],
        [109, 109, 129],
        [129, 129, 149],
        [149, 149, "NA"],
      ],
      plus: [
        [99, 99, 119],
        [109, 109, 129],
        [129, 129, 149],
        [149, 149, "NA"],
      ],
    },
    "sv-156-photogrey-bluecut__pr": {
      minus: [
        [189, 209, 239],
        [189, 209, 239],
        [209, 229, 259],
        [229, 249, 279],
        [249, 269, "NA"],
      ],
      plus: [
        [189, 209, 239],
        [219, 239, 269],
      ],
    },
    "sv-167-shmc__sv": {
      minus: [
        ["NA", "NA", "NA"],
        ["NA", "NA", "NA"],
        ["NA", "NA", "NA"],
        [119, 129, 159],
        [139, 149, 179],
      ],
      plus: [
        ["NA", "NA", "NA"],
        ["NA", "NA", "NA"],
        [119, 129, 159],
        [139, 149, 179],
      ],
    },
    "sv-167-shmc__pr": {
      minus: [
        ["NA", "NA", "NA"],
        ["NA", "NA", "NA"],
        ["NA", "NA", "NA"],
        [219, 239, 269],
        [249, 269, 299],
      ],
      plus: [
        ["NA", "NA", "NA"],
        ["NA", "NA", "NA"],
      ],
    },
  },
};
