import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { renderResumePdf } from "../../utils/resumeExport";

const RENDER_DELAY_MS = 450;

/**
 * The resume as a PDF, rendered with the chosen template and settings. Re-renders shortly after the
 * resume changes, keeping the previous page on screen meanwhile so editing doesn't flash.
 */
export function PdfPreview({ resume, templateId, settings, height = 842, title = "Resume PDF preview" }) {
  const { paperSize, dateStyle } = settings;
  // One object per thing to draw; the preview is up to date when the last drawing was for it
  const request = useMemo(() => ({ resume, templateId, paperSize, dateStyle }), [resume, templateId, paperSize, dateStyle]);
  const [drawn, setDrawn] = useState({ request: null, url: null, error: null });
  const urlRef = useRef(null);
  const { url, error } = drawn;
  const rendering = drawn.request !== request;

  useEffect(() => {
    if (!request.resume) return undefined;
    let cancelled = false;
    const timer = setTimeout(
      async () => {
        try {
          const blob = await renderResumePdf(request.resume, request.templateId, request);
          if (cancelled) return;
          const next = URL.createObjectURL(blob);
          if (urlRef.current) URL.revokeObjectURL(urlRef.current);
          urlRef.current = next;
          setDrawn({ request, url: next, error: null });
        } catch (err) {
          if (cancelled) return;
          console.error("[Preview] PDF render error:", err);
          setDrawn((prev) => ({ request, url: prev.url, error: err?.message || String(err) }));
        }
      },
      urlRef.current ? RENDER_DELAY_MS : 0
    );
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [request]);

  useEffect(() => () => urlRef.current && URL.revokeObjectURL(urlRef.current), []);

  return (
    <div className="relative bg-[#f0f0f0]" style={{ height }}>
      {url && !error ? (
        <iframe src={`${url}#toolbar=0&navpanes=0&view=FitH`} title={title} className="w-full h-full block border-0" />
      ) : error ? (
        <div role="alert" className="flex flex-col items-center justify-center h-full gap-2 text-gray-500 px-6 text-center">
          <AlertTriangle className="w-6 h-6 text-amber-500" aria-hidden="true" />
          <span className="text-sm">The preview couldn't be drawn. Downloads may still work.</span>
          <span className="text-xs text-red-500 max-w-xs">{error}</span>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center h-full gap-3 text-gray-500">
          <Loader2 className="w-6 h-6 animate-spin" aria-hidden="true" />
          <span className="text-sm">Drawing the PDF…</span>
        </div>
      )}
      {url && rendering && (
        <span
          role="status"
          className="absolute top-3 right-3 flex items-center gap-1.5 rounded-full bg-black/70 px-3 py-1 text-[11px] text-white"
        >
          <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" /> Updating preview
        </span>
      )}
    </div>
  );
}
