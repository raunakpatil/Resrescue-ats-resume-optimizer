import { describe, it, expect } from "vitest";
import { defaultPaperSize, formatResumeDate, parseResumeDate, prepareResumeForExport } from "./resumeFormat";

describe("defaultPaperSize", () => {
  it("picks Letter in Letter countries and A4 elsewhere", () => {
    expect(defaultPaperSize("en-US")).toBe("LETTER");
    expect(defaultPaperSize("fr-CA")).toBe("LETTER");
    expect(defaultPaperSize("es-MX")).toBe("LETTER");
    expect(defaultPaperSize("en-GB")).toBe("A4");
    expect(defaultPaperSize("de")).toBe("A4");
    expect(defaultPaperSize("en-IN")).toBe("A4");
    expect(defaultPaperSize("not a locale!!")).toBe("A4");
  });
});

describe("resume dates", () => {
  it("reads the month/year formats resumes use", () => {
    expect(parseResumeDate("Jan 2024")).toEqual({ year: 2024, month: 0 });
    expect(parseResumeDate("Sept. 2021")).toEqual({ year: 2021, month: 8 });
    expect(parseResumeDate("December 2019")).toEqual({ year: 2019, month: 11 });
    expect(parseResumeDate("03/2020")).toEqual({ year: 2020, month: 2 });
    expect(parseResumeDate("2020-11")).toEqual({ year: 2020, month: 10 });
    expect(parseResumeDate("2018")).toEqual({ year: 2018, month: null });
    expect(parseResumeDate("Present")).toBeNull();
    expect(parseResumeDate("13/2020")).toBeNull();
  });

  it("rewrites dates in the chosen style and keeps anything else as written", () => {
    expect(formatResumeDate("Jan 2024", "long")).toBe("January 2024");
    expect(formatResumeDate("January 2024", "short")).toBe("Jan 2024");
    expect(formatResumeDate("Jan 2024", "numeric")).toBe("01/2024");
    expect(formatResumeDate("01/2024", "iso")).toBe("2024-01");
    expect(formatResumeDate("2018", "numeric")).toBe("2018");
    expect(formatResumeDate("Present", "iso")).toBe("Present");
    expect(formatResumeDate("Summer 2021", "short")).toBe("Summer 2021");
    expect(formatResumeDate("Jan 2024", "original")).toBe("Jan 2024");
  });

  it("formats every date field of a resume without changing the original", () => {
    const resume = {
      experience: [{ title: "Engineer", start_date: "Mar 2020", end_date: "Present" }],
      education: [{ degree: "BSc", graduation_year: "2018" }],
      projects: [{ name: "Kit", date: "2022-07" }],
      certifications: [{ name: "CKA", date: "Oct 2023" }],
    };
    const out = prepareResumeForExport(resume, { dateStyle: "numeric" });
    expect(out.experience[0]).toEqual({ title: "Engineer", start_date: "03/2020", end_date: "Present" });
    expect(out.education[0].graduation_year).toBe("2018");
    expect(out.projects[0].date).toBe("07/2022");
    expect(out.certifications[0].date).toBe("10/2023");
    expect(resume.experience[0].start_date).toBe("Mar 2020");
    expect(prepareResumeForExport(resume, { dateStyle: "original" })).toBe(resume);
  });
});
