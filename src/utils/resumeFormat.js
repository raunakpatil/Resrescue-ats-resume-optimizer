/**
 * Locale-dependent resume output: paper size (A4 or US Letter) and how dates are written.
 * Applied when a resume is rendered or exported; the stored resume keeps the dates as written.
 */

export const PAPER_SIZES = [
  { id: "A4", label: "A4", description: "210 × 297 mm, used in most countries" },
  { id: "LETTER", label: "Letter", description: "8.5 × 11 in, used in the US, Canada and Mexico" },
];

// Countries where US Letter is the norm
const LETTER_REGIONS = new Set(["US", "CA", "MX", "PH", "CL", "CO", "VE", "CR", "GT", "DO", "PR", "PA", "SV", "NI", "BZ"]);

/** "LETTER" for locales in Letter countries (en-US, fr-CA, es-MX…), otherwise "A4". */
export function defaultPaperSize(locale) {
  try {
    const region = new Intl.Locale(locale || "en-US").maximize().region;
    return LETTER_REGIONS.has(region) ? "LETTER" : "A4";
  } catch {
    return "A4";
  }
}

export const isPaperSize = (value) => PAPER_SIZES.some((size) => size.id === value);

export const DATE_STYLES = [
  { id: "original", label: "As written", example: "as in your resume" },
  { id: "short", label: "Jan 2024", example: "Jan 2024" },
  { id: "long", label: "January 2024", example: "January 2024" },
  { id: "numeric", label: "01/2024", example: "01/2024" },
  { id: "iso", label: "2024-01", example: "2024-01" },
];

export const isDateStyle = (value) => DATE_STYLES.some((style) => style.id === value);

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTH_LOOKUP = new Map();
MONTHS.forEach((name, i) => {
  MONTH_LOOKUP.set(name.toLowerCase(), i);
  MONTH_LOOKUP.set(name.slice(0, 3).toLowerCase(), i);
});
MONTH_LOOKUP.set("sept", 8);

/** { year, month } (month 0-11 or null) from the date formats resumes use, or null if not a date. */
export function parseResumeDate(text) {
  const value = String(text ?? "").trim();
  if (!value) return null;
  let m = value.match(/^([A-Za-z]{3,9})\.?,?\s+(\d{4})$/); // Jan 2024, Sept. 2024, January 2024
  if (m && MONTH_LOOKUP.has(m[1].toLowerCase())) return { year: Number(m[2]), month: MONTH_LOOKUP.get(m[1].toLowerCase()) };
  m = value.match(/^(\d{1,2})\s*[/.-]\s*(\d{4})$/); // 01/2024, 1.2024
  if (m && Number(m[1]) >= 1 && Number(m[1]) <= 12) return { year: Number(m[2]), month: Number(m[1]) - 1 };
  m = value.match(/^(\d{4})\s*[/.-]\s*(\d{1,2})$/); // 2024-01
  if (m && Number(m[2]) >= 1 && Number(m[2]) <= 12) return { year: Number(m[1]), month: Number(m[2]) - 1 };
  m = value.match(/^(\d{4})$/); // 2024
  if (m) return { year: Number(m[1]), month: null };
  return null;
}

/** A resume date in the chosen style. Anything that isn't a plain month/year ("Present", "Summer 2021") is kept. */
export function formatResumeDate(text, style = "original") {
  if (style === "original" || text == null) return text;
  const date = parseResumeDate(text);
  if (!date) return text;
  if (date.month === null) return String(date.year);
  const mm = String(date.month + 1).padStart(2, "0");
  switch (style) {
    case "short":
      return `${MONTHS[date.month].slice(0, 3)} ${date.year}`;
    case "long":
      return `${MONTHS[date.month]} ${date.year}`;
    case "numeric":
      return `${mm}/${date.year}`;
    case "iso":
      return `${date.year}-${mm}`;
    default:
      return text;
  }
}

const mapList = (list, fn) => (Array.isArray(list) ? list.map((item) => (item && typeof item === "object" ? fn(item) : item)) : list);

/** A copy of the resume with every date written in the chosen style, ready for a template or export. */
export function prepareResumeForExport(resume, { dateStyle = "original" } = {}) {
  if (!resume || dateStyle === "original") return resume;
  const fmt = (value) => formatResumeDate(value, dateStyle);
  return {
    ...resume,
    experience: mapList(resume.experience, (exp) => ({ ...exp, start_date: fmt(exp.start_date), end_date: fmt(exp.end_date) })),
    education: mapList(resume.education, (edu) => ({ ...edu, graduation_year: fmt(edu.graduation_year) })),
    projects: mapList(resume.projects, (proj) => ({ ...proj, date: fmt(proj.date) })),
    certifications: mapList(resume.certifications, (cert) => ({ ...cert, date: fmt(cert.date) })),
  };
}
