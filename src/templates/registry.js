import { createElement } from "react";
import { prepareResumeForExport } from "../utils/resumeFormat";

/**
 * The resume templates. Every template prints the same fields (header title, summary, every skill
 * category, experience, education, projects, certifications), so the ATS score, which counts the
 * keywords in those fields, holds for whichever one is picked. exportReadability.test.jsx checks it.
 */
export const TEMPLATES = [
  {
    id: "classic",
    name: "Classic",
    bestFor: "Any role; finance, law, government",
    description: "Black and white, Helvetica, ruled section headings. The plainest layout for strict ATS parsers.",
    accent: "#1a3a5c",
  },
  {
    id: "modern",
    name: "Modern",
    bestFor: "Tech, startups, product",
    description: "DM Sans with a blue accent bar and blue section headings.",
    accent: "#2563eb",
  },
  {
    id: "executive",
    name: "Executive",
    bestFor: "Leadership, consulting, operations",
    description: "Playfair Display headings over Lato text, with a gold title badge.",
    accent: "#b8860b",
  },
  {
    id: "tech",
    name: "Tech",
    bestFor: "Engineering, data, DevOps",
    description: "Inter text with JetBrains Mono headings and a top-skills strip.",
    accent: "#10b981",
  },
  {
    id: "creative",
    name: "Creative",
    bestFor: "Design, marketing, content",
    description: "Rounded Nunito type with colored skill tags.",
    accent: "#db2777",
  },
];

export const DEFAULT_TEMPLATE = "classic";

const LOADERS = {
  classic: () => import("./TemplateClassic").then((m) => m.TemplateClassic),
  modern: () => import("./TemplateModern").then((m) => m.TemplateModern),
  executive: () => import("./TemplateExecutive").then((m) => m.TemplateExecutive),
  tech: () => import("./TemplateTech").then((m) => m.TemplateTech),
  creative: () => import("./TemplateCreative").then((m) => m.TemplateCreative),
};

export const isTemplateId = (id) => Object.hasOwn(LOADERS, id);

export const templateInfo = (id) => TEMPLATES.find((t) => t.id === id) || TEMPLATES[0];

/** The template component (not a lazy wrapper: react-pdf's pdf() needs the real one). */
export function loadTemplate(id) {
  return (LOADERS[id] || LOADERS[DEFAULT_TEMPLATE])();
}

/** A react-pdf <Document> for the resume, with the user's paper size and date style applied. */
export async function createResumeDocument(resume, templateId, { paperSize = "A4", dateStyle = "original" } = {}) {
  const Template = await loadTemplate(templateId);
  return createElement(Template, { resumeData: prepareResumeForExport(resume, { dateStyle }), paperSize });
}
