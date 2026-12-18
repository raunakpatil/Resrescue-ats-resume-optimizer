import { useId } from "react";
import clsx from "clsx";
import { TEMPLATES } from "../../templates/registry";
import { PAPER_SIZES, DATE_STYLES } from "../../utils/resumeFormat";
import { useSettingsStore } from "../../store/settingsStore";
import { useAppStore } from "../../store/appStore";
import { useApplicationsStore } from "../../store/applicationsStore";
import { GlassCard } from "../ui/glass/GlassCard";

/** Template, paper size and date style. Changes show in the preview and apply to every export. */
export function LayoutControls() {
  const id = useId();
  const template = useSettingsStore((s) => s.template);
  const paperSize = useSettingsStore((s) => s.paperSize);
  const dateStyle = useSettingsStore((s) => s.dateStyle);
  const setTemplate = useSettingsStore((s) => s.setTemplate);
  const setPaperSize = useSettingsStore((s) => s.setPaperSize);
  const setDateStyle = useSettingsStore((s) => s.setDateStyle);
  const applicationId = useAppStore((s) => s.applicationId);
  const updateApplication = useApplicationsStore((s) => s.update);

  const chooseTemplate = (next) => {
    setTemplate(next);
    if (applicationId) updateApplication(applicationId, { template: next }).catch(() => {});
  };

  return (
    <GlassCard className="p-4" hoverEffect={false}>
      <fieldset>
        <legend className="section-label mb-2.5">Template</legend>
        <div className="grid grid-cols-1 gap-1.5">
          {TEMPLATES.map((t) => (
            <label
              key={t.id}
              className={clsx(
                "flex items-start gap-2.5 rounded-lg border px-3 py-2 cursor-pointer transition-colors",
                "has-focus-visible:ring-2 has-focus-visible:ring-(--accent-primary)",
                template === t.id
                  ? "border-(--accent-primary)/60 bg-(--accent-primary)/10"
                  : "border-(--glass-border) hover:bg-(--glass-surface-hover)"
              )}
            >
              <input
                type="radio"
                name={`${id}-template`}
                value={t.id}
                checked={template === t.id}
                onChange={() => chooseTemplate(t.id)}
                className="sr-only"
              />
              <span className="mt-1 w-3 h-3 rounded-full shrink-0" style={{ background: t.accent }} aria-hidden="true" />
              <span className="min-w-0">
                <span className="block text-[13px] font-semibold text-(--text-primary)">{t.name}</span>
                <span className="block text-[11px] text-(--text-secondary) leading-snug">{t.bestFor}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid grid-cols-2 gap-3 mt-4">
        <fieldset>
          <legend className="section-label mb-2">Paper</legend>
          <div className="flex rounded-lg border border-(--glass-border) overflow-hidden">
            {PAPER_SIZES.map((size) => (
              <label
                key={size.id}
                title={size.description}
                className={clsx(
                  "flex-1 text-center text-[12px] font-medium py-1.5 cursor-pointer transition-colors",
                  "has-focus-visible:ring-2 has-focus-visible:ring-inset has-focus-visible:ring-(--accent-primary)",
                  paperSize === size.id
                    ? "bg-(--accent-primary) text-white"
                    : "text-(--text-secondary) hover:bg-(--glass-surface-hover)"
                )}
              >
                <input
                  type="radio"
                  name={`${id}-paper`}
                  value={size.id}
                  checked={paperSize === size.id}
                  onChange={() => setPaperSize(size.id)}
                  className="sr-only"
                />
                {size.label}
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor={`${id}-dates`} className="section-label mb-2 block">
            Dates
          </label>
          <select
            id={`${id}-dates`}
            value={dateStyle}
            onChange={(e) => setDateStyle(e.target.value)}
            className="w-full rounded-lg border border-(--glass-border) bg-(--bg-secondary) px-2 py-1.5 text-[12px] text-(--text-primary) focus-visible:outline-2 focus-visible:outline-(--accent-primary)"
          >
            {DATE_STYLES.map((style) => (
              <option key={style.id} value={style.id}>
                {style.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    </GlassCard>
  );
}
