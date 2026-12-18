import { useId, useMemo, useState } from "react";
import clsx from "clsx";
import { Plus, RotateCcw, X } from "lucide-react";
import { normalizeForMatch } from "../../utils/keywordMatcher";

function AddSkill({ category, onAdd }) {
  const id = useId();
  const [value, setValue] = useState("");
  const submit = (e) => {
    e.preventDefault();
    const skill = value.trim();
    if (!skill) return;
    onAdd(skill);
    setValue("");
  };
  return (
    <form onSubmit={submit} className="inline-flex items-center gap-1">
      <label htmlFor={id} className="sr-only">
        Add a skill to {category}
      </label>
      <input
        id={id}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Add skill"
        className="w-28 rounded-md border border-(--glass-border) bg-(--bg-primary) px-2 py-0.5 text-[11px] text-(--text-primary) focus-visible:outline-2 focus-visible:outline-(--accent-primary)"
      />
      <button
        type="submit"
        aria-label={`Add skill to ${category}`}
        className="rounded-md border border-(--glass-border) p-1 text-(--text-secondary) hover:text-(--text-primary) focus-visible:outline-2 focus-visible:outline-(--accent-primary)"
      >
        <Plus className="w-3 h-3" aria-hidden="true" />
      </button>
    </form>
  );
}

/** Skill categories as chips: remove any skill, add new ones. JD keywords are highlighted. */
export function SkillsEditor({ categories, keywords, edited, onChange, onReset }) {
  const keywordSet = useMemo(
    () => new Set((keywords || []).map((k) => normalizeForMatch(typeof k === "string" ? k : k?.term).trim())),
    [keywords]
  );
  const isKeyword = (skill) => keywordSet.has(normalizeForMatch(skill).trim());

  const removeSkill = (ci, skill) =>
    onChange(categories.map((cat, i) => (i === ci ? { ...cat, skills: cat.skills.filter((s) => s !== skill) } : cat)));
  const addSkill = (ci, skill) =>
    onChange(
      categories.map((cat, i) =>
        i === ci && !cat.skills.some((s) => s.toLowerCase() === skill.toLowerCase()) ? { ...cat, skills: [...cat.skills, skill] } : cat
      )
    );

  return (
    <div className="space-y-3">
      {edited && (
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1 text-[11px] text-(--text-secondary) hover:text-(--text-primary) underline underline-offset-2"
        >
          <RotateCcw className="w-3 h-3" aria-hidden="true" /> Back to the optimized skills
        </button>
      )}
      {categories.map((cat, ci) => (
        <div key={`${cat.name}-${ci}`} className="rounded-xl border border-(--glass-border) bg-(--bg-secondary)/60 p-3">
          <p className="text-[12px] font-semibold text-(--text-primary) mb-2">{cat.name || "Skills"}</p>
          <ul className="flex flex-wrap gap-1.5 items-center" aria-label={`${cat.name || "Skills"}`}>
            {cat.skills.map((skill) => (
              <li
                key={skill}
                className={clsx(
                  "inline-flex items-center gap-1 rounded-full border pl-2.5 pr-1 py-0.5 text-[11px]",
                  isKeyword(skill)
                    ? "border-(--accent-primary)/40 bg-(--accent-primary)/10 text-(--text-primary)"
                    : "border-(--glass-border) text-(--text-secondary)"
                )}
              >
                {skill}
                <button
                  type="button"
                  onClick={() => removeSkill(ci, skill)}
                  aria-label={`Remove ${skill}`}
                  className="rounded-full p-0.5 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-(--accent-primary)"
                >
                  <X className="w-3 h-3" aria-hidden="true" />
                </button>
              </li>
            ))}
            <li>
              <AddSkill category={cat.name || "Skills"} onAdd={(skill) => addSkill(ci, skill)} />
            </li>
          </ul>
        </div>
      ))}
      <p className="text-[11px] text-(--text-secondary)">Highlighted skills are JD keywords.</p>
    </div>
  );
}
