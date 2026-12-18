import { useId, useState } from "react";
import { toast } from "sonner";
import { Copy } from "lucide-react";
import { GlassCard } from "../ui/glass/GlassCard";
import { GlassButton } from "../ui/glass/GlassButton";
import { InterviewTips } from "../ui/InterviewTips";
import { copyToClipboard } from "../../utils/textExport";
import { downloadCoverLetterPdf } from "../../utils/resumeExport";
import { useSettingsStore } from "../../store/settingsStore";

function NotGenerated({ icon, what }) {
  return (
    <div className="text-center py-12 text-text-secondary">
      <p className="text-4xl mb-3" aria-hidden="true">
        {icon}
      </p>
      <p>{what} wasn't generated. This happens when one of the agents fails; try the optimization again.</p>
    </div>
  );
}

async function copy(text, done) {
  try {
    await copyToClipboard(text);
    toast.success(done);
  } catch {
    toast.error("Couldn't copy to the clipboard");
  }
}

export function CoverLetterTab({ result }) {
  const id = useId();
  const paperSize = useSettingsStore((s) => s.paperSize);
  const [editing, setEditing] = useState(false);
  const [letterText, setLetterText] = useState(result?.coverLetter || "");

  if (!result?.coverLetter) return <NotGenerated icon="📝" what="The cover letter" />;

  const download = async () => {
    try {
      await downloadCoverLetterPdf(letterText, { paperSize });
      toast.success("Cover letter downloaded as PDF");
    } catch {
      toast.error("Couldn't create the PDF");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="section-label">Cover Letter</h2>
        <div className="flex gap-2">
          <GlassButton variant="secondary" onClick={() => setEditing((v) => !v)} className="py-1.5 px-3 text-xs" aria-expanded={editing}>
            {editing ? "Done Editing" : "Edit"}
          </GlassButton>
          <GlassButton variant="secondary" onClick={() => copy(letterText, "Cover letter copied")} className="py-1.5 px-3 text-xs">
            Copy
          </GlassButton>
          <GlassButton variant="primary" onClick={download} className="py-1.5 px-3 text-xs">
            Download PDF
          </GlassButton>
        </div>
      </div>
      {editing ? (
        <>
          <label htmlFor={`${id}-letter`} className="sr-only">
            Cover letter text
          </label>
          <textarea
            id={`${id}-letter`}
            value={letterText}
            onChange={(e) => setLetterText(e.target.value)}
            className="textarea-field min-h-[400px] font-body text-sm"
          />
        </>
      ) : (
        <GlassCard className="p-6" hoverEffect={false}>
          <div className="text-(--text-secondary) leading-relaxed whitespace-pre-wrap text-sm">{letterText}</div>
        </GlassCard>
      )}
    </div>
  );
}

export function ProjectSuggestionsTab({ result }) {
  const projects = result?.projectSuggestions?.suggestedProjects;
  if (!projects) return <NotGenerated icon="💡" what="Project suggestions" />;

  const text = projects
    .map(
      (p) =>
        `Project: ${p.title}\nDescription: ${p.description}\nTech Stack: ${(p.technologies || []).join(", ")}\nWhy it works: ${p.reasoning}\n`
    )
    .join("\n---\n\n");

  return (
    <GlassCard className="p-6" hoverEffect={false}>
      <div className="flex justify-between items-center mb-4">
        <h2 className="section-label mb-0">Suggested Side Projects to Boost Your Resume</h2>
        <GlassButton variant="secondary" onClick={() => copy(text, "Project ideas copied")} className="py-1.5 px-3 text-xs">
          <Copy className="w-3.5 h-3.5" aria-hidden="true" /> Copy Ideas
        </GlassButton>
      </div>
      <div className="grid gap-4">
        {projects.map((project, i) => (
          <article key={i} className="p-5 rounded-xl bg-(--bg-secondary) border border-(--glass-border)">
            <h3 className="font-semibold text-lg text-(--text-primary) mb-2">{project.title}</h3>
            <p className="text-sm text-(--text-secondary) mb-3 leading-relaxed">{project.description}</p>
            <div className="mb-4 flex flex-wrap gap-1.5">
              {(project.technologies || []).map((tech, j) => (
                <span key={j} className="badge badge-accent text-[10px]">
                  {tech}
                </span>
              ))}
            </div>
            <p className="text-xs text-(--text-secondary) bg-(--glass-surface) p-3 rounded-lg border border-(--glass-border)">
              <span className="font-semibold text-(--accent-primary)">Why this works: </span>
              {project.reasoning}
            </p>
          </article>
        ))}
      </div>
    </GlassCard>
  );
}

export function RecruiterMessageTab({ result }) {
  const message = result?.projectSuggestions?.recruiterMessage;
  if (!message) return <NotGenerated icon="🤝" what="The recruiter message" />;

  return (
    <GlassCard className="p-6" hoverEffect={false}>
      <div className="flex justify-between items-center mb-4">
        <h2 className="section-label">Recruiter Outreach Message</h2>
        <GlassButton
          variant="secondary"
          onClick={() => copy(`Subject: ${message.subjectLine}\n\n${message.body}`, "Message copied")}
          className="py-1.5 px-3 text-xs"
        >
          <Copy className="w-3.5 h-3.5" aria-hidden="true" /> Copy Message
        </GlassButton>
      </div>
      <div className="p-4 rounded-xl bg-(--bg-secondary) border border-(--glass-border)">
        <p className="font-medium text-(--text-primary) mb-2 text-sm">Subject: {message.subjectLine}</p>
        <div className="w-full h-px bg-(--glass-border) mb-3" />
        <p className="text-sm text-(--text-secondary) whitespace-pre-wrap leading-relaxed">{message.body}</p>
      </div>
    </GlassCard>
  );
}

export function InterviewTab({ result }) {
  return (
    <div className="max-w-3xl">
      <div className="mb-6">
        <h2 className="text-xl font-bold text-(--text-primary) mb-2">Interview Preparation Tips</h2>
        <p className="text-(--text-secondary) text-[15px]">
          Personalized based on your profile and {result?.jdAnalysis?.job_title || "target role"}
        </p>
      </div>
      <InterviewTips tips={result?.interviewTips || []} />
    </div>
  );
}
