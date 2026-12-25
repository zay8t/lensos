import { getPackageStartingPrice } from "@/core/pricing/engine";
import type { LensRateSheet } from "@/core/pricing/types";
import type { LensPackageDefinition, LensPackageView } from "./types";

/**
 * Default neutral LensOS lens package definitions.
 * IDs match the preserved lab rate sheet keys exactly so all calculations stay aligned.
 */
export const DEFAULT_LENS_PACKAGES: readonly LensPackageDefinition[] = [
  {
    id: "progressive-freeform",
    code: "B1",
    name: "Clear Everyday Lenses",
    index: "1.56",
    indexNumber: 1.56,
    badge: "Anti-Scratch Clear",
    description: "Easy on the eyes, clear everyday vision with scratch-resistant coating.",
    idealRange: "Mild & Standard",
    coating: "Anti-Scratch Coat",
    quoteCoatingLabel: "clear",
    features: [
      "1.56 index clear lens with anti-scratch coating",
      "Select single vision or progressive pricing above",
    ],
  },
  {
    id: "sv-156-bluecut",
    code: "B2",
    name: "Screen Protection (Blue Light)",
    index: "1.56",
    indexNumber: 1.56,
    badge: "Blue Light Guard",
    description: "Reduces glare and eye fatigue from phones, laptops, and digital displays.",
    idealRange: "Daily Screen Use",
    coating: "Blue Light Shield",
    quoteCoatingLabel: "screen protection",
    features: [
      "1.56 index lens with blue-cut coating",
      "Coating choice does not replace your prescription",
    ],
  },
  {
    id: "sv-156-photogrey",
    code: "B3",
    name: "Auto-Darkening (Transitions)",
    index: "1.56",
    indexNumber: 1.56,
    badge: "Sun-Adaptive",
    description: "Clear indoors and darkens automatically when exposed to outdoor sunlight.",
    idealRange: "Indoor & Outdoor",
    coating: "Auto-Darkening Coat",
    quoteCoatingLabel: "auto-darkening",
    features: [
      "1.56 index photochromic lens",
      "Darkening varies with light conditions",
    ],
  },
  {
    id: "sv-156-photogrey-bluecut",
    code: "B4",
    name: "Sun & Screen Protection (Blue Light + Sun)",
    index: "1.56",
    indexNumber: 1.56,
    badge: "Screen + Sun Hybrid",
    description: "Blocks harsh screen glare indoors and darkens automatically outdoors.",
    idealRange: "Complete Protection",
    coating: "Blue + Auto-Darkening",
    quoteCoatingLabel: "screen protection and auto-darkening",
    features: [
      "1.56 photochromic lens with blue-cut coating",
      "Combines photochromic and blue-cut options",
    ],
  },
  {
    id: "sv-167-shmc",
    code: "B5",
    name: "Ultra Thin Slim Lenses",
    index: "1.67",
    indexNumber: 1.67,
    badge: "Slim Profile",
    description: "Lightweight, slimmer high-index profile designed for stronger prescriptions.",
    idealRange: "High Powers",
    coating: "Hydrophobic Smooth Coat",
    quoteCoatingLabel: "ultra thin",
    features: [
      "1.67 index lens with SHMC coating",
      "Finished thickness depends on frame and prescription",
    ],
  },
];

/** Enriches any tenant's package definitions with starting "from" prices from their rate sheet. */
export function resolvePackagesWithRates(
  packages: readonly LensPackageDefinition[],
  rateSheet: LensRateSheet,
): LensPackageView[] {
  return packages.map((pkg) => ({
    ...pkg,
    singleVisionStartingPrice: getPackageStartingPrice(rateSheet, pkg.id, "single_vision"),
    progressiveStartingPrice: getPackageStartingPrice(rateSheet, pkg.id, "progressive"),
  }));
}
