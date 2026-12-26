import { Download, Printer } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import type { CreditNote } from "@/lib/credit";
import type { SavedDoc } from "@/lib/document";
import type { Statement } from "@/lib/statement";

/** iPhones and iPads save files through the share sheet; everywhere else a normal download works. */
async function deliverFile(blob: Blob, filename: string) {
  const file = new File([blob], filename, { type: blob.type });
  const isApple =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);
  if (isApple && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      if ((error as DOMException).name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** Builds the PDF once, shows its pages, and offers download and print. */
export function PdfDocument({ doc }: { doc: SavedDoc | CreditNote | Statement }) {
  const pages = useRef<HTMLDivElement>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const render = async () => {
      const { buildPdf, buildCreditNotePdf, buildStatementPdf } = await import("@/lib/pdf");
      const pdf =
        doc.kind === "creditNote"
          ? buildCreditNotePdf(doc)
          : doc.kind === "statement"
            ? buildStatementPdf(doc)
            : buildPdf(doc);
      if (cancelled) return;
      setBlob(pdf.output("blob"));

      const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
      const worker = await import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url");
      pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
      const task = pdfjs.getDocument({ data: new Uint8Array(pdf.output("arraybuffer")) });
      try {
        const loaded = await task.promise;
        const canvases: HTMLCanvasElement[] = [];
        for (let n = 1; n <= loaded.numPages; n++) {
          const page = await loaded.getPage(n);
          const viewport = page.getViewport({ scale: 3 }); // sharp enough to print
          const canvas = document.createElement("canvas");
          canvas.width = Math.floor(viewport.width);
          canvas.height = Math.floor(viewport.height);
          canvas.className = "print-page block h-auto w-full border bg-white shadow-sm mb-4";
          canvas.setAttribute("role", "img");
          canvas.setAttribute("aria-label", `${doc.number}, page ${n}`);
          await page.render({ canvas, viewport }).promise;
          canvases.push(canvas);
        }
        if (cancelled) return;
        pages.current?.replaceChildren(...canvases);
        setReady(true);
      } finally {
        await task.destroy();
      }
    };
    render().catch((cause) => {
      console.error(cause);
      if (!cancelled) setError(true);
    });
    return () => {
      cancelled = true;
    };
  }, [doc]);

  return (
    <div className="space-y-4">
      <div className="print-hidden grid gap-3 sm:grid-cols-2">
        <Button
          className="h-14 text-base"
          disabled={!blob}
          onClick={() => blob && void deliverFile(blob, `${doc.number}.pdf`)}
        >
          <Download aria-hidden /> Download PDF
        </Button>
        <Button
          variant="secondary"
          className="h-14 text-base"
          disabled={!ready}
          onClick={() => window.print()}
        >
          <Printer aria-hidden /> Print
        </Button>
      </div>
      {error && (
        <p role="alert" className="print-hidden rounded-lg border border-warning/40 bg-warning-soft p-4 text-sm">
          {blob
            ? "The preview couldn't be shown on this device, but Download PDF still works."
            : "Sorry, the PDF couldn't be made. Please reload the page and try again."}
        </p>
      )}
      {!ready && !error && (
        <p className="print-hidden text-center text-muted-foreground">Preparing your PDF…</p>
      )}
      <div ref={pages} />
    </div>
  );
}
