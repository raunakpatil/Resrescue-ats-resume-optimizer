import { create } from "zustand";
import { persist } from "zustand/middleware";
import { defaultPaperSize, isDateStyle, isPaperSize } from "../utils/resumeFormat";
import { DEFAULT_TEMPLATE, isTemplateId } from "../templates/registry";

const browserLocale = () => (typeof navigator !== "undefined" ? navigator.language : undefined);

/** Output preferences, remembered between sessions: template, paper size and date style. */
export const useSettingsStore = create(
  persist(
    (set) => ({
      template: DEFAULT_TEMPLATE,
      paperSize: defaultPaperSize(browserLocale()),
      dateStyle: "original",
      setTemplate: (template) => isTemplateId(template) && set({ template }),
      setPaperSize: (paperSize) => isPaperSize(paperSize) && set({ paperSize }),
      setDateStyle: (dateStyle) => isDateStyle(dateStyle) && set({ dateStyle }),
    }),
    {
      name: "resrescue-settings",
      version: 1,
      partialize: ({ template, paperSize, dateStyle }) => ({ template, paperSize, dateStyle }),
      // Ignore stored values this version doesn't know (a template that was removed, say)
      merge: (stored, current) => ({
        ...current,
        template: isTemplateId(stored?.template) ? stored.template : current.template,
        paperSize: isPaperSize(stored?.paperSize) ? stored.paperSize : current.paperSize,
        dateStyle: isDateStyle(stored?.dateStyle) ? stored.dateStyle : current.dateStyle,
      }),
    }
  )
);

/** The settings every export needs: { paperSize, dateStyle }. */
export const selectExportSettings = (s) => ({ paperSize: s.paperSize, dateStyle: s.dateStyle });
