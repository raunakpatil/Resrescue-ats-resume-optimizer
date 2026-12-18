import { RotateCcw } from "lucide-react";
import { GlassCard } from "../ui/glass/GlassCard";
import { reviewSkills, reviewStats, updateAt } from "../../utils/resumeReview";
import { ReviewItem } from "./ReviewItem";
import { SkillsEditor } from "./SkillsEditor";
import { PdfPreview } from "./PdfPreview";
import { ScorePanel } from "./ScorePanel";
import { useExportSettings, useResults, useReviewEditor } from "./useResults";

function Section({ title, description, children }) {
  return (
    <section aria-label={title}>
      <h3 className="text-[15px] font-bold text-(--text-primary)">{title}</h3>
      {description && <p className="text-[12px] text-(--text-secondary) mt-0.5">{description}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

/**
 * Review & Edit: every change the agents made, next to what the uploaded resume said. Keep it,
 * undo it, or write your own; the score and preview update as you go, and the choices are saved
 * with the application.
 */
export function ReviewTab() {
  const { review, update, resetAll } = useReviewEditor();
  const { result, finalResume, edited, liveScore, keywords } = useResults();
  const { template, settings } = useExportSettings();

  if (!review) {
    return <p className="text-center py-12 text-(--text-secondary)">There's no resume to review yet.</p>;
  }

  const stats = reviewStats(review);
  const change = (path, fn) => update((r) => updateAt(r, path, fn));
  const skills = reviewSkills(review, finalResume);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <div className="xl:col-span-7 space-y-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-(--text-primary)">Review the changes</h2>
            <p className="text-[13px] text-(--text-secondary) mt-1" aria-live="polite">
              {stats.changes === 0
                ? "The agents didn't change any text."
                : `${stats.changes} changes: ${stats.kept} kept, ${stats.undone} undone, ${stats.edited} edited by you.`}
            </p>
          </div>
          <button
            type="button"
            onClick={resetAll}
            className="inline-flex items-center gap-1.5 rounded-lg border border-(--glass-border) px-3 py-1.5 text-[12px] text-(--text-secondary) hover:text-(--text-primary) focus-visible:outline-2 focus-visible:outline-(--accent-primary)"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> Keep every change
          </button>
        </div>

        <Section title="Header title" description="The title under your name.">
          <ul>
            <ReviewItem
              item={review.title}
              path={["title"]}
              label="Header title"
              keywords={keywords}
              onChange={change}
              multiline={false}
            />
          </ul>
        </Section>

        <Section title="Summary">
          <ul>
            <ReviewItem item={review.summary} path={["summary"]} label="Summary" keywords={keywords} onChange={change} />
          </ul>
        </Section>

        {review.roles.length > 0 && (
          <Section
            title="Experience"
            description="Each rewritten bullet is matched to the bullet it came from. Bullets the agents dropped are listed last, so you can restore them."
          >
            <div className="space-y-6">
              {review.roles.map((role, r) => (
                <div key={role.key}>
                  <h4 className="text-[13px] font-semibold text-(--text-primary) mb-2">{role.heading}</h4>
                  <ul className="space-y-2">
                    <ReviewItem
                      item={role.title}
                      path={["roles", r, "title"]}
                      label="Job title"
                      keywords={keywords}
                      onChange={change}
                      multiline={false}
                    />
                    {role.bullets.map((bullet, i) => (
                      <ReviewItem
                        key={i}
                        item={bullet}
                        path={["roles", r, "bullets", i]}
                        label={`Bullet ${i + 1}`}
                        keywords={keywords}
                        onChange={change}
                        allowRemove
                      />
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </Section>
        )}

        {review.projects.length > 0 && (
          <Section title="Projects">
            <ul className="space-y-2">
              {review.projects.map((project, p) => (
                <ReviewItem
                  key={project.key}
                  item={project.description}
                  path={["projects", p, "description"]}
                  label={project.name}
                  keywords={keywords}
                  onChange={change}
                  allowRemove
                />
              ))}
            </ul>
          </Section>
        )}

        <Section title="Skills">
          <SkillsEditor
            categories={skills}
            keywords={keywords}
            edited={Array.isArray(review.skills)}
            onChange={(next) => update((r) => ({ ...r, skills: next }))}
            onReset={() => update((r) => ({ ...r, skills: null }))}
          />
        </Section>
      </div>

      <aside className="xl:col-span-5 xl:sticky xl:top-28 space-y-4" aria-label="Live score and preview">
        <ScorePanel liveScore={liveScore} aiScore={result?.atsScore} size={96} />
        <GlassCard className="overflow-hidden" hoverEffect={false}>
          {edited && <PdfPreview resume={edited} templateId={template} settings={settings} height="max(420px, calc(100vh - 400px))" />}
        </GlassCard>
      </aside>
    </div>
  );
}
