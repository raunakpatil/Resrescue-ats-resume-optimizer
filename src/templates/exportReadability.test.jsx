// Integration test for the exported files: render them, read the text back like an ATS would,
// and check that every JD keyword the resume shows can be found by a literal search.
import { describe, it, expect, beforeAll } from "vitest";
import { createRequire } from "module";
import { renderToBuffer, Document, Page, Text } from "@react-pdf/renderer";
import mammoth from "mammoth";
import { TemplateClassic } from "./TemplateClassic";
import { generateDocx } from "../utils/docxGenerator";
import { analyzeCoverage, checkTermsInText, createTextMatcher } from "../utils/keywordMatcher";

// The same reader the desktop app uses for uploads and the export check (pdf.js in the main process)
const { extractPdfText } = createRequire(import.meta.url)("../../electron/pdfText.cjs");

// Long words that react-pdf used to hyphenate at line ends ("autho-" / "rization").
const LONG_SENTENCE =
  "Architected Kubernetes-based microservices, observability pipelines and PostgreSQL replication for " +
  "internationalization workloads, containerization with Docker, Infrastructure-as-Code with Terraform, " +
  "TypeScript monorepos, GraphQL federation, event-driven architectures with Kafka and RabbitMQ, " +
  "performance optimization, accessibility, authentication and authorization.";

const keywords = [
  "Kubernetes",
  "PostgreSQL",
  "internationalization",
  "containerization",
  "Infrastructure-as-Code",
  "Terraform",
  "GraphQL",
  "RabbitMQ",
  "authentication",
  "authorization",
  "accessibility",
  "React.js",
  "Node.js",
  "CI/CD",
  "C++",
  "C#",
  ".NET",
  "Senior Platform Engineer",
  "Hidden Bullet Keyword", // only in a project bullet, which the PDF doesn't print
].map((term) => ({ term, weight: "important" }));

const resume = {
  contact: { name: "Jane Doe", jobTitle: "Senior Platform Engineer", email: "jane@example.com" },
  summary: `${LONG_SENTENCE} ${LONG_SENTENCE}`,
  skills: [
    { name: "Core Competencies", skills: ["React.js", "Node.js", "CI/CD", "C++", "C#", ".NET"] },
    { name: "Technical", skills: ["Python", "SQL"] },
  ],
  experience: [
    {
      title: "Platform Engineer",
      company: "Acme",
      location: "Remote",
      start_date: "2020",
      end_date: "Present",
      bullets: [LONG_SENTENCE, LONG_SENTENCE],
    },
  ],
  projects: [
    { name: "Infra Kit", description: "Deployment tooling", bullets: ["Hidden Bullet Keyword"], technologies: ["Go"] },
  ],
  education: [{ degree: "BSc", field: "Computer Science", institution: "State University", graduation_year: "2018" }],
};

const visible = analyzeCoverage(resume, keywords);

describe("Classic PDF export", () => {
  let pdfText = "";

  beforeAll(async () => {
    const buffer = await renderToBuffer(<TemplateClassic resumeData={resume} />);
    pdfText = await extractPdfText(buffer);
  }, 60000);

  // The guard for hyphenation: without pdfSetup.js this text renders "autho-\nrization" and
  // "internation-\nalization". (The keyword check below can't catch that on its own, because the
  // sample repeats each sentence and an unsplit copy elsewhere still satisfies the search.)
  it("keeps long words whole (no line-end hyphenation)", () => {
    expect(pdfText).not.toMatch(/[a-z]-\n[a-z]/);
  });

  it("makes every visible JD keyword readable", () => {
    const check = checkTermsInText(pdfText, visible.matched);
    expect(check.unreadable).toEqual([]);
    expect(check.readable.length).toBe(visible.matched.length);
  });

  it("agrees with the matcher about what the PDF shows", () => {
    const pdf = createTextMatcher(pdfText);
    for (const { term, found } of visible.details) {
      expect({ term, inPdf: pdf.has(term) }).toEqual({ term, inPdf: found });
    }
    expect(visible.missing).toEqual(["Hidden Bullet Keyword"]);
  });
});

describe("reading back small PDFs (main process parse-pdf)", () => {
  // The old reader (pdf-parse, pdf.js 1.10) misread PDFs under 4 KB at random ("bad XRef entry")
  // depending on where Node's shared buffer pool happened to be.
  it("reads a small PDF every time, wherever Node's buffer pool happens to be", async () => {
    const small = await renderToBuffer(
      <Document>
        <Page>
          <Text>Kubernetes and Terraform</Text>
        </Page>
      </Document>
    );
    expect(small.length).toBeLessThan(4096); // small enough for Node's shared pool

    for (let shift = 0; shift < 24; shift++) {
      Buffer.allocUnsafe(8 + shift * 40); // move the shared pool to a different position each time
      const pooled = Buffer.from(small); // a small Buffer, as IPC and fs hand them over
      const text = await extractPdfText(pooled);
      expect(checkTermsInText(text, ["Kubernetes", "Terraform"]).unreadable).toEqual([]);
    }
  });
});

describe("DOCX export", () => {
  it("makes every visible JD keyword readable", async () => {
    const blob = await generateDocx(resume);
    const { value: docxText } = await mammoth.extractRawText({ buffer: Buffer.from(await blob.arrayBuffer()) });
    expect(checkTermsInText(docxText, visible.matched).unreadable).toEqual([]);
  });
});
