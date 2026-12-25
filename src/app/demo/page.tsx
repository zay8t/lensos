import Link from "next/link";
import { Glasses, MapPin, Phone, ShieldCheck, ExternalLink, Code2 } from "lucide-react";
import EmbedScriptLoader from "@/components/demo/EmbedScriptLoader";
import { getWidgetOrigin } from "@/lib/widget-snippets";

const SAMPLE_FRAMES = [
  { name: "Clifton Round", material: "Italian Acetate", price: "$145", tag: "Bestseller" },
  { name: "Pier 9 Navigator", material: "Brushed Titanium", price: "$189", tag: "Lightweight" },
  { name: "Beacon Square", material: "Bio-Acetate", price: "$160", tag: "New Arrival" },
];

const SNIPPET = `<div id="lensos-calculator"></div>

<script
  src="${getWidgetOrigin().origin}/widget.js"
  data-lensos-key="demo_public_key"
  data-container="#lensos-calculator">
</script>`;

export default function DemoStorefrontPage() {
  return (
    <div className="min-h-screen bg-[#f4f7fb] text-[#0c1d36]">
      {/* Simulated host store CSS interference scope (proves iframe isolation) */}
      <style>{`
        .harbor-host-css-scope button {
          border-radius: 0 !important;
          background: #7f1d1d !important;
          color: #fef2f2 !important;
          letter-spacing: 0.14em !important;
          text-transform: uppercase !important;
        }
        .harbor-host-css-scope h1,
        .harbor-host-css-scope h2 {
          font-family: Georgia, "Times New Roman", serif !important;
        }
      `}</style>

      {/* External Demo Banner */}
      <div className="bg-amber-100 border-b border-amber-300 px-4 py-2 text-center text-xs font-medium text-amber-950">
        Simulated external optical business website &mdash;{" "}
        <strong>Harbor Optical Studio</strong> (host site) embedding the live{" "}
        <strong>LensOS</strong> iframe widget.{" "}
        <Link href="/demo/multi" className="underline font-semibold ml-1">
          View multi-instance &amp; invalid-key test &rarr;
        </Link>
      </div>

      {/* Host Website Header */}
      <header className="bg-[#0c1d36] text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0d9488] text-white">
              <Glasses className="h-5 w-5" />
            </div>
            <div>
              <div className="font-serif text-lg font-bold tracking-wide leading-tight">
                Harbor Optical Studio
              </div>
              <div className="text-[10px] uppercase tracking-[0.2em] text-teal-300">
                Independent Eyewear &amp; Lab
              </div>
            </div>
          </div>
          <nav className="hidden md:flex items-center gap-6 text-sm text-slate-200">
            <a href="#frames" className="hover:text-teal-300 transition-colors">
              Frames
            </a>
            <a href="#lens-estimator" className="hover:text-teal-300 transition-colors font-semibold text-teal-300">
              Lens Estimator
            </a>
            <a href="#snippet" className="hover:text-teal-300 transition-colors">
              Install Snippet
            </a>
          </nav>
        </div>
      </header>

      {/* Host Store Hero */}
      <section className="bg-gradient-to-br from-[#0c1d36] via-[#132c50] to-[#0f4c5c] text-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-14 sm:py-20 grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
          <div className="space-y-5">
            <span className="inline-block rounded-full border border-teal-400/40 bg-teal-400/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-teal-200">
              Simulated Host Storefront
            </span>
            <h1 className="font-serif text-4xl sm:text-5xl font-bold leading-tight">
              Hand-finished frames, paired with clear lens pricing.
            </h1>
            <p className="text-slate-200 text-sm sm:text-base leading-relaxed max-w-xl">
              This page mimics a normal independent optical shop with its own navy &amp; teal
              branding, serif typography, and global CSS rules. Scroll below to use the embedded
              LensOS prescription calculator inside its isolated iframe.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <a
                href="#lens-estimator"
                className="inline-flex items-center gap-2 rounded-lg bg-[#0d9488] hover:bg-[#0f766e] px-5 py-3 text-sm font-semibold text-white transition-colors"
              >
                Try Embedded Calculator
              </a>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 hover:border-white/50 px-5 py-3 text-sm font-semibold text-white transition-colors"
              >
                Standalone LensOS
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl border border-white/15 bg-white/5 p-5 backdrop-blur-sm">
              <ShieldCheck className="h-6 w-6 text-teal-300 mb-2" />
              <div className="font-semibold text-sm">CSS Isolated</div>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                Host buttons in this section intentionally force red square styling, proving the
                LensOS iframe stays visually unaffected.
              </p>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/5 p-5 backdrop-blur-sm">
              <Code2 className="h-6 w-6 text-teal-300 mb-2" />
              <div className="font-semibold text-sm">Real Script Loader</div>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                Mounted dynamically via <code className="text-teal-200">/widget.js</code> with
                origin-validated <code className="text-teal-200">postMessage</code> resizing.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Host Frames Showcase */}
      <section id="frames" className="mx-auto max-w-6xl px-4 sm:px-6 py-12">
        <div className="flex items-end justify-between flex-wrap gap-3 mb-6">
          <div>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#0c1d36]">
              Signature Frames
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Static sample catalog belonging to Harbor Optical Studio (host website).
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {SAMPLE_FRAMES.map((frame) => (
            <div
              key={frame.name}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded">
                  {frame.tag}
                </span>
                <span className="font-bold text-[#0c1d36]">{frame.price}</span>
              </div>
              <div className="font-serif text-lg font-bold">{frame.name}</div>
              <p className="text-xs text-slate-500">{frame.material}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Clearly Marked Embedded LensOS Widget Section */}
      <section id="lens-estimator" className="mx-auto max-w-6xl px-4 sm:px-6 pb-14">
        <div className="harbor-host-css-scope rounded-2xl border-2 border-dashed border-[#0d9488] bg-white p-4 sm:p-6 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-100 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-teal-900">
                Embedded Third-Party Widget &bull; Iframe Boundary
              </span>
              <h2 className="mt-1 text-xl font-bold text-[#0c1d36]">
                Lens Price Calculator (Hosted by LensOS)
              </h2>
            </div>
            <button
              type="button"
              className="px-3 py-1.5 text-[10px] font-bold cursor-default"
              title="Styled by aggressive host CSS rule to demonstrate iframe isolation"
            >
              Host CSS Button
            </button>
          </div>

          {/* Target container where /widget.js mounts the iframe */}
          <div
            id="lensos-calculator"
            className="w-full overflow-hidden rounded-xl border border-slate-200 bg-white"
          />
          <EmbedScriptLoader
            widgetKey="demo_public_key"
            containerSelector="#lensos-calculator"
            title="LensOS Calculator inside Harbor Optical Studio"
          />
        </div>
      </section>

      {/* Copy-Paste Installation Snippet */}
      <section id="snippet" className="mx-auto max-w-6xl px-4 sm:px-6 pb-16">
        <div className="rounded-2xl bg-[#0c1d36] p-6 sm:p-8 text-slate-100 space-y-4">
          <h2 className="font-serif text-2xl font-bold">Copy-Paste Installation Snippet</h2>
          <p className="text-sm text-slate-300 max-w-2xl">
            Any optical business adds LensOS by pasting these lines into their HTML, WordPress
            Custom HTML block, Shopify Custom Liquid section, or WooCommerce page.
          </p>
          <pre className="overflow-x-auto rounded-xl border border-slate-700 bg-slate-950 p-4 text-xs sm:text-sm font-mono text-teal-200">
            <code>{SNIPPET}</code>
          </pre>
        </div>
      </section>

      {/* Host Website Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <div className="space-y-1">
            <div className="font-semibold text-[#0c1d36]">Harbor Optical Studio (Demo Host)</div>
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" /> 420 Beacon St (Fictional)
              </span>
              <span className="inline-flex items-center gap-1">
                <Phone className="h-3.5 w-3.5" /> (555) 010-2026
              </span>
            </div>
          </div>
          <div>Simulated external website demonstrating LensOS Phase 1.5 embedding.</div>
        </div>
      </footer>
    </div>
  );
}
