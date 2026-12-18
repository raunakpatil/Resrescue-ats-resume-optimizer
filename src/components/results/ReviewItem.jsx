import { useId, useMemo, useState } from "react";
import clsx from "clsx";
import { Check, Pencil, RotateCcw, Trash2, Undo2 } from "lucide-react";
import { chooseItem, isUnchanged, itemText, keywordsIn } from "../../utils/resumeReview";

const STATUS = {
  rewritten: { label: "Rewritten", tone: "text-(--accent-primary) bg-(--accent-primary)/10 border-(--accent-primary)/25" },
  added: { label: "Added", tone: "text-sky-400 bg-sky-400/10 border-sky-400/25" },
  dropped: { label: "Dropped", tone: "text-amber-400 bg-amber-400/10 border-amber-400/25" },
  restored: { label: "Restored", tone: "text-emerald-400 bg-emerald-400/10 border-emerald-400/25" },
  original: { label: "Original kept", tone: "text-emerald-400 bg-emerald-400/10 border-emerald-400/25" },
  removed: { label: "Left out", tone: "text-(--text-secondary) bg-white/5 border-white/10" },
  custom: { label: "Your edit", tone: "text-fuchsia-400 bg-fuchsia-400/10 border-fuchsia-400/25" },
  unchanged: { label: "Unchanged", tone: "text-(--text-secondary) bg-white/5 border-white/10" },
};

function statusOf(item) {
  if (item.choice === "custom") return "custom";
  if (isUnchanged(item)) return item.choice === "removed" ? "removed" : "unchanged";
  if (item.original == null) return item.choice === "removed" ? "removed" : "added";
  if (item.rewrite == null) return item.choice === "original" ? "restored" : "dropped";
  if (item.choice === "original") return "original";
  if (item.choice === "removed") return "removed";
  return "rewritten";
}

function ChoiceButton({ pressed, onClick, children, label }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={label}
      onClick={onClick}
      className={clsx(
        "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors",
        "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-(--accent-primary)",
        pressed
          ? "border-(--accent-primary)/60 bg-(--accent-primary)/15 text-(--text-primary)"
          : "border-(--glass-border) text-(--text-secondary) hover:text-(--text-primary) hover:bg-(--glass-surface-hover)"
      )}
    >
      {children}
    </button>
  );
}

/**
 * One piece of text the agents changed (or left alone), with the choices for it: keep the rewrite,
 * use the original, write your own, or leave it out.
 */
export function ReviewItem({ item, path, label, keywords, onChange, allowRemove = false, multiline = true }) {
  const id = useId();
  const [draft, setDraft] = useState(null); // text being edited, or null
  const status = statusOf(item);
  const shown = itemText(item);
  const removedText = item.rewrite ?? item.original;
  const gained = useMemo(() => {
    if (!keywords?.length || item.rewrite == null) return [];
    const before = new Set(keywordsIn(item.original, keywords));
    return keywordsIn(item.rewrite, keywords).filter((term) => !before.has(term));
  }, [item.original, item.rewrite, keywords]);

  const set = (choice, text) => onChange(path, (current) => chooseItem(current, choice, text));
  const startEdit = () => setDraft(shown ?? removedText ?? "");
  const saveEdit = () => {
    set("custom", draft);
    setDraft(null);
  };

  const hasBoth = item.original != null && item.rewrite != null && !isUnchanged(item);

  return (
    <li className="rounded-xl border border-(--glass-border) bg-(--bg-secondary)/60 p-3">
      <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
        <span className="text-[11px] font-semibold text-(--text-secondary)">{label}</span>
        <span className={clsx("rounded-full border px-2 py-0.5 text-[10px] font-semibold", STATUS[status].tone)}>
          {STATUS[status].label}
        </span>
        {gained.length > 0 && (
          <span className="text-[10px] text-(--text-secondary)">
            Rewrite adds: <span className="text-(--accent-primary) font-medium">{gained.join(", ")}</span>
          </span>
        )}
      </div>

      {draft !== null ? (
        <div>
          <label htmlFor={`${id}-edit`} className="sr-only">
            Your version of {label}
          </label>
          <textarea
            id={`${id}-edit`}
            value={draft}
            autoFocus
            rows={multiline ? 3 : 1}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setDraft(null);
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey || !multiline)) {
                e.preventDefault();
                saveEdit();
              }
            }}
            className="textarea-field text-[13px] leading-relaxed min-h-0"
          />
          <div className="flex gap-1.5 mt-2">
            <ChoiceButton pressed={false} onClick={saveEdit}>
              <Check className="w-3 h-3" aria-hidden="true" /> Save edit
            </ChoiceButton>
            <ChoiceButton pressed={false} onClick={() => setDraft(null)}>
              Cancel
            </ChoiceButton>
            <span className="self-center text-[10px] text-(--text-secondary) ml-1">
              {multiline ? "Ctrl+Enter saves" : "Enter saves"} · Esc cancels
            </span>
          </div>
        </div>
      ) : (
        <p
          className={clsx(
            "text-[13px] leading-relaxed",
            shown == null ? "line-through text-(--text-secondary) opacity-70" : "text-(--text-primary)"
          )}
        >
          {shown ?? removedText}
        </p>
      )}

      {hasBoth && draft === null && item.choice !== "original" && (
        <p className="mt-1.5 text-[12px] leading-relaxed text-(--text-secondary)">
          <span className="font-semibold">Original: </span>
          {item.original}
        </p>
      )}
      {hasBoth && draft === null && item.choice === "original" && (
        <p className="mt-1.5 text-[12px] leading-relaxed text-(--text-secondary)">
          <span className="font-semibold">Rewrite: </span>
          {item.rewrite}
        </p>
      )}

      {draft === null && (
        <div role="group" aria-label={`${label}: choose a version`} className="flex flex-wrap gap-1.5 mt-2">
          {item.rewrite != null && !isUnchanged(item) && (
            <ChoiceButton pressed={item.choice === "rewrite"} onClick={() => set("rewrite")}>
              <Check className="w-3 h-3" aria-hidden="true" /> {item.original == null ? "Keep" : "Keep rewrite"}
            </ChoiceButton>
          )}
          {item.original != null && !isUnchanged(item) && (
            <ChoiceButton pressed={item.choice === "original"} onClick={() => set("original")}>
              {item.rewrite == null ? (
                <>
                  <RotateCcw className="w-3 h-3" aria-hidden="true" /> Restore
                </>
              ) : (
                <>
                  <Undo2 className="w-3 h-3" aria-hidden="true" /> Use original
                </>
              )}
            </ChoiceButton>
          )}
          {isUnchanged(item) && item.choice !== "rewrite" && (
            <ChoiceButton pressed={false} onClick={() => set("rewrite")}>
              <RotateCcw className="w-3 h-3" aria-hidden="true" /> Put back
            </ChoiceButton>
          )}
          <ChoiceButton pressed={item.choice === "custom"} onClick={startEdit}>
            <Pencil className="w-3 h-3" aria-hidden="true" /> {item.choice === "custom" ? "Edit again" : "Edit"}
          </ChoiceButton>
          {(allowRemove || item.original == null || item.rewrite == null) && (
            <ChoiceButton pressed={item.choice === "removed"} onClick={() => set("removed")}>
              <Trash2 className="w-3 h-3" aria-hidden="true" /> {item.rewrite == null ? "Leave out" : "Remove"}
            </ChoiceButton>
          )}
        </div>
      )}
    </li>
  );
}
