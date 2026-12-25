import Link from "next/link";
import EmbedScriptLoader from "@/components/demo/EmbedScriptLoader";

export default function MultiInstanceDemoPage() {
  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 py-8 px-4 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-300 pb-5">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-slate-500">
              LensOS Phase 1.5 &bull; Verification Harness
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold mt-1">
              Multi-Instance &amp; Invalid Key Demo
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Proves independent iframe heights, isolated tenant configs (PKR vs sample USD), and
              safe rejection of invalid or malformed widget keys on the same host page.
            </p>
          </div>
          <Link
            href="/demo"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold hover:border-slate-900"
          >
            &larr; Back to Harbor Optical Demo
          </Link>
        </header>

        {/* Invalid & Malformed Key Tests */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-rose-200 bg-white p-5 space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-rose-800">
              Test A — Unknown Key (Server-Side Rejection)
            </h2>
            <p className="text-xs text-slate-600">
              Passes <code className="bg-slate-100 px-1 rounded">invalid_demo_key_999</code>{" "}
              (valid format, not in registry). Must display an error card and never fall back to a
              default tenant.
            </p>
            <div
              id="lensos-invalid-server"
              className="rounded-xl border border-slate-200 overflow-hidden"
            />
            <EmbedScriptLoader
              widgetKey="invalid_demo_key_999"
              containerSelector="#lensos-invalid-server"
              title="Invalid Key Test"
            />
          </div>

          <div className="rounded-2xl border border-rose-200 bg-white p-5 space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-rose-800">
              Test B — Malformed Key (Loader Rejection)
            </h2>
            <p className="text-xs text-slate-600">
              Passes <code className="bg-slate-100 px-1 rounded">bad!</code> (fails key pattern).
              Blocked inside <code className="bg-slate-100 px-1 rounded">widget.js</code> before
              creating an iframe.
            </p>
            <div id="lensos-invalid-format" />
            <EmbedScriptLoader
              widgetKey="bad!"
              containerSelector="#lensos-invalid-format"
              title="Malformed Key Test"
            />
          </div>
        </section>

        {/* Dual Valid Instances */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <div className="rounded-2xl border-2 border-dashed border-amber-500 bg-white p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-800">
                Instance 1: demo_public_key (PKR — Preserved Lab Sheet)
              </span>
            </div>
            <div id="lensos-instance-pkr" className="rounded-xl border border-slate-200 overflow-hidden" />
            <EmbedScriptLoader
              widgetKey="demo_public_key"
              containerSelector="#lensos-instance-pkr"
              title="LensOS PKR Demo Instance"
            />
          </div>

          <div className="rounded-2xl border-2 border-dashed border-teal-600 bg-white p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-teal-800">
                Instance 2: demo_usd_key (Sample USD Demo)
              </span>
            </div>
            <div id="lensos-instance-usd" className="rounded-xl border border-slate-200 overflow-hidden" />
            <EmbedScriptLoader
              widgetKey="demo_usd_key"
              containerSelector="#lensos-instance-usd"
              title="LensOS USD Sample Instance"
            />
          </div>
        </section>
      </div>
    </div>
  );
}
