import Link from "next/link";
import LensCalculator from "@/components/calculator/LensCalculator";
import { DEFAULT_TENANT_CONFIG } from "@/core/tenant";

export default function HomePage() {
  return (
    <>
      <div className="bg-slate-900 text-slate-200 px-4 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
        <span>
          <strong className="text-white">LensOS</strong> — Optical Lens Pricing Calculator
        </span>
        <div className="flex items-center gap-4">
          <Link href="/demo" className="hover:text-white transition-colors">
            Widget Demo
          </Link>
          <Link href="/login" className="hover:text-white transition-colors">
            Sign in
          </Link>
          <Link
            href="/register"
            className="rounded-md bg-amber-600 hover:bg-amber-500 text-white font-semibold px-2.5 py-1 transition-colors"
          >
            Create your store
          </Link>
        </div>
      </div>
      <LensCalculator tenant={DEFAULT_TENANT_CONFIG} />
    </>
  );
}
