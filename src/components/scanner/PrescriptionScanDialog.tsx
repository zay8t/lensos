"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Camera, ScanLine, X, ShieldCheck, Upload } from "lucide-react";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import type { ScannedPrescription } from "@/lib/optical/rxTextParser";

type Stage = "intro" | "reading" | "review" | "failed";
const MAX_BYTES = 15 * 1024 * 1024;

export interface PrescriptionScanDialogProps {
  open: boolean;
  onClose: () => void;
  /** Receives the parsed values and the original photo file. */
  onApply: (scan: ScannedPrescription, photo: File | null) => void;
  progressive?: boolean;
  switchesToProgressive?: boolean;
}

export default function PrescriptionScanDialog({
  open,
  onClose,
  onApply,
  progressive = false,
  switchesToProgressive = false,
}: PrescriptionScanDialogProps) {
  const titleId = useId();
  const cameraRef = useRef<HTMLInputElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const run = useRef(0);
  const [stage, setStage] = useState<Stage>("intro");
  const [progress, setProgress] = useState({ fraction: 0, label: "" });
  const [result, setResult] = useState<ScannedPrescription | null>(null);
  const [problem, setProblem] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const photo = useRef<File | null>(null);

  useEffect(() => {
    if (open) {
      setStage("intro");
      setResult(null);
      setProblem("");
      import("@/lib/optical/rxOcr")
        .then(({ warmUpReader }) => warmUpReader())
        .catch(() => {
          /* retried when a photo is selected */
        });
    } else {
      run.current += 1;
      import("@/lib/optical/rxOcr")
        .then(({ releaseReader }) => releaseReader())
        .catch(() => {});
    }
  }, [open]);

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  async function handleFile(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setProblem("Please choose a photo (JPG or PNG). PDFs can't be read on this device.");
      setStage("failed");
      return;
    }
    if (file.size > MAX_BYTES) {
      setProblem("This photo is too large. Please choose one under 15 MB.");
      setStage("failed");
      return;
    }
    const id = ++run.current;
    photo.current = file;
    setPreview(URL.createObjectURL(file));
    setStage("reading");
    setProgress({ fraction: 0, label: "Preparing your photo" });
    try {
      const { scanPrescriptionPhoto } = await import("@/lib/optical/rxOcr");
      const scan = await scanPrescriptionPhoto(file, (fraction, label) => {
        if (run.current === id) setProgress({ fraction, label });
      });
      if (run.current !== id) return;
      if (scan.found === 0) {
        setProblem(
          "We couldn't read the numbers on this photo. Try again with the slip flat, in good light and filling the frame. Handwritten slips usually need to be typed in.",
        );
        setStage("failed");
        return;
      }
      setResult(scan);
      setStage("review");
    } catch (error) {
      if (run.current !== id) return;
      const { PhotoError } = await import("@/lib/optical/rxOcr").catch(() => ({
        PhotoError: null,
      }));
      setProblem(
        PhotoError && error instanceof PhotoError
          ? error.message
          : "The reader couldn't start. Check your internet connection and try again, or enter the values yourself.",
      );
      setStage("failed");
    } finally {
      if (cameraRef.current) cameraRef.current.value = "";
      if (uploadRef.current) uploadRef.current.value = "";
    }
  }

  const pickers = (place: "intro" | "retry") => (
    <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2">
      <Button
        variant={place === "intro" ? "primary" : "secondary"}
        onClick={() => cameraRef.current?.click()}
        className="px-4"
      >
        <Camera aria-hidden="true" className="h-4 w-4" />
        {place === "intro" ? "Take a photo" : "Take another"}
      </Button>
      <Button variant="secondary" onClick={() => uploadRef.current?.click()} className="px-4">
        <Upload aria-hidden="true" className="h-4 w-4" />
        {place === "intro" ? "Upload a photo" : "Upload another"}
      </Button>
    </div>
  );

  const cell = (value: string | null) =>
    value ?? <span className="text-slate-500">Not found</span>;
  const missingReadingAdd = progressive && result && !result.add;
  const unexpectedAdd = !progressive && result?.add;

  return (
    <Modal
      open={open}
      onClose={onClose}
      labelledBy={titleId}
      className="w-[calc(100%_-_1rem)] max-w-md rounded-2xl"
    >
      <div className="flex max-h-[90dvh] flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <h2 id={titleId} tabIndex={-1} data-modal-focus className="text-lg font-semibold outline-none">
            Scan your prescription slip
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scanner"
            className="flex min-h-11 min-w-11 items-center justify-center rounded-full hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div
          className={`min-h-0 space-y-4 overflow-y-auto p-5 text-sm leading-relaxed transition-colors ${
            dragging ? "bg-slate-100 outline-2 -outline-offset-8 outline-dashed outline-slate-400" : ""
          }`}
          onDragOver={(event) => {
            if (stage !== "reading" && event.dataTransfer.types.includes("Files")) {
              event.preventDefault();
              setDragging(true);
            }
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            if (stage !== "reading") handleFile(event.dataTransfer.files?.[0]);
          }}
        >
          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(event) => handleFile(event.target.files?.[0])}
          />
          <input
            ref={uploadRef}
            type="file"
            accept="image/*"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(event) => handleFile(event.target.files?.[0])}
          />

          {stage === "intro" && (
            <>
              <p className="text-slate-700">
                Take a photo of your <strong>printed</strong> prescription, or upload one you
                already have: a doctor&rsquo;s or optician&rsquo;s slip, or an eye-test machine
                printout. We&rsquo;ll fill in the numbers we can read, and you check each one.
              </p>
              <ul className="space-y-1.5 text-slate-600">
                <li>• Lay the slip flat in good light. A slight tilt is fine.</li>
                <li>• Get close so the table of numbers fills most of the photo.</li>
                <li>• Handwritten slips usually need to be typed in yourself.</li>
              </ul>
              <p className="flex items-start gap-2 rounded-xl bg-slate-100 p-3 text-slate-700">
                <ShieldCheck
                  aria-hidden="true"
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--lensos-accent)]"
                />
                The photo is read on this device and is not uploaded or saved. The first scan
                downloads the reader, a few MB.
              </p>
              {pickers("intro")}
              <p className="text-center text-xs text-slate-500">
                Upload works with a saved photo or a screenshot of your slip. On a computer you
                can also drag the image here.
              </p>
            </>
          )}

          {stage === "reading" && (
            <div role="status" className="space-y-3 py-4">
              {preview && (
                <img src={preview} alt="" className="mx-auto max-h-48 rounded-xl object-contain" />
              )}
              <p className="flex items-center gap-2 font-semibold">
                <ScanLine
                  aria-hidden="true"
                  className="h-4 w-4 animate-pulse text-[var(--lensos-accent)]"
                />
                {progress.label}…
              </p>
              <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-[var(--lensos-accent)] transition-[width] duration-300"
                  style={{ width: `${Math.round(progress.fraction * 100)}%` }}
                />
              </div>
            </div>
          )}

          {stage === "review" && result && (
            <>
              {preview && (
                <img
                  src={preview}
                  alt="Your prescription photo"
                  className="mx-auto max-h-40 rounded-xl border border-slate-200 object-contain"
                />
              )}
              <p className="text-slate-700">
                Here&rsquo;s what we read. <strong>Compare every value with your slip</strong>{" "}
                before using them. Anything marked &ldquo;Not found&rdquo; stays blank for you to
                enter.
              </p>
              <table className="w-full table-fixed text-center tabular-nums">
                <thead className="text-xs text-slate-600">
                  <tr>
                    <th className="py-2 text-left font-medium">Eye</th>
                    <th className="font-medium">SPH</th>
                    <th className="font-medium">CYL</th>
                    <th className="font-medium">AXIS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 border-y border-slate-200">
                  <tr>
                    <th scope="row" className="py-2.5 text-left font-semibold">
                      Right (OD)
                    </th>
                    <td>{cell(result.od.sph)}</td>
                    <td>{cell(result.od.cyl)}</td>
                    <td>{cell(result.od.axis)}</td>
                  </tr>
                  <tr>
                    <th scope="row" className="py-2.5 text-left font-semibold">
                      Left (OS)
                    </th>
                    <td>{cell(result.os.sph)}</td>
                    <td>{cell(result.os.cyl)}</td>
                    <td>{cell(result.os.axis)}</td>
                  </tr>
                </tbody>
              </table>
              <dl className="grid grid-cols-2 gap-2 text-sm">
                <div className="rounded-xl bg-slate-100 p-3">
                  <dt className="text-xs text-slate-600">Reading ADD</dt>
                  <dd className="font-semibold tabular-nums">{cell(result.add)}</dd>
                </div>
                <div className="rounded-xl bg-slate-100 p-3">
                  <dt className="text-xs text-slate-600">Total PD</dt>
                  <dd className="font-semibold tabular-nums">
                    {result.pd ? `${result.pd} mm` : cell(null)}
                  </dd>
                </div>
              </dl>
              {unexpectedAdd && (
                <p className="rounded-xl bg-amber-50 p-3 text-amber-900">
                  {switchesToProgressive
                    ? "Your slip shows a reading ADD, so the calculator will switch to progressive lenses."
                    : "Your slip shows a reading ADD. If your lenses should be progressive, go back to step 1 and choose Progressive."}
                </p>
              )}
              {missingReadingAdd && (
                <p className="rounded-xl bg-amber-50 p-3 text-amber-900">
                  Progressive lenses need the reading ADD. We couldn&rsquo;t read it, so please
                  enter it yourself.
                </p>
              )}
              <Button
                variant="primary"
                className="w-full"
                onClick={() => {
                  onApply(result, photo.current);
                  onClose();
                }}
              >
                Use these values
              </Button>
              {pickers("retry")}
            </>
          )}

          {stage === "failed" && (
            <>
              <p role="alert" className="rounded-xl bg-rose-50 p-3 text-rose-800">
                {problem}
              </p>
              {pickers("retry")}
              <Button variant="secondary" className="w-full" onClick={onClose}>
                Enter values myself
              </Button>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}
