import { useState } from "react";
import { toast } from "sonner";
import { Copy, Download, FileType } from "lucide-react";
import { GlassButton } from "../ui/glass/GlassButton";
import { downloadResumeDocx, downloadResumePdf, resumePlainText } from "../../utils/resumeExport";
import { copyToClipboard } from "../../utils/textExport";

/** Download PDF / DOCX and copy as text, for the resume as edited. */
export function ExportButtons({ resume, templateId, settings }) {
  const [busy, setBusy] = useState(null); // "pdf" | "docx" | null

  const run = async (kind, fn, success) => {
    if (!resume) return toast.error("No resume data available");
    setBusy(kind);
    try {
      await fn();
      toast.success(success);
    } catch (err) {
      console.error(err);
      toast.error(err?.message || `Couldn't create the ${kind.toUpperCase()}`);
    } finally {
      setBusy(null);
    }
  };

  const copyText = async () => {
    if (!resume) return;
    try {
      await copyToClipboard(resumePlainText(resume, settings));
      toast.success("Resume copied as plain text");
    } catch {
      toast.error("Couldn't copy to the clipboard");
    }
  };

  return (
    <div className="space-y-2">
      <GlassButton
        variant="primary"
        onClick={() => run("pdf", () => downloadResumePdf(resume, templateId, settings), "PDF downloaded")}
        disabled={busy !== null || !resume}
        className="w-full justify-center"
      >
        {busy === "pdf" ? (
          <>
            <span className="spinner" aria-hidden="true" /> Creating PDF…
          </>
        ) : (
          <>
            <Download className="w-4 h-4" aria-hidden="true" /> Download PDF
          </>
        )}
      </GlassButton>
      <GlassButton
        variant="primary"
        onClick={() => run("docx", () => downloadResumeDocx(resume, settings), "DOCX downloaded")}
        disabled={busy !== null || !resume}
        className="w-full justify-center bg-blue-600 hover:bg-blue-700"
      >
        {busy === "docx" ? (
          <>
            <span className="spinner" aria-hidden="true" /> Creating DOCX…
          </>
        ) : (
          <>
            <FileType className="w-4 h-4" aria-hidden="true" /> Download DOCX
          </>
        )}
      </GlassButton>
      <GlassButton variant="secondary" onClick={copyText} disabled={!resume} className="w-full justify-center">
        <Copy className="w-4 h-4" aria-hidden="true" /> Copy Plain Text
      </GlassButton>
    </div>
  );
}
