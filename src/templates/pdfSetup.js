import { Font } from "@react-pdf/renderer";

// Keep every word whole in exported PDFs. By default react-pdf hyphenates long words at line ends
// ("autho-" / "rization"), which splits JD keywords so a literal ATS search can't find them.
Font.registerHyphenationCallback((word) => [word]);
