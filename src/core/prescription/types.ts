export type { VisionType } from "@/core/pricing/types";

export interface EyeRx {
  sph: string;
  cyl: string;
  axis: string;
}

export interface ScannedRxPayload {
  od?: { sph?: string; cyl?: string; axis?: string };
  os?: { sph?: string; cyl?: string; axis?: string };
  add?: string | null;
  pd?: string | null;
}

export interface PrescriptionState {
  od: EyeRx;
  os: EyeRx;
  odAdd: string;
  osAdd: string;
  addLinked: boolean;
  noRxFallback: boolean;
}
