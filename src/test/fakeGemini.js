/**
 * A scripted stand-in for the Gemini SDK client, for tests and local demos without an API key.
 * It recognises each agent by the opening of its prompt and answers with canned output that fits
 * the app's sample resume (Jane Smith) and sample job (Senior Software Engineer at TechCorp).
 *
 *   const { client, stats } = createFakeGeminiClient({ latencyMs: 300 });
 *   configureGeminiClient({ clientFactory: () => client });
 */
import { sleep } from "../utils/rateLimit";

export const FAKE_JD_ANALYSIS = {
  job_title: "Senior Software Engineer",
  company_name: "TechCorp Inc.",
  normalized_title: "Senior Software Engineer",
  seniority_level: "senior",
  industry: "SaaS",
  company_type: "mid-size",
  required_skills: ["React", "TypeScript", "Node.js", "Python", "PostgreSQL", "AWS"],
  preferred_skills: ["Kafka", "GraphQL"],
  technical_skills: ["React", "TypeScript", "Node.js", "Python", "PostgreSQL", "Redis", "Docker", "Kubernetes", "AWS"],
  soft_skills: ["Mentoring", "Collaboration"],
  ats_keywords: [
    { term: "React", weight: "critical", frequency: 3 },
    { term: "TypeScript", weight: "critical", frequency: 2 },
    { term: "Node.js", weight: "critical", frequency: 2 },
    { term: "Python", weight: "important", frequency: 2 },
    { term: "PostgreSQL", weight: "important", frequency: 1 },
    { term: "Kubernetes", weight: "important", frequency: 1 },
    { term: "CI/CD", weight: "important", frequency: 2 },
    { term: "Microservices", weight: "important", frequency: 1 },
    { term: "GraphQL", weight: "bonus", frequency: 1 },
    { term: "Kafka", weight: "bonus", frequency: 1 },
  ],
  key_responsibilities: [
    "Build scalable backend services in Node.js and Python",
    "Build React and TypeScript frontends",
    "Architect microservices and RESTful APIs",
    "Mentor junior engineers",
    "Run CI/CD pipelines for 99.9% uptime",
  ],
  power_phrases: ["architect and build scalable web applications", "significant ownership over technical decisions"],
};

const PARSED_RESUME = {
  contact: {
    name: "Jane Smith",
    email: "jane.smith@email.com",
    phone: "(555) 123-4567",
    location: "San Francisco, CA",
    linkedin: "linkedin.com/in/janesmith",
    github: "",
  },
  summary: "Software engineer with 4 years of experience building web applications.",
  experience: [
    {
      id: "exp_1",
      company: "StartupXYZ",
      title: "Software Engineer II",
      location: "San Francisco, CA",
      start_date: "Mar 2022",
      end_date: "Present",
      is_current: true,
      bullets: [
        "Worked on frontend features using React and JavaScript",
        "Built REST APIs using Node.js and Express",
        "Deployed applications to AWS",
      ],
      technologies: ["React", "Node.js", "AWS"],
    },
    {
      id: "exp_2",
      company: "WebAgency Co",
      title: "Software Engineer I",
      location: "San Jose, CA",
      start_date: "Jun 2020",
      end_date: "Feb 2022",
      bullets: ["Developed client websites using React and Vue.js", "Created backend services with Node.js"],
      technologies: ["React", "Vue.js", "Node.js"],
    },
  ],
  skills: {
    technical: ["JavaScript", "TypeScript", "Python"],
    frameworks: ["React", "Node.js", "Express.js"],
    tools: ["Git", "Docker"],
    platforms: ["AWS"],
  },
  education: [
    {
      institution: "University of California, Berkeley",
      degree: "Bachelor of Science",
      field: "Computer Science",
      graduation_year: "2020",
      gpa: "3.6/4.0",
    },
  ],
  certifications: [{ name: "AWS Certified Cloud Practitioner", issuer: "Amazon Web Services", date: "2023" }],
  projects: [
    {
      name: "E-commerce Platform",
      description: "Full-stack store with React and Node.js; Stripe payments.",
      technologies: ["React", "Node.js", "PostgreSQL", "Stripe API"],
    },
  ],
};

const GAP_ANALYSIS = {
  initial_match_score: 58,
  projected_optimized_score: 88,
  strengths: [{ area: "React and Node.js delivery", how_to_amplify: "Lead with shipped features" }],
  hard_gaps: ["Kubernetes", "Kafka"],
  skills_to_add: ["CI/CD"],
  experience_strategy: [{ exp_id: "exp_1", rewrite_focus: "Ownership of full-stack features" }],
  project_strategy: [
    {
      source: "resume",
      name: "E-commerce Platform",
      description_to_use: "Full-stack store",
      technologies: ["React", "Node.js"],
      rewrite_focus: "Scale",
    },
  ],
  summary_strategy: { target_persona: "Senior full-stack engineer", top_3_selling_points: ["React", "Node.js", "AWS"] },
  honest_assessment: { is_good_fit: true, fit_percentage: 70, biggest_gap: "Kubernetes in production" },
};

