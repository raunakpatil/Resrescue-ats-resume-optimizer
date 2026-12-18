import { useId, useState } from "react";
import { toast } from "sonner";
import clsx from "clsx";
import { Loader2, UploadCloud } from "lucide-react";
import { parseFileToText } from "../../utils/fileParser";

/** "Upload File" for PDF, DOCX or TXT resumes. Reachable by keyboard (the file input is visually hidden, not removed). */
export function UploadResumeButton({ onText, className, variant = "outline" }) {
  const id = useId();
  const [busy, setBusy] = useState(false);

  const onChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      toast.info("Extracting text…", { id: "uploading" });
      onText(await parseFileToText(file));
      toast.success("Text extracted", { id: "uploading" });
    } catch (error) {
      console.error(error);
      toast.error(error?.message || "Couldn't read text from this file", { id: "uploading" });
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  };

  return (
    <label
      htmlFor={id}
      className={clsx(
        "flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-[11px] font-bold uppercase tracking-wider cursor-pointer transition-colors",
        "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--accent-primary)",
        variant === "solid"
          ? "bg-indigo-500 hover:bg-indigo-600 text-white shadow-lg"
          : "bg-(--bg-secondary) border border-(--glass-border) text-(--text-primary) hover:bg-(--glass-surface-hover) shadow-xs",
        busy && "opacity-70 cursor-wait",
        className
      )}
    >
      {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <UploadCloud className="w-3.5 h-3.5" aria-hidden="true" />}
      {busy ? "Extracting…" : "Upload File"}
      <input id={id} type="file" className="sr-only" accept=".pdf,.docx,.txt" onChange={onChange} disabled={busy} />
    </label>
  );
}