const ANSWERS = {
  jdAnalyzer: () => JSON.stringify(FAKE_JD_ANALYSIS),
  resumeParser: () => JSON.stringify(PARSED_RESUME),
  gapAnalyzer: () => JSON.stringify(GAP_ANALYSIS),
  projectSuggestions: () =>
    JSON.stringify({
      suggestedProjects: [
        {
          title: "Event-driven order service",
          description: "Kafka-backed microservice for order events.",
          technologies: ["Node.js", "Kafka", "Kubernetes"],
          reasoning: "Covers the event-driven and container gaps.",
        },
      ],
      recruiterMessage: { subjectLine: "Senior Software Engineer application", body: "Hi Hiring Manager, ..." },
    }),
  summaryWriter: () =>
    "Senior Software Engineer with 4 years building React and TypeScript web applications and Node.js APIs on AWS. " +
    "Ships features end to end with PostgreSQL-backed services. Ready to help TechCorp's Core Platform team scale.",
  experienceRewriter: () =>
    JSON.stringify([
      {
        exp_id: "exp_1",
        optimized_title: "Software Engineer II (Full Stack)",
        optimized_bullets: [
          "Built React and TypeScript features used by 50k+ customers",
          "Designed Node.js REST APIs backed by PostgreSQL, cutting p95 latency 30%",
          "Shipped releases to AWS through automated pipelines",
        ],
        keywords_added: ["TypeScript", "PostgreSQL"],
      },
      {
        exp_id: "exp_2",
        optimized_bullets: ["Delivered 20+ client sites in React and Vue.js", "Built Node.js backend services"],
        keywords_added: [],
      },
    ]),
  projectsRewriter: () =>
    JSON.stringify([
      {
        name: "E-commerce Platform",
        description: "Full-stack React and Node.js store with Stripe payments.",
        bullets: ["Handled 1k+ test orders through Stripe"],
        technologies: ["React", "Node.js", "PostgreSQL", "Stripe API"],
      },
    ]),
  skillsCurator: () =>
    JSON.stringify({
      categories: [
        { name: "Technical", skills: ["React", "TypeScript", "Node.js", "Python", "PostgreSQL", "AWS"] },
        { name: "Domain", skills: ["Web applications", "REST APIs"] },
        { name: "Functional", skills: ["Code review", "Mentoring"] },
      ],
    }),
  // Returns the resume it was given (the last JSON line of the prompt).
  pageFitter: (prompt) =>
    prompt
      .trim()
      .split("\n")
      .reverse()
      .find((line) => line.trim().startsWith("{")),
  qaAgent: (prompt, options) => {
    const marker = "OPTIMIZED RESUME TO REVIEW:\n";
    const start = prompt.indexOf(marker) + marker.length;
    const resume = JSON.parse(prompt.slice(start, prompt.indexOf("\n", start)));
    if (options.qaDropsCoreCompetencies && Array.isArray(resume.skills)) {
      resume.skills = resume.skills.filter((cat) => !/core competenc/i.test(cat.name || ""));
    }
    return JSON.stringify({ ...resume, qa_report: { issues_found: [], ready_to_export: true } });
  },
  atsReview: () =>
    JSON.stringify({
      experience_relevance: { score: 80, notes: "Relevant full-stack experience." },
      formatting_compliance: { score: 95, issues: [] },
      content_quality: { score: 76, notes: "Good metrics; add more scale." },
      top_3_improvements: ["Quantify mentoring", "Add a Kubernetes example", "Mention 99.9% uptime work"],
      human_recruiter_appeal: "high",
      verdict: "Strong match for the core stack. Close the Kubernetes gap in interviews.",
    }),
  coverLetter: () => "Jane Smith\n\nDear Hiring Manager,\n\nI'm excited to apply for the Senior Software Engineer role...",
  interviewTips: () =>
    JSON.stringify(
      ["Behavioral", "Technical", "Situational", "Culture Fit", "Salary"].map((category) => ({
        category,
        tip: `Prepare a ${category.toLowerCase()} story.`,
        sample_question: "Tell me about a hard problem you solved.",
        suggested_approach: "Use the STAR format with a metric.",
      }))
    ),
};

const FINGERPRINTS = [
  ["jdAnalyzer", "expert talent acquisition specialist"],
  ["resumeParser", "expert resume parser"],
  ["gapAnalyzer", "senior career coach and ATS optimization expert"],
  ["projectSuggestions", "Senior Technical Lead and Expert Recruiter"],
  ["summaryWriter", "master resume writer"],
  ["experienceRewriter", "Rewrite the work experience bullet points"],
  ["projectsRewriter", "Rewrite the Projects section"],
  ["skillsCurator", "skills taxonomy expert"],
  ["pageFitter", "strict 1-page resume formatter"],
  ["qaAgent", "meticulous quality assurance specialist"],
  ["atsReview", "senior recruiter reviewing a resume"],
  ["coverLetter", "writing a cover letter"],
  ["interviewTips", "interview preparation tips"],
];

export function identifyAgent(prompt) {
  const head = String(prompt).slice(0, 400);
  return FINGERPRINTS.find(([, phrase]) => head.includes(phrase))?.[0] || null;
}

export function createFakeGeminiClient({ latencyMs = 0, qaDropsCoreCompetencies = false } = {}) {
  const stats = { requests: 0, inFlight: 0, maxInFlight: 0, agents: [] };
  const client = {
    getGenerativeModel: () => ({
      generateContent: async (prompt, { signal } = {}) => {
        stats.requests += 1;
        stats.inFlight += 1;
        stats.maxInFlight = Math.max(stats.maxInFlight, stats.inFlight);
        try {
          const latency = typeof latencyMs === "function" ? latencyMs() : latencyMs;
          if (latency > 0) await sleep(latency, signal);
          const agent = identifyAgent(prompt);
          stats.agents.push(agent);
          if (!agent) throw new Error(`Fake Gemini: no canned answer for prompt "${String(prompt).slice(0, 60)}..."`);
          const text = ANSWERS[agent](prompt, { qaDropsCoreCompetencies });
          return { response: { text: () => text } };
        } finally {
          stats.inFlight -= 1;
        }
      },
    }),
  };
  return { client, stats };
}
